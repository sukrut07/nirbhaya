/**
 * Splits text into grapheme clusters so Latin and Devanagari scripts (including combining vowel marks)
 * animate without breaking ligatures or characters mid-cluster.
 */
export function splitGraphemes(input: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(input), (item) => item.segment);
  }
  return Array.from(input);
}
