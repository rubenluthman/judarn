/**
 * Parsed JSON whose shape is checked at run time, not by the compiler: the loader's raw token files and
 * validators, package manifests, lockfiles, consumer data, MCP messages. Typing each of these in full
 * would only restate the validators that already check them. The loaded flat token view is not `Json`:
 * it has the generated `FlatTokens` type (`flat-tokens.generated.ts`). Every other `any` in this
 * repository has its own comment.
 */
export type Json = any;

// `Object.entries` and `Object.values` give `unknown` values for an `any` argument; these keep `Json`
// for untyped input and give a typed object's own value type, so a loop over a token group keeps its types.
export const entries = <T extends object>(o: T): [string, T[keyof T]][] => Object.entries(o) as [string, T[keyof T]][];
export const values = <T extends object>(o: T): T[keyof T][] => Object.values(o) as T[keyof T][];
