import mongoose from 'mongoose';
import { ORDER_STATUSES, ORDER_TYPES } from '../constants/defaults.js';

const selectedAddOnSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, default: 0 },
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema(
  {
    foodId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodItem',
      required: true,
    },
    name: { type: String, required: true },
    variantName: { type: String, default: '' },
    addOns: { type: [selectedAddOnSchema], default: [] },
    modifiers: { type: [String], default: [] },
    specialInstructions: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discountedUnitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    unitCostSnapshot: { type: Number, default: 0, min: 0 },
    totalCostSnapshot: { type: Number, default: 0, min: 0 },
    image: { type: String, default: '' },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    orderType: {
      type: String,
      enum: ORDER_TYPES,
      default: 'Dine-In',
      index: true,
    },
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Table',
      default: null,
      index: true,
    },
    tableName: { type: String, default: '' },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    customerName: { type: String, default: 'Walk-in Guest', trim: true },
    customerPhone: { type: String, default: '', trim: true },
    deliveryAddress: { type: String, default: '', trim: true },

    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountType: {
      type: String,
      enum: ['None', 'Percentage', 'Fixed', 'Loyalty'],
      default: 'None',
    },
    discountValue: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    loyaltyPointsRedeemed: { type: Number, default: 0, min: 0 },
    vatRate: { type: Number, default: 0, min: 0 },
    vatAmount: { type: Number, default: 0, min: 0 },
    serviceChargeRate: { type: Number, default: 0, min: 0 },
    serviceChargeAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    totalCostOfGoods: { type: Number, default: 0, min: 0 },

    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, default: 0, min: 0 },
    refundedAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partial', 'Paid', 'Refunded', 'Partially Refunded'],
      default: 'Unpaid',
      index: true,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Pending',
      index: true,
    },

    inventoryDeducted: { type: Boolean, default: false },
    inventoryDeductionAt: { type: Date, default: null },
    allowNegativeStockOverride: { type: Boolean, default: false },

    prepStartedAt: { type: Date, default: null },
    readyAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: '' },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    refundReason: { type: String, default: '' },

    servedByEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1, status: 1 });

const paymentTransactionSchema = new mongoose.Schema(
  {
    transactionNumber: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['payment', 'refund'],
      default: 'payment',
      index: true,
    },
    paymentMethod: {
      type: String,
      required: true,
      trim: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    reference: { type: String, default: '' },
    notes: { type: String, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    authorizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

paymentTransactionSchema.index({ createdAt: -1, type: 1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
export const PaymentTransaction =
  mongoose.models.PaymentTransaction ||
  mongoose.model('PaymentTransaction', paymentTransactionSchema);
