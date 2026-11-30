/** Joins class names, skipping falsy values, so consumer classes extend the base classes. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
