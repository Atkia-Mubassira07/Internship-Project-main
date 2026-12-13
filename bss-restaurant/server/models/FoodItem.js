import mongoose from 'mongoose';

const foodCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '', trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const variantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g., Regular, Large
    priceDelta: { type: Number, default: 0 },
  },
  { _id: true }
);

const addOnSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true }, // e.g., Extra Cheese
    price: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const recipeIngredientSchema = new mongoose.Schema(
  {
    ingredientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
    },
    quantity: { type: Number, required: true, min: 0.0001 },
    unit: {
      type: String,
      required: true,
      enum: ['kg', 'gram', 'litre', 'ml', 'pieces', 'pack', 'dozen', 'bottle'],
    },
  },
  { _id: false }
);

const foodItemSchema = new mongoose.Schema(
  {
    legacyId: { type: Number, index: true, sparse: true },
    name: { type: String, required: true, trim: true, index: true },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodCategory',
      default: null,
      index: true,
    },
    categoryName: { type: String, default: 'Main Course', trim: true },
    description: {
      type: String,
      default: 'Freshly prepared signature dish',
      trim: true,
    },
    price: { type: Number, required: true, min: 0 },
    discount: { type: String, default: 'None' },
    discountType: {
      type: String,
      enum: ['None', 'Percentage', 'Fixed'],
      default: 'None',
    },
    discountValue: { type: Number, default: 0, min: 0 },
    discountedPrice: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
    isSpecialOffer: { type: Boolean, default: false },
    offerLabel: { type: String, default: '' },
    prepTimeMinutes: { type: Number, default: 15, min: 1 },
    image: { type: String, default: '' },
    variants: { type: [variantSchema], default: [] },
    addOns: { type: [addOnSchema], default: [] },
    recipe: { type: [recipeIngredientSchema], default: [] },
    packagingCost: { type: Number, default: 0, min: 0 },
    overheadCost: { type: Number, default: 0, min: 0 },
    ingredientCost: { type: Number, default: 0, min: 0 },
    productionCost: { type: Number, default: 0, min: 0 },
    grossProfitPerItem: { type: Number, default: 0 },
    foodCostPercentage: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const FoodCategory =
  mongoose.models.FoodCategory ||
  mongoose.model('FoodCategory', foodCategorySchema);

export const FoodItem =
  mongoose.models.FoodItem || mongoose.model('FoodItem', foodItemSchema);
