/**
 * Judarn Server-Driven UI (SDUI) Token Serializer & Hydration Engine.
 *
 * A payload is untrusted data. The validator accepts only the node types, the props of each type,
 * and the prop values listed below; anything else (`style`, `className`, `dangerouslySetInnerHTML`,
 * event handlers, `data-*`) is rejected, never forwarded to the DOM.
 */
import * as React from "react";
import { Button } from "../Button/Button.js";
import { Badge, Tag } from "../Badge/Badge.js";
import { Card } from "../Card/Card.js";
import { DataMatrix } from "../DataMatrix/DataMatrix.js";
import { DataTable } from "../DataTable/DataTable.js";
import { TextField } from "../TextField/TextField.js";

export type SDUINodeType =
  | "button"
  | "badge"
  | "tag"
  | "card"
  | "data-matrix"
  | "data-table"
  | "text-field"
  | "container"
  | "text";

export type SDUIColumn = string | { key: string; label: string; numeric?: boolean; width?: number | string; casing?: "uppercase" | "asWritten" };
export type SDUIRow = Record<string, string | number | boolean | null>;

/** Props accepted per node type. Any other prop is rejected by `validateSDUINode`. */
export interface SDUIPropsByType {
  button: { variant?: "primary" | "secondary" | "ghost" | "accent"; size?: "sm" | "md" | "lg"; block?: boolean; disabled?: boolean; type?: "button" | "submit" | "reset"; token?: string };
  badge: { variant?: "neutral" | "solid" | "accent" | "accent-tint" | "success"; accentColor?: string; token?: string };
  tag: { token?: string };
  card: { eyebrow?: string; eyebrowCasing?: "uppercase" | "asWritten"; title?: string; flat?: boolean; compact?: boolean; token?: string };
  "data-matrix": { columns?: SDUIColumn[]; rows?: SDUIRow[]; label?: string; token?: string };
  "data-table": { columns?: SDUIColumn[]; rows?: SDUIRow[]; token?: string };
  "text-field": { label?: string; hint?: string; error?: string; as?: "input" | "textarea" | "select"; invalid?: boolean; disabled?: boolean; labelCasing?: "uppercase" | "asWritten"; placeholder?: string; name?: string; type?: "text" | "email" | "number" | "password" | "search" | "tel" | "url"; defaultValue?: string; options?: Array<{ value: string; label: string }>; token?: string };
  container: { token?: string };
  text: { token?: string };
}

export interface SDUINode<T extends SDUINodeType = SDUINodeType> {
  type: T;
  props?: SDUIPropsByType[T];
  children?: SDUINode[];
  content?: string;
}

/** What `serializeTokens` reads: the flat token view from `scripts/lib/design-tokens.ts`. */
export interface SDUITokenView {
  space?: Record<string, { $value: string }>;
  measure?: Record<string, { $value: string }>;
  border?: Record<string, { $value: string }>;
  radius?: Record<string, { $value: string }>;
  color?: Record<string, {
    light?: { $value: string };
    dark?: { $value: string };
    lightHighContrast?: { $value: string };
    darkHighContrast?: { $value: string };
  }>;
}

export interface SDUITokenRegistry {
  $schema: string;
  space: Record<string, string>;
  measure: Record<string, string>;
  border: Record<string, string>;
  radius: Record<string, string>;
  color: Record<string, { light?: string; dark?: string; lightHighContrast?: string; darkHighContrast?: string }>;
}

type PropSpec =
  | { kind: "string" | "boolean" | "color" | "columns" | "rows" | "options" }
  | { kind: "enum"; values: readonly string[] };

export const VALID_NODE_TYPES: Set<SDUINodeType> = new Set<SDUINodeType>([
  "button",
  "badge",
  "tag",
  "card",
  "data-matrix",
  "data-table",
  "text-field",
  "container",
  "text",
]);

const BUTTON_VARIANTS = ["primary", "secondary", "ghost", "accent"];
const BADGE_VARIANTS = ["neutral", "solid", "accent", "accent-tint", "success"];
const SIZES = ["sm", "md", "lg"];
const CASINGS = ["uppercase", "asWritten"];

