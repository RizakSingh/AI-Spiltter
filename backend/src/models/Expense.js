const mongoose = require('mongoose');

const splitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    share: { type: Number, required: true }, // amount this user owes for this expense
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['food', 'travel', 'utilities', 'rent', 'entertainment', 'other'],
      default: 'other',
    },
    splitType: { type: String, enum: ['equal', 'percentage', 'exact'], default: 'equal' },
    splitAmong: { type: [splitSchema], required: true },
    receiptUrl: { type: String, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, createdAt: -1 }); // fast paginated history per group

module.exports = mongoose.model('Expense', expenseSchema);
