/**
 * Typed answers, written the same way everywhere. Only what cannot change the meaning is touched: spaces, commas,
 * and the capitals of something typed without any thought for them. It runs when something is saved and when a
 * profile is read, so profiles from before look right too.
 */

/** The languages to tap, in the order they are always shown. */
export const LANGUAGES = [
  "English", "Hindi", "Punjabi", "Urdu", "Bengali", "Marathi", "Gujarati", "Tamil", "Telugu", "Kannada", "Malayalam",
  "Odia", "Assamese", "Bhojpuri", "Maithili", "Haryanvi", "Rajasthani", "Kashmiri", "Dogri", "Sindhi", "Konkani", "Nepali",
  "Manipuri", "Sanskrit", "Indian Sign Language",
] as const;

const OTHER_NAMES: Record<string, string> = {
  eng: "English", oriya: "Odia", bangla: "Bengali", panjabi: "Punjabi", malyalam: "Malayalam", kannad: "Kannada",
  isl: "Indian Sign Language", meitei: "Manipuri",
};
const KNOWN = new Map<string, string>([
  ...LANGUAGES.map((name) => [name.toLowerCase(), name] as const), ...Object.entries(OTHER_NAMES),
]);

const spaces = (text: string) => text.replace(/\s+/g, " ").trim();
const allSmall = (text: string) => text === text.toLowerCase();
const allCapitals = (text: string) => text === text.toUpperCase();
const capital = (word: string) => word.replace(/\p{L}/u, (letter) => letter.toUpperCase());

/** "english,hindi" becomes English, Hindi: known names in one spelling and order, each once, then any others. */
export function tidyLanguages(typed: readonly string[]): string[] {
  const found = new Set<string>();
  for (const part of typed.flatMap((text) => text.split(/[,;/|&+\n]|\s+and\s+/i))) {
    const name = spaces(part).replace(/^[.\s-]+|[.\s-]+$/g, "");
    if (!/\p{L}/u.test(name)) continue;
    const known = KNOWN.get(name.toLowerCase());
    const words = name.split(" ").map((word) => KNOWN.get(word.toLowerCase()));
    if (known) found.add(known);
    // "english hindi", with nothing between them.
    else if (words.length > 1 && words.every((word) => word !== undefined)) words.forEach((word) => found.add(word));
    else {
      const other = allSmall(name) || allCapitals(name) ? name.toLowerCase().split(" ").map(capital).join(" ") : name;
      if (![...found].some((f) => f.toLowerCase() === other.toLowerCase())) found.add(other);
    }
  }
  const place = (name: string) => {
    const at = (LANGUAGES as readonly string[]).indexOf(name);
    return at < 0 ? LANGUAGES.length : at;
  };
  return [...found].sort((a, b) => place(a) - place(b));
}

/** A person's name. Capitals are added only when it was typed all in small letters or all in capitals. */
export function tidyName(typed: string): string {
  const name = spaces(typed).replace(/[\s,]+$/, "");
  if (!allSmall(name) && !(allCapitals(name) && /\p{L}{4}/u.test(name))) return name;
  return name.toLowerCase().replace(/(^|[\s.'’-])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase());
}

/** A job title. Only its first letter, and only when there are no capitals at all: "RCI" is left as it is. */
export function tidyTitle(typed: string): string {
  const title = tidyList(typed);
  return allSmall(title) ? capital(title) : title;
}

/** Qualifications and other lists: the spaces and commas, never a letter or a number. */
export function tidyList(typed: string): string {
  return spaces(typed)
    .replace(/\s+([,;])/g, "$1")
    .replace(/,(?:\s*,)+/g, ",")
    .replace(/([,;])(?=[^\s\d])/g, "$1 ")
    .replace(/^[\s,;]+|[\s,;]+$/g, "");
}

/** Lines about someone: no spaces at the ends and no more than one empty line. */
export function tidyLines(typed: string): string {
  return typed.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** "Rs. 1,500/-", "₹1500" and "50 min" are numbers too. Anything else is not. */
export function tidyNumber(typed: string): number {
  const text = typed.toLowerCase().replace(/₹|\b(?:rs|inr)\b\.?|rupees?|\/-|min(?:ute)?s?\b\.?|[,\s]/g, "");
  return /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
}