/** Wire names produced by `serializeTokens`, one namespace after another. */
export const VALID_TOKEN_NAMES: Set<string> = new Set([
  // color
  "substrate", "surfaceElevated", "surfaceRecessed", "ink100", "ink60", "ink30", "signalError",
  // radius
  "subtle", "control", "card", "badge",
  // space
  "half", "1", "2", "3", "4", "6", "8", "12", "16", "touch",
  // measure
  "body", "compact", "sidebar",
]);

const string: PropSpec = { kind: "string" };
const boolean: PropSpec = { kind: "boolean" };
const oneOf = (values: readonly string[]): PropSpec => ({ kind: "enum", values });
const columns: PropSpec = { kind: "columns" };
const rows: PropSpec = { kind: "rows" };
const colorValue: PropSpec = { kind: "color" };
const options: PropSpec = { kind: "options" };

/**
 * Props allowed per node type, with the value shape of each. This table is the single definition:
 * `schema.json` mirrors it and `verify-sdui.ts` fails when the two differ.
 */
export const SDUI_PROP_ALLOWLIST: Record<SDUINodeType, Record<string, PropSpec>> = {
  button: { variant: oneOf(BUTTON_VARIANTS), size: oneOf(SIZES), block: boolean, disabled: boolean, type: oneOf(["button", "submit", "reset"]), token: string },
  badge: { variant: oneOf(BADGE_VARIANTS), accentColor: colorValue, token: string },
  tag: { token: string },
  card: { eyebrow: string, eyebrowCasing: oneOf(CASINGS), title: string, flat: boolean, compact: boolean, token: string },
  "data-matrix": { columns, rows, label: string, token: string },
  "data-table": { columns, rows, token: string },
  "text-field": {
    label: string, hint: string, error: string, as: oneOf(["input", "textarea", "select"]),
    invalid: boolean, disabled: boolean, labelCasing: oneOf(CASINGS), placeholder: string,
    name: string, type: oneOf(["text", "email", "number", "password", "search", "tel", "url"]),
    defaultValue: string, options, token: string,
  },
  container: { token: string },
  text: { token: string },
};

const COLOR_PATTERN = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|oklch\([\d\s.%/deg]+\))$/i;
const COLUMN_KEYS = new Set(["key", "label", "numeric", "width", "casing"]);

const fail = (message: string): never => {
  throw new Error(message);
};

function validateColumns(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where}: "columns" must be an array.`);
  for (const col of value as unknown[]) {
    if (typeof col === "string") continue;
    if (!col || typeof col !== "object" || Array.isArray(col)) return fail(`${where}: a column must be a string or an object.`);
    for (const [k, v] of Object.entries(col)) {
      if (!COLUMN_KEYS.has(k)) fail(`${where}: unsupported column key "${k}".`);
      if ((k === "key" || k === "label") && typeof v !== "string") fail(`${where}: column "${k}" must be a string.`);
      if (k === "numeric" && typeof v !== "boolean") fail(`${where}: column "numeric" must be a boolean.`);
      if (k === "width" && typeof v !== "number" && typeof v !== "string") fail(`${where}: column "width" must be a number or string.`);
      if (k === "casing" && !CASINGS.includes(v as string)) fail(`${where}: column "casing" must be one of ${CASINGS.join(", ")}.`);
    }
    const { key, label } = col as { key?: unknown; label?: unknown };
    if (typeof key !== "string" || typeof label !== "string") fail(`${where}: a column needs "key" and "label" strings.`);
  }
}

function validateRows(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where}: "rows" must be an array.`);
  for (const row of value as unknown[]) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return fail(`${where}: a row must be an object.`);
    for (const cell of Object.values(row)) {
      if (cell !== null && !["string", "number", "boolean"].includes(typeof cell)) fail(`${where}: row cells must be strings, numbers, booleans or null.`);
    }
  }
}

function validateOptions(value: unknown, where: string): void {
  if (!Array.isArray(value)) fail(`${where} must be an array.`);
  for (const option of value as unknown[]) {
    if (!option || typeof option !== "object" || Array.isArray(option)) return fail(`${where}: an option must be an object.`);
    for (const k of Object.keys(option)) {
      if (k !== "value" && k !== "label") fail(`${where}: unsupported option key "${k}".`);
    }
    const { value: optionValue, label } = option as { value?: unknown; label?: unknown };
    if (typeof optionValue !== "string" || typeof label !== "string") fail(`${where}: an option needs "value" and "label" strings.`);
  }
}

