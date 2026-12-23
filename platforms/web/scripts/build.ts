#!/usr/bin/env node
/**
 * Compiles the TypeScript sources to plain JavaScript in dist/ (D-011).
 * Emits ESM (.mjs) and CommonJS (.cjs) for the root and sdui entry points, generates the .d.ts
 * files with tsc (ES module declarations in dist/, CommonJS ones in dist/cjs/), and stages the monorepo LICENSE so the tarball carries it.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';

const webRoot = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(webRoot, 'src');
const distDir = path.join(webRoot, 'dist');

try {
fs.rmSync(distDir, { recursive: true, force: true });

const entryPoints = { index: path.join(srcDir, 'index.ts'), 'sdui/index': path.join(srcDir, 'sdui/index.ts'), 'calendar/index': path.join(srcDir, 'calendar/index.ts'), 'forms/index': path.join(srcDir, 'forms/index.ts'), 'shots/index': path.join(srcDir, 'shots/index.ts') };
const shared: esbuild.BuildOptions = {
  entryPoints,
  outdir: distDir,
  bundle: true,
  packages: 'external',
  jsx: 'automatic',
  target: 'es2020',
  sourcemap: false,
  logLevel: 'warning',
};

esbuild.buildSync({ ...shared, format: 'esm', outExtension: { '.js': '.mjs' } });
esbuild.buildSync({ ...shared, format: 'cjs', outExtension: { '.js': '.cjs' } });

// Browser global for the *.card.html previews: React comes from the page's UMD script.
const reactGlobal: esbuild.Plugin = {
  name: 'react-global',
  setup(build) {
    build.onResolve({ filter: /^react(\/jsx-runtime)?$/ }, (args) => ({ path: args.path, namespace: 'react-global' }));
    build.onLoad({ filter: /.*/, namespace: 'react-global' }, (args) => ({
      loader: 'js',
      contents: args.path === 'react'
        ? 'module.exports = window.React;'
        : `const R = window.React;
exports.Fragment = R.Fragment;
exports.jsx = exports.jsxs = (type, { children, ...props }, key) => {
  if (key !== undefined) props.key = key;
  return Array.isArray(children) ? R.createElement(type, props, ...children) : R.createElement(type, props, children);
};`,
    }));
  },
};
await esbuild.build({
  entryPoints: [path.join(srcDir, 'index.ts')],
  outfile: path.join(distDir, '_ds_bundle.js'),
  bundle: true,
  format: 'iife',
  globalName: 'JudarnDesignSystem',
  jsx: 'automatic',
  target: 'es2020',
  plugins: [reactGlobal],
  logLevel: 'warning',
});

// Declarations are generated from the sources and mirror the source layout. The package is an ES module, so
// dist/ holds the declarations for `import`. dist/cjs/ holds a second copy for `require`; its package.json
// marks the folder CommonJS so TypeScript reads those declarations (and their relative imports) as CommonJS.
// src/tailwind.d.cts stays in src beside the generated tailwind.cjs.
for (const config of ['tsconfig.declarations.json', 'tsconfig.declarations.cjs.json']) {
  execFileSync('npx', ['--no-install', 'tsc', '-p', config], { cwd: webRoot, stdio: 'inherit' });
}
fs.writeFileSync(path.join(distDir, 'cjs/package.json'), '{ "type": "commonjs" }\n');
fs.copyFileSync(path.join(webRoot, 'src/sdui/schema.json'), path.join(distDir, 'sdui/schema.json'));

const license = path.resolve(webRoot, '../../LICENSE');
if (fs.existsSync(license)) fs.copyFileSync(license, path.join(webRoot, 'LICENSE'));

console.log('✓ Built @judarn/ui to dist/ (ESM + CJS, declarations, schema, LICENSE).');
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
