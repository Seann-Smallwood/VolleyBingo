// The terms that can show up on a Volley Bingo card, and the rules for
// building a card from them.
//
// Card rules:
// - 5x5 grid. The middle square is always "Ace" (the free space), and
//   "Ace" never appears anywhere else on the card.
// - The other 24 squares are picked at random from the term list.
// - No term appears twice on the same card.
// - Terms starting with "*" are rare: they are picked less often, and a
//   card has at most 2 of them. The "*" is never shown on the card.

/** The free space in the middle of every card (index 12). */
export const FREE_SQUARE = "Ace";

/** Marks a rare term in the list. */
export const RARE_PREFIX = "*";

/** At most this many rare terms on one card. */
export const MAX_RARE_PER_CARD = 2;

/** A rare term is this many times as likely to be picked as a normal one. */
export const RARE_WEIGHT = 0.4;

/** Squares on a card besides the free space. */
const SQUARES_TO_PICK = 24;

// To add, remove or rename a term, edit this list. Put "*" in front of a
// term to make it rare. Changes apply to games created after the change.
export const DEFAULT_SQUARES: string[] = [
  "Knuckles set",
  "Knuckle kill",
  "Knuckle pass",
  "ROOF",
  "Tool",
  "Cobra",
  "Ice cream scoop",
  "Gator",
  "Diving save",
  "Trickle ace",
  "*Facial / domed",
  "*Double block",
  "Hubby wife ace",
  "Middle deep ace",
  "*Corner pocket ring",
  "Double call",
  "Foot fault",
  "Jump set",
  "Argue with call",
  "*Cramp",
  "Kong block",
  "Joust",
  "*Chest dig",
  "Over set",
  "OT score",
  "Under net serve",
  "Foot touch",
  "Shoot set",
  "Bump kill",
  "Over on one",
  "Set over",
  "Sky ball",
  "Net violation",
  "Cutty kill",
  "Jumbo",
  "Shank pass",
  "Bounce",
  "High line",
  "Option kill",
  "Swat block",
  "Serve out",
  "Serve into net",
  "Play out of net",
  "Dig",
  "Antenna",
  "Hitting error",
  "Flipper",
];

type Term = { label: string; rare: boolean };

/**
 * Turns a raw term list into clean terms: strips the "*", trims spaces,
 * drops blanks, drops the free space, and drops duplicates (ignoring case).
 */
export function parseTerms(pool: string[]): Term[] {
  const seen = new Set<string>([FREE_SQUARE.toLowerCase(), "free"]);
  const terms: Term[] = [];
  for (const raw of pool) {
    let label = raw.trim();
    const rare = label.startsWith(RARE_PREFIX);
    if (rare) label = label.slice(RARE_PREFIX.length).trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    terms.push({ label, rare });
  }
  return terms;
}

/**
 * Builds one card: 25 squares in row order with "Ace" in the middle.
 * Follows the card rules at the top of this file.
 */
export function makeCardSquares(pool: string[]): string[] {
  const terms = parseTerms(pool);

  // Weighted random order without repeats: each term gets a random key,
  // and higher weight makes a higher key more likely. Sort by key.
  const ordered = terms
    .map((term) => ({
      term,
      key: Math.random() ** (1 / (term.rare ? RARE_WEIGHT : 1)),
    }))
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.term);

  const picked: string[] = [];
  const skippedRare: string[] = [];
  let rareCount = 0;
  for (const term of ordered) {
    if (picked.length === SQUARES_TO_PICK) break;
    if (term.rare && rareCount >= MAX_RARE_PER_CARD) {
      skippedRare.push(term.label);
      continue;
    }
    if (term.rare) rareCount++;
    picked.push(term.label);
  }

  // Only if the list has too few normal terms: fill with extra rare ones
  // rather than make a card with empty squares.
  while (picked.length < SQUARES_TO_PICK && skippedRare.length > 0) {
    picked.push(skippedRare.shift()!);
  }
  if (picked.length < SQUARES_TO_PICK) {
    throw new Error(
      `The term list needs at least ${SQUARES_TO_PICK} different terms besides "${FREE_SQUARE}".`,
    );
  }

  // The weighted order isn't a fair layout (common terms would bunch up
  // first), so shuffle positions before placing them on the grid.
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  picked.splice(12, 0, FREE_SQUARE);
  return picked;
}
