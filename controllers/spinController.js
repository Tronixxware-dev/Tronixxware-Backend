const crypto = require('crypto');
const SpinPass = require('../models/SpinPass');
const { SLICES, VALID_DAYS, PASS_VALID_DAYS } = require('../config/spinPrizes');

const DAY = 24 * 60 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid misreading

function makeCode() {
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
  return `SP-${out}`;
}

// "sp ab12cd", "SPAB12CD", "sp-ab12cd"  ->  "SP-AB12CD"
function normalizeCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length === 8 && clean.startsWith('SP')) return `SP-${clean.slice(2)}`;
  return null;
}

// 0803 123 4567 / +234 803 123 4567 / 2348031234567  ->  2348031234567
function normalizePhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = `234${digits.slice(1)}`;
  if (digits.length === 10 && /^[789]/.test(digits)) digits = `234${digits}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

function pickSliceIndex() {
  const total = SLICES.reduce((sum, s) => sum + s.weight, 0);
  let roll = crypto.randomInt(total);
  for (let i = 0; i < SLICES.length; i++) {
    roll -= SLICES[i].weight;
    if (roll < 0) return i;
  }
  return 0;
}

// Why a code can't be used (null = it's fine).
function codeProblem(pass) {
  if (!pass) return { status: 404, error: "That code isn't valid. Please check it and try again." };
  if (pass.spunAt) return { status: 409, error: 'This code has already been used for a spin.', alreadySpun: true };
  if (pass.expiresAt < new Date()) return { status: 410, error: 'This code has expired. Please ask us for a new one.' };
  return null;
}

// GET /api/spin/config — what the wheel should draw.
exports.getConfig = (req, res) => {
  res.json({
    slices: SLICES.map((s) => ({ id: s.id, label: s.label, type: s.type })),
    validDays: VALID_DAYS,
  });
};

// POST /api/spin/check  { code } — is this code good to use? (does NOT use it)
exports.checkCode = async (req, res, next) => {
  try {
    const code = normalizeCode(req.body?.code);
    if (!code) return res.status(400).json({ error: "That code isn't valid. Codes look like SP-AB12CD." });
    const pass = await SpinPass.findOne({ code }).lean();
    const problem = codeProblem(pass);
    if (problem) return res.status(problem.status).json({ error: problem.error, alreadySpun: problem.alreadySpun });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
};

// POST /api/spin  { code, name, phone } — uses the code. The prize is decided
// here on the server, so the browser can't pick or retry its way to a better one.
exports.spin = async (req, res, next) => {
  try {
    const code = normalizeCode(req.body?.code);
    const name = String(req.body?.name || '').trim().slice(0, 60);
    const phone = normalizePhone(req.body?.phone);
    if (!code) return res.status(400).json({ error: "That code isn't valid. Codes look like SP-AB12CD." });
    if (name.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
    if (!phone) return res.status(400).json({ error: 'Please enter a valid phone number.' });

    const sliceIndex = pickSliceIndex();
    const slice = SLICES[sliceIndex];
    const now = new Date();

    // Atomic: only one request can ever flip an unused, unexpired code to used.
    const pass = await SpinPass.findOneAndUpdate(
      { code, spunAt: null, expiresAt: { $gt: now } },
      {
        $set: {
          spunAt: now,
          name,
          phone,
          sliceId: slice.id,
          sliceIndex,
          prizeLabel: slice.label,
          prizeType: slice.type,
          prizeDetail: slice.detail || '',
          prizeExpiresAt: new Date(now.getTime() + VALID_DAYS * DAY),
        },
      },
      { new: true }
    );

    if (!pass) {
      const existing = await SpinPass.findOne({ code }).lean();
      const problem = codeProblem(existing) || { status: 409, error: 'This code could not be used.' };
      return res.status(problem.status).json({ error: problem.error, alreadySpun: problem.alreadySpun });
    }

    res.json({
      sliceIndex,
      prize: { label: slice.label, type: slice.type, detail: slice.detail || '' },
      code: pass.code,
      expiresAt: pass.prizeExpiresAt,
    });
  } catch (err) {
    next(err);
  }
};

// ---------------- admin ----------------

// POST /api/spin/admin/passes  { count, source, note } — make new spin codes.
exports.createPasses = async (req, res, next) => {
  try {
    const count = Math.min(Math.max(parseInt(req.body?.count, 10) || 1, 1), 50);
    const source = req.body?.source === 'online' ? 'online' : 'walk-in';
    const note = String(req.body?.note || '').trim().slice(0, 120);
    const expiresAt = new Date(Date.now() + PASS_VALID_DAYS * DAY);

    const created = [];
    let guard = 0;
    while (created.length < count && guard++ < count * 5) {
      try {
        created.push(await SpinPass.create({ code: makeCode(), source, note, expiresAt }));
      } catch (err) {
        if (err.code !== 11000) throw err; // duplicate code (very unlikely): try another
      }
    }
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
};

// GET /api/spin/admin — every code, newest first.
exports.listPasses = async (req, res, next) => {
  try {
    const passes = await SpinPass.find().sort({ createdAt: -1 }).limit(1000).lean();
    res.json(passes);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/spin/admin/:id/claimed  { claimed: true|false }
exports.setClaimed = async (req, res, next) => {
  try {
    const claimed = Boolean(req.body?.claimed);
    const pass = await SpinPass.findOneAndUpdate(
      { _id: req.params.id, spunAt: { $ne: null } },
      { claimed, claimedAt: claimed ? new Date() : null },
      { new: true }
    ).lean();
    if (!pass) return res.status(404).json({ error: 'Not found' });
    res.json(pass);
  } catch (err) {
    next(err);
  }
};
