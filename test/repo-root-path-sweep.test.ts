import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

// Deriving a filesystem path from the pathname property of an import.meta URL
// is POSIX-only: on Windows it yields "/D:/a/...", path.resolve turns that
// into a device-less "\D:\a\...", and Node re-resolves it against the current
// drive — so every script path a test spawns becomes "D:\D:\a\..." and dies
// with MODULE_NOT_FOUND (CI run 46524707040, 114 failures across 8 files).
// fileURLToPath is the portable form and is what the rest of the tree uses.
// This sweep keeps it the only form.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SWEEP_ROOTS = ['src', 'test', 'extensions', 'scripts'];

// Built by concatenation so this file never matches itself; the comment above
// describes the idiom without spelling it out for the same reason.
const FORBIDDEN = 'new URL(import.meta.url)' + '.pathname';

const TEXT_EXTENSIONS = new Set(['.ts', '.js', '.mjs', '.cjs']);

function* walkFiles(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      yield* walkFiles(fullPath);
    } else if (entry.isFile() && TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      yield fullPath;
    }
  }
}

describe('repo root path conventions', () => {
  it('no code derives filesystem paths from the URL pathname property', () => {
    const offenders: string[] = [];

    for (const root of SWEEP_ROOTS) {
      const rootPath = path.join(REPO_ROOT, root);
      if (!fs.existsSync(rootPath)) {
        continue;
      }

      for (const filePath of walkFiles(rootPath)) {
        const lines = fs.readFileSync(filePath, 'utf-8').split('\n');
        lines.forEach((line, index) => {
          if (line.includes(FORBIDDEN)) {
            offenders.push(`${path.relative(REPO_ROOT, filePath)}:${index + 1}: ${line.trim()}`);
          }
        });
      }
    }

    expect(
      offenders,
      `Windows-hostile path derivation found (use fileURLToPath(import.meta.url)):\n${offenders.join('\n')}`
    ).toEqual([]);
  });
});
