const MIN_WORDS = 20;
const MAX_WORDS = 30;

/**
 * The first 20 to 30 words of an about text. Ends after a sentence when one ends in that range,
 * and with "…" otherwise. A text of up to 30 words is shown whole.
 */
export function aboutPreview(about: string | null): string {
  const words = about?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length <= MAX_WORDS) return words.join(' ');

  for (let count = MAX_WORDS; count >= MIN_WORDS; count--) {
    if (/[.!?…]$/.test(words[count - 1])) return words.slice(0, count).join(' ');
  }
  return `${words.slice(0, MAX_WORDS).join(' ').replace(/[,;:–-]+$/, '')}…`;
}
