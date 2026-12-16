/** Black or white, whichever reads on a team's colour. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 115 ? '#0b0f14' : '#ffffff';
}
