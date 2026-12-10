/** The {{name}} placeholders in a template text, in order of first use. */
export function placeholdersIn(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{\s*([A-Za-z]+)\s*\}\}/g)].map((match) => match[1]!))];
}

/** Placeholders the text uses that the message does not provide. */
export function unknownPlaceholders(text: string, allowed: readonly string[]): string[] {
  return placeholdersIn(text).filter((name) => !allowed.includes(name));
}

/** Placeholders the current wording uses that the new wording drops. */
export function missingPlaceholders(current: string, next: string): string[] {
  const kept = placeholdersIn(next);
  return placeholdersIn(current).filter((name) => !kept.includes(name));
}

/**
 * How many SMS parts a text takes. Tamil and Sinhala need Unicode SMS: 70 characters in one part, 67 per part when
 * longer. Plain English fits 160, or 153 per part.
 */
export function smsSegments(text: string): number {
  if (text.length === 0) {
    return 0;
  }
  const unicode = /[^\x00-\x7F]/.test(text);
  const [single, multi] = unicode ? [70, 67] : [160, 153];
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
}
