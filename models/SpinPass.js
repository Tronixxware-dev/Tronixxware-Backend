const mongoose = require('mongoose');

// A spin pass = one code the admin hands to a customer after they buy
// something (in the shop or online). The code can be used for exactly one
// spin; the result of that spin is stored on the same document.
const spinPassSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    source: { type: String, enum: ['walk-in', 'online'], default: 'walk-in' },
    note: { type: String, default: '', trim: true }, // e.g. customer name / order reference
    expiresAt: { type: Date, required: true },

    // filled in when the code is used
    spunAt: { type: Date, default: null },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    sliceId: { type: String, default: '' },
    sliceIndex: { type: Number, default: -1 },
    prizeLabel: { type: String, default: '' },
    prizeType: { type: String, default: '' },
    prizeDetail: { type: String, default: '' },
    prizeExpiresAt: { type: Date, default: null },
    claimed: { type: Boolean, default: false },
    claimedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SpinPass', spinPassSchema);