function validateProp(type: string, name: string, spec: PropSpec, value: unknown): void {
  const where = `SDUI ${type} prop "${name}"`;
  switch (spec.kind) {
    case "string":
      if (typeof value !== "string") fail(`${where} must be a string.`);
      break;
    case "boolean":
      if (typeof value !== "boolean") fail(`${where} must be a boolean.`);
      break;
    case "enum":
      if (!spec.values.includes(value as string)) fail(`Unsupported ${where}: "${value}". Allowed: ${spec.values.join(", ")}`);
      break;
    case "color":
      if (typeof value !== "string" || !COLOR_PATTERN.test(value)) fail(`${where} must be a #hex, rgb() or oklch() colour.`);
      break;
    case "columns":
      validateColumns(value, where);
      break;
    case "rows":
      validateRows(value, where);
      break;
    case "options":
      validateOptions(value, where);
      break;
    default:
      fail(`${where} has an unknown spec.`);
  }
  if (name === "token" && !VALID_TOKEN_NAMES.has(value as string)) fail(`Unsupported SDUI token reference: "${value}".`);
}

/**
 * Normalizes canonical design tokens into an SDUI-ready wire format.
 * @param tokens - Flat token view from scripts/lib/design-tokens.ts (resolved from
 *   tokens/judarn.resolver.json), whose values are strings such as "16px" and "oklch(0.520 0.005 92)".
 * @returns SDUI token registry.
 */
export function serializeTokens(tokens: SDUITokenView): SDUITokenRegistry {
  if (!tokens || typeof tokens !== 'object') {
    throw new Error('Invalid tokens object provided for SDUI serialization.');
  }

  const sduiTokens: SDUITokenRegistry = {
    $schema: 'https://judarn.design/schemas/sdui/tokens/v1.json',
    space: {},
    measure: {},
    border: {},
    radius: {},
    color: {}
  };

  if (tokens.space) {
    for (const [key, val] of Object.entries(tokens.space)) {
      sduiTokens.space[key] = val.$value;
    }
  }

  if (tokens.measure) {
    for (const [key, val] of Object.entries(tokens.measure)) {
      sduiTokens.measure[key] = val.$value;
    }
  }

  if (tokens.border) {
    for (const [key, val] of Object.entries(tokens.border)) {
      sduiTokens.border[key] = val.$value;
    }
  }

  if (tokens.radius) {
    for (const [key, val] of Object.entries(tokens.radius)) {
      sduiTokens.radius[key] = val.$value;
    }
  }

  if (tokens.color) {
    for (const [key, val] of Object.entries(tokens.color)) {
      sduiTokens.color[key] = {
        light: val.light?.$value,
        dark: val.dark?.$value,
        lightHighContrast: val.lightHighContrast?.$value,
        darkHighContrast: val.darkHighContrast?.$value
      };
    }
  }

  return sduiTokens;
}

/**
 * Validates an SDUI node against Judarn invariants.
 * Throws for an unknown node type, a prop outside the type's allowlist, or an invalid prop value.
 * @param node - SDUI node to validate.
 * @returns True if valid, throws if invalid.
 */
export function validateSDUINode(input: unknown): boolean {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("SDUI Node must be a non-null object.");
  }
  // A payload is untrusted, so every field is checked below before anything relies on its type.
  const node = input as { type?: unknown; props?: unknown; content?: unknown; children?: unknown };
  if (!node.type || typeof node.type !== "string") {
    return fail('SDUI Node missing required "type" string property.');
  }
  const type = node.type as SDUINodeType;
  if (!VALID_NODE_TYPES.has(type)) {
    return fail(`Unsupported SDUI node type: "${node.type}". Allowed: ${Array.from(VALID_NODE_TYPES).join(", ")}`);
  }

  if (node.props !== undefined) {
    if (!node.props || typeof node.props !== "object" || Array.isArray(node.props)) return fail("SDUI Node props must be an object.");
    const props = node.props as Record<string, unknown>;
    const allowed = SDUI_PROP_ALLOWLIST[type];
    for (const [name, value] of Object.entries(props)) {
      if (!Object.prototype.hasOwnProperty.call(allowed, name)) {
        return fail(`Unsupported SDUI prop "${name}" on "${type}". Allowed: ${Object.keys(allowed).join(", ") || "none"}`);
      }
      validateProp(type, name, allowed[name], value);
    }
    if (props.options !== undefined && props.as !== "select") {
      return fail('SDUI text-field prop "options" needs "as": "select".');
    }
  }

  if (node.content !== undefined && typeof node.content !== "string") {
    return fail("SDUI Node content must be a string.");
  }

  if (node.children !== undefined) {
    if (!Array.isArray(node.children)) return fail("SDUI Node children must be an array.");
    for (const child of node.children) validateSDUINode(child);
  }

  return true;
}

