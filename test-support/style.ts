/** Merges the nested style arrays React Native allows into one plain object, so a test can read a value. */
export function flatStyle(style: unknown): Record<string, any> {
  return Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
}
