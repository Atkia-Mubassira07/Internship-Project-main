import mongoose from 'mongoose';
import { INVENTORY_UNITS } from '../constants/defaults.js';

const ingredientSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, unique: true, sparse: true },
    name: { type: String, required: true, unique: true, trim: true, index: true },
    category: { type: String, default: 'Dry Goods', trim: true, index: true },
    unit: {
      type: String,
      required: true,
      enum: INVENTORY_UNITS,
      default: 'kg',
    },
    currentStock: { type: Number, default: 0 },
    minimumStock: { type: Number, default: 5, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 }, // per unit
    expiryDate: { type: Date, default: null, index: true },
    storageLocation: { type: String, default: 'Main Store', trim: true },
    preferredSupplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ingredientSchema.virtual('stockValue').get(function getStockValue() {
  return Math.max(0, this.currentStock) * this.purchasePrice;
});

const stockMovementSchema = new mongoose.Schema(
  {
    ingredientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'stock_in',
        'stock_out',
        'sale_deduction',
        'sale_reversal',
        'purchase_receive',
        'purchase_return',
        'adjustment',
        'wastage',
        'physical_count',
      ],
      required: true,
      index: true,
    },
    quantityChange: { type: Number, required: true }, // positive or negative in ingredient's unit
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    unitCost: { type: Number, default: 0, min: 0 },
    totalCost: { type: Number, default: 0 },
    reason: { type: String, default: '' },
    referenceType: { type: String, default: '' }, // Order, PurchaseOrder, Manual, etc.
    referenceId: { type: String, default: '', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

stockMovementSchema.index({ ingredientId: 1, createdAt: -1 });

export const Ingredient =
  mongoose.models.Ingredient || mongoose.model('Ingredient', ingredientSchema);

export const StockMovement =
  mongoose.models.StockMovement ||
  mongoose.model('StockMovement', stockMovementSchema);
