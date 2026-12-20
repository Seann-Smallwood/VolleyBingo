// The default list of things that can happen in a volleyball match.
// Every card is 24 of these, picked at random, plus a FREE space in the middle.
export const FREE_SQUARE = "FREE";

export const DEFAULT_SQUARES: string[] = [
  "Ace",
  "Service error",
  "Rally longer than 10 hits",
  "Libero dig",
  "Stuff block",
  "Tip kill",
  "Overpass",
  "Net violation",
  "Double contact call",
  "Ball lands on the line",
  "Timeout called",
  "Substitution",
  "Back-row attack",
  "Setter dump",
  "Pancake save",
  "Joust at the net",
  "Shank into the stands",
  "Challenge / video review",
  "Block out (tool)",
  "Free ball over",
  "Kill off the block",
  "Two aces in a row",
  "Foot fault",
  "Coach yells from the bench",
  "Diving save",
  "Ball hits the ceiling or antenna",
  "Set point saved",
  "Side out on first ball",
  "Player celebrates loudly",
  "Ball hits a player in the face",
];

/** Picks 24 random squares from the pool and puts FREE in the middle. */
export function makeCardSquares(pool: string[]): string[] {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked = shuffled.slice(0, 24);
  picked.splice(12, 0, FREE_SQUARE);
  return picked;
}
