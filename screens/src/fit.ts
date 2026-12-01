/**
 * The largest font size between the floor and the ceiling at which text fits
 * its box, given `measure(size)`: the height the text takes at that size.
 *
 * Never under the floor. The floor is what the last row can read; text that
 * still does not fit there is cut with an ellipsis, not shrunk into a
 * whisper nobody past the tenth row can make out.
 */
export function fitSize(measure: (size: number) => number, boxHeight: number, floor: number, ceiling: number): { size: number; fits: boolean } {
  if (measure(ceiling) <= boxHeight) return { size: ceiling, fits: true };
  if (measure(floor) > boxHeight) return { size: floor, fits: false };
  let lo = floor, hi = ceiling;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (measure(mid) <= boxHeight) lo = mid; else hi = mid;
  }
  return { size: lo, fits: true };
}
