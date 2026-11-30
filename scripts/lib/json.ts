/**
 * Parsed JSON whose shape is checked at run time, not by the compiler: the loader's raw token files and
 * validators, package manifests, lockfiles, consumer data, MCP messages. Typing each of these in full
 * would only restate the validators that already check them. The loaded flat token view is not `Json`:
 * it has the generated `FlatTokens` type (`flat-tokens.generated.ts`). Every other `any` in this
 * repository has its own comment.
 */
export type Json = any;

// `Object.entries` and `Object.values` give `unknown` values for an `any` argument; these keep `Json`.
export const entries = (o: Json): [string, Json][] => Object.entries(o);
export const values = (o: Json): Json[] => Object.values(o);
