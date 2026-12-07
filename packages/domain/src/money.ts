/** Integer division that rounds half away from zero for positive amounts. */
export function divRoundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator) || denominator <= 0) {
    throw new Error('Money arithmetic requires positive integer operands');
  }
  if (numerator < 0) {
    throw new Error('Negative money numerator is not supported');
  }
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function assertNonNegativeInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer amount in cents`);
  }
}
