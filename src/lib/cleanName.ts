/**
 * A name that is safe to show: no control characters or angle brackets, runs of spaces squeezed,
 * trimmed, at most 20 characters. Used for board names and player-card display names alike, so
 * both go through the same filter wherever they came from.
 */
export function cleanName(text: string): string {
  return text
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);
}
