#!/usr/bin/env node
/**
 * Exits 1 when a folder's `node_modules` does not hold what its `package-lock.json` asks for, so the gate reinstalls
 * instead of testing a changed or removed dependency against the old install.
 * Compares the packages, not the files' dates: a release's version bump also writes the lockfile, and needs no install.
 * Run: node scripts/check-install.ts [folder]
 */
import fs from 'node:fs';
import path from 'node:path';

interface LockedPackage { version?: string; integrity?: string; optional?: boolean; devOptional?: boolean }

/** The packages that differ between the lockfile and the install npm recorded; null when nothing is installed. */
export function staleInstall(folder: string): string[] | null {
  const packages = (file: string): Record<string, LockedPackage> => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')).packages;
  // npm's own record of what it put in node_modules.
  if (!fs.existsSync(path.join(folder, 'node_modules/.package-lock.json'))) return null;
  const { '': _project, ...wanted } = packages('package-lock.json');
  const installed = packages('node_modules/.package-lock.json');
  return [...new Set([...Object.keys(wanted), ...Object.keys(installed)])].filter((name) => {
    const [want, have] = [wanted[name], installed[name]];
    if (!want) return true;
    // npm leaves out an optional package made for another system.
    if (!have) return !want.optional && !want.devOptional;
    return want.version !== have.version || want.integrity !== have.integrity || !fs.existsSync(path.join(folder, name));
  });
}

if (import.meta.main) {
  const folder = process.argv[2] ?? '.';
  const stale = staleInstall(folder);
  if (stale === null || stale.length > 0) {
    console.log(`${folder}/node_modules ${stale ? `differs from package-lock.json: ${stale.join(', ')}` : 'is not installed'}.`);
    process.exitCode = 1;
  }
}
