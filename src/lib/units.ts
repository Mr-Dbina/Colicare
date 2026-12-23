export type WeightUnit = 'kg' | 'lb';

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

export function formatWeight(kg: number, unit: WeightUnit = 'kg'): string {
  assertPositiveWeight(kg);
  if (unit === 'lb') return `${kgToLb(kg).toFixed(1)} lb`;
  const rounded = roundKg(kg);
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')} kg`;
}
