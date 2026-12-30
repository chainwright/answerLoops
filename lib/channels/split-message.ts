/**
 * Splits a long reply into parts of at most `maxLength` characters, for
 * platforms that refuse longer messages. Each part ends at the last line break
 * that fits, or at the last space when there is none, and in the middle of a
 * word only when the text has neither.
 */
export function splitMessage(text: string, maxLength: number): string[] {
  const parts: string[] = []
  let rest = text
  while (rest.length > maxLength) {
    // One character further: a break right after a full part still fits.
    const window = rest.slice(0, maxLength + 1)
    const breakAt = [window.lastIndexOf('\n'), window.lastIndexOf(' ')].find((at) => at > 0) ?? maxLength
    parts.push(rest.slice(0, breakAt))
    // Drop the break itself, but keep the indentation of the line after it.
    rest = rest.slice(breakAt).replace(/^(?:\n+| )/, '')
  }
  if (rest) parts.push(rest)
  return parts
}
