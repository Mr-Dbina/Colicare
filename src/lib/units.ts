export type WeightUnit = 'kg' | 'lb';
// Grams are not a setting. Small weights show in grams, and the weight form offers them.
export type EntryUnit = WeightUnit | 'g';

const LB_PER_KG = 2.20462;

function assertPositiveWeight(value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError('Weight must be a positive number.');
  }
}

export function roundKg(kg: number): number {
  assertPositiveWeight(kg);
  return Math.round((kg + Number.EPSILON) * 100) / 100;
}

export function kgToLb(kg: number): number {
  assertPositiveWeight(kg);
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  assertPositiveWeight(lb);
  return roundKg(lb / LB_PER_KG);
}

// Keeps a tenth of a gram, because two decimals of a kilogram would round a small fish away.
export function gToKg(grams: number): number {
  assertPositiveWeight(grams);
  return Math.round(grams * 10) / 10_000;
}

// Under 1 kg, or about 0.2 lb, the chosen unit has too few decimals.
export function displayUnit(kg: number, unit: EntryUnit = 'kg'): EntryUnit {
  return kg < (unit === 'lb' ? 0.1 : 1) ? 'g' : unit;
}

export function formatWeight(kg: number, chosen: EntryUnit = 'kg'): string {
  assertPositiveWeight(kg);
  const unit = displayUnit(kg, chosen);
  if (unit === 'g') return `${shownWeight(kg, unit)} g`;
  if (unit === 'lb') return `${kgToLb(kg).toFixed(1)} lb`;
  const rounded = roundKg(kg);
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} kg`;
}

// The number shown on screen: two decimals for kg, one for lb and g.
export function shownWeight(kg: number, unit: EntryUnit): number {
  if (unit === 'g') return Number((kg * 1000).toFixed(1));
  return unit === 'lb' ? Number(kgToLb(kg).toFixed(1)) : roundKg(kg);
}

// Compares the numbers on screen, so the change always adds up. undefined when they are the same.
export function formatChange(from: number, to: number, chosen: WeightUnit): string | undefined {
  const unit = displayUnit(Math.max(from, to), chosen);
  const change = Number((shownWeight(to, unit) - shownWeight(from, unit)).toFixed(2));
  return change === 0 ? undefined : `${change > 0 ? '+' : '−'}${Math.abs(change)} ${unit}`;
}
