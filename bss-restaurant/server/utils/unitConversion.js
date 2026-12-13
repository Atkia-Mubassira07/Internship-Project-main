const UNIT_CONVERSIONS = {
  kg: { base: 'gram', factor: 1000 },
  gram: { base: 'gram', factor: 1 },
  litre: { base: 'ml', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  dozen: { base: 'pieces', factor: 12 },
  pieces: { base: 'pieces', factor: 1 },
  pack: { base: 'pack', factor: 1 },
  bottle: { base: 'bottle', factor: 1 },
};

/**
 * Converts quantity from `fromUnit` into `toUnit`.
 * If units are compatible (e.g. gram -> kg, ml -> litre, pieces -> dozen),
 * converts accurately. Otherwise returns quantity unchanged if units match or incompatible.
 */
export function convertQuantity(qty, fromUnit, toUnit) {
  const amount = Number(qty) || 0;
  if (!fromUnit || !toUnit || fromUnit === toUnit) return amount;

  const from = UNIT_CONVERSIONS[fromUnit];
  const to = UNIT_CONVERSIONS[toUnit];
  if (!from || !to || from.base !== to.base) {
    return amount;
  }

  const inBase = amount * from.factor;
  return inBase / to.factor;
}

export function areUnitsCompatible(unitA, unitB) {
  if (!unitA || !unitB || unitA === unitB) return true;
  const a = UNIT_CONVERSIONS[unitA];
  const b = UNIT_CONVERSIONS[unitB];
  return Boolean(a && b && a.base === b.base);
}
