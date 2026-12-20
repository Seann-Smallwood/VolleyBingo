// Bingo checking for a 5x5 card. Index = row * 5 + col.
const LINES: number[][] = [
  // rows
  ...[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => r * 5 + c)),
  // columns
  ...[0, 1, 2, 3, 4].map((c) => [0, 1, 2, 3, 4].map((r) => r * 5 + c)),
  // diagonals
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

/** Returns every completed line (each a list of 5 square indexes). */
export function winningLines(marks: boolean[]): number[][] {
  return LINES.filter((line) => line.every((i) => marks[i]));
}

export function hasBingo(marks: boolean[]): boolean {
  return winningLines(marks).length > 0;
}
