import mongoose from 'mongoose';

export const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;
export const BD_NID_REGEX = /^(?:\d{10}|\d{13}|\d{17})$/;

export function normalizeBdPhone(phone = '') {
  const cleaned = String(phone).replace(/[\s-]/g, '');
  if (/^\+?8801[3-9]\d{8}$/.test(cleaned)) {
    return cleaned.replace(/^\+?88/, '');
  }
  return cleaned;
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function roundQty(value) {
  return Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;
}
