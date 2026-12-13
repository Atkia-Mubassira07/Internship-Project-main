import mongoose from 'mongoose';
import { BD_NID_REGEX, BD_PHONE_REGEX } from '../utils/validators.js';

const salaryStructureSchema = new mongoose.Schema(
  {
    payType: {
      type: String,
      enum: ['monthly', 'daily', 'hourly'],
      default: 'monthly',
    },
    basicSalary: { type: Number, default: 0, min: 0 },
    dailyRate: { type: Number, default: 0, min: 0 },
    hourlyRate: { type: Number, default: 0, min: 0 },
    houseRentAllowance: { type: Number, default: 0, min: 0 },
    medicalAllowance: { type: Number, default: 0, min: 0 },
    transportAllowance: { type: Number, default: 0, min: 0 },
    foodAllowance: { type: Number, default: 0, min: 0 },
    otherAllowances: { type: Number, default: 0, min: 0 },
    fixedDeductions: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    fileUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const employmentHistorySchema = new mongoose.Schema(
  {
    event: { type: String, required: true, trim: true },
    details: { type: String, default: '' },
    date: { type: Date, default: Date.now },
  },
  { _id: true }
);

const employeeSchema = new mongoose.Schema(
  {
    legacyId: { type: Number, index: true, sparse: true },
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true, index: true },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      default: 'Male',
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    position: { type: String, required: true, trim: true },
    designation: { type: String, trim: true, default: '' },
    department: { type: String, trim: true, default: 'Service', index: true },
    joinDate: { type: String, required: true },
    phone: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: (v) => BD_PHONE_REGEX.test(String(v).replace(/[\s-]/g, '')),
        message: 'Phone number must be a valid Bangladeshi mobile number (01XXXXXXXXX)',
      },
    },
    address: { type: String, default: '', trim: true },
    emergencyContact: {
      name: { type: String, default: '', trim: true },
      relation: { type: String, default: '', trim: true },
      phone: { type: String, default: '', trim: true },
    },
    spouseName: { type: String, default: 'N/A', trim: true },
    fatherName: { type: String, default: '', trim: true },
    motherName: { type: String, default: '', trim: true },
    dob: { type: String, default: '' },
    nid: {
      type: String,
      default: '',
      trim: true,
      validate: {
        validator: (v) => !v || BD_NID_REGEX.test(v),
        message: 'NID must contain 10, 13, or 17 digits',
      },
    },
    image: { type: String, default: '' },
    employmentStatus: {
      type: String,
      enum: ['Active', 'On Leave', 'Probation', 'Suspended', 'Resigned', 'Terminated'],
      default: 'Active',
      index: true,
    },
    salaryStructure: {
      type: salaryStructureSchema,
      default: () => ({}),
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank', 'bkash', 'nagad', 'rocket'],
      default: 'cash',
    },
    bankDetails: {
      bankName: { type: String, default: '' },
      branchName: { type: String, default: '' },
      accountName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
    },
    mobileBankingDetails: {
      provider: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
    },
    documents: { type: [documentSchema], default: [] },
    employmentHistory: { type: [employmentHistorySchema], default: [] },
  },
  { timestamps: true }
);

employeeSchema.pre('save', function syncDesignation(next) {
  if (!this.designation && this.position) {
    this.designation = this.position;
  } else if (!this.position && this.designation) {
    this.position = this.designation;
  }
  next();
});

export const Employee =
  mongoose.models.Employee || mongoose.model('Employee', employeeSchema);