/**
 * Creates a validated SDUI component node.
 * @param type - Component type.
 * @param props - Component properties.
 * @param children - Child SDUI nodes.
 * @param content - Text content for leaf nodes.
 * @returns SDUI Node.
 */
export function serializeComponent<T extends SDUINodeType>(
  type: T,
  props: SDUIPropsByType[T] = {},
  children: SDUINode[] = [],
  content: string | undefined = undefined,
): SDUINode<T> {
  const node: SDUINode<T> = { type, props: { ...props } };
  if (content !== undefined) node.content = String(content);
  if (Array.isArray(children) && children.length > 0) node.children = children;
  validateSDUINode(node);
  return node;
}

type ElementFactory = (type: React.ElementType, props: object, children: React.ReactNode[]) => React.ReactElement;
type TextFieldNodeProps = SDUIPropsByType["text-field"];

// A select takes its choices from `options`; the prop itself never reaches the DOM.
function textFieldProps({ options: _options, ...props }: TextFieldNodeProps): Omit<TextFieldNodeProps, "options"> {
  return props;
}

function textFieldChildren({ as, options }: TextFieldNodeProps, h: ElementFactory): React.ReactElement[] {
  if (as !== "select" || !options) return [];
  return options.map((o) => h("option", { key: o.value, value: o.value }, [o.label]));
}

/**
 * Deserializes an SDUI node into a hydrated React element tree.
 * @param node - SDUI Node.
 * @param customComponents - Optional map of component overrides (Button, Badge, Tag, Card, DataMatrix, DataTable, TextField).
 * @param reactInstance - Optional React instance.
 * @returns ReactElement.
 */
export function deserializeComponent(
  node: SDUINode,
  // `any` props: an override may take any props, and each is checked at the call site by the allowlist, not by its type.
  customComponents: Record<string, React.ComponentType<any>> = {},
  reactInstance: typeof React = React,
): React.ReactElement {
  validateSDUINode(node);

  const components: Record<string, React.ElementType> = {
    Button, Badge, Tag, Card, DataMatrix, DataTable, TextField,
    ...customComponents,
  };
  const h: ElementFactory = (type, props, children) => reactInstance.createElement(type, props, ...children);

  const childElements = node.children
    ? node.children.map((child, i) => {
        const el = deserializeComponent(child, customComponents, reactInstance);
        return reactInstance.isValidElement(el) ? reactInstance.cloneElement(el, { key: i }) : el;
      })
    : [];
  const contentOrChildren: React.ReactNode[] = node.content !== undefined ? [node.content] : childElements;

  // `token` documents which design token a node refers to; it is not a DOM attribute.
  const { token: _token, ...props } = (node.props || {}) as { token?: string } & Record<string, unknown>;

  switch (node.type) {
    case "button":
      return h(components.Button, props, contentOrChildren);
    case "badge":
      return h(components.Badge, props, contentOrChildren);
    case "tag":
      return h(components.Tag, props, contentOrChildren);
    case "card":
      return h(components.Card, props, contentOrChildren);
    case "data-matrix":
      return h(components.DataMatrix, props, []);
    case "data-table":
      return h(components.DataTable, props, []);
    case "text-field":
      return h(components.TextField, textFieldProps(props as TextFieldNodeProps), textFieldChildren(props as TextFieldNodeProps, h));
    case "container":
      return h("div", props, contentOrChildren);
    case "text":
      return h("span", props, [node.content || ""]);
    default:
      return fail(`Unhandled SDUI node type: ${node.type}`);
  }
}
