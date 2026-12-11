/** How a known-failures list names the ROADMAP.md item that will fix an entry. */
export function activeItems(roadmap: string): string[] {
  const sections = roadmap.matchAll(/^## Active (?:for consumers|in the package)$([\s\S]*?)(?=^## |(?![\s\S]))/gm);
  return [...sections].flatMap((section) => section[1].split(/^- /m).slice(1));
}

/**
 * What is wrong with an entry's words: none given, or words that no Active item or more than one holds.
 * `name` starts each message.
 */
export function itemProblems(name: string, words: string | string[], items: string[]): string[] {
  const all = [words].flat();
  if (!all.length || all.some((w) => !w)) return [`${name}: needs a ROADMAP item`];
  return all.flatMap((w) => {
    const found = items.filter((item) => item.includes(w)).length;
    if (found === 1) return [];
    return [`${name}: ${found || 'no'} Active item${found > 1 ? 's' : ''} in ROADMAP.md with "${w}"`];
  });
}
