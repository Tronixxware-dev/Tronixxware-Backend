const express = require('express');
const rateLimit = require('express-rate-limit');
const requireAdmin = require('../middleware/requireAdmin');
const requireRole = require('../middleware/requireRole');
const { getConfig, checkCode, spin, createPasses, listPasses, setClaimed } = require('../controllers/spinController');

const router = express.Router();

// Slows down anyone trying to guess codes; still generous for a shared Wi-Fi.
const codeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts from this connection. Please try again later.' },
});

router.get('/config', getConfig);
router.post('/check', codeLimiter, checkCode);
router.post('/', codeLimiter, spin);

const adminOnly = [requireAdmin, requireRole('superadmin')];
router.get('/admin', ...adminOnly, listPasses);
router.post('/admin/passes', ...adminOnly, createPasses);
router.patch('/admin/:id/claimed', ...adminOnly, setClaimed);

module.exports = router;
