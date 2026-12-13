import mongoose from 'mongoose';

const shiftSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      index: true,
    },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    department: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

shiftSchema.index({ employeeId: 1, date: 1 });

export const Shift =
  mongoose.models.Shift || mongoose.model('Shift', shiftSchema);
