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

/** Most marked squares in any one row, column or diagonal (0-5). */
export function bestLine(marks: boolean[]): number {
  return Math.max(...LINES.map((line) => line.filter((i) => marks[i]).length));
}
