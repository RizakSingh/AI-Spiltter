const mongoose = require('mongoose');

// A recorded real-world settle-up between two members. Mathematically this is
// a degenerate expense (paid entirely by `from`, owed entirely by `to`), which
// is why financeService can feed payments straight into the same
// debt-simplification algorithm used for regular expenses.
const paymentSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

paymentSchema.index({ group: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
