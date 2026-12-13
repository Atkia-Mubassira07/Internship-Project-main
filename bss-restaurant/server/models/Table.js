import mongoose from 'mongoose';

const tableSchema = new mongoose.Schema(
  {
    legacyId: { type: Number, index: true, sparse: true },
    tableNumber: { type: String, trim: true, default: '' },
    name: { type: String, required: true, unique: true, trim: true },
    seats: { type: Number, required: true, min: 1, max: 100 },
    section: { type: String, default: 'Main Hall', trim: true },
    status: {
      type: String,
      enum: ['Available', 'Occupied', 'Reserved'],
      default: 'Available',
      index: true,
    },
    assignedEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    assignedEmployee: { type: String, default: 'Unassigned', trim: true },
    currentOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    image: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const reservationSchema = new mongoose.Schema(
  {
    reservationNumber: { type: String, required: true, unique: true },
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Table',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    guestCount: { type: Number, required: true, min: 1 },
    reservedFor: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, default: 90, min: 15 },
    status: {
      type: String,
      enum: ['Reserved', 'Seated', 'Completed', 'Cancelled', 'No-Show'],
      default: 'Reserved',
      index: true,
    },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Table =
  mongoose.models.Table || mongoose.model('Table', tableSchema);

export const Reservation =
  mongoose.models.Reservation ||
  mongoose.model('Reservation', reservationSchema);
