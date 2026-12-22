import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { assertGitCommitIdentity } from '../../../src/core/store/git.js';
import { cleanupTempPath } from '../../helpers/temp-cleanup.js';

/**
 * Node 24.23.0–24.x and 26.11.0–26.13.x build a child's default environment
 * from the OS environment block instead of `process.env`
 * (nodejs/node#65325 → regression nodejs/node#67954; fix nodejs/node#66883
 * landed in 26.14.0 but was not backported to 24.x). Once a host has
 * reassigned `process.env` — a test runner, an embedding CLI, any
 * `process.env = { ...process.env, X }` — every `execFile` call that omits
 * `env` silently drops the reassigned variables from the child.
 *
 * For store setup that surfaced as a wrong diagnosis: the identity preflight
 * (`git var GIT_COMMITTER_IDENT`) saw no `GIT_COMMITTER_NAME` and refused
 * with "No usable Git commit identity is configured" although the parent
 * process had one. The git helpers must therefore pass `env` explicitly.
 */
describe('store git helpers under a reassigned process.env', () => {
  let tempDir: string;
  let originalEnv: NodeJS.ProcessEnv;
  let originalCwd: string;
  let emptyConfig: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openspec-git-env-'));
    emptyConfig = path.join(tempDir, 'gitconfig-empty');
    fs.writeFileSync(emptyConfig, '');
    originalEnv = process.env;
    originalCwd = process.cwd();
  });

  afterEach(() => {
    process.env = originalEnv;
    // Leave the directory before deleting it: Windows refuses to remove the
    // process's own working directory (EBUSY), and the probe runs with cwd
    // inside tempDir on purpose.
    process.chdir(originalCwd);
    cleanupTempPath(tempDir);
  });

  it('sees the commit identity that only a reassigned process.env carries', async () => {
    // The reassignment is the point: the identity variables exist in the new
    // object and nowhere in the OS environment block.
    process.env = {
      ...process.env,
      GIT_CONFIG_GLOBAL: emptyConfig,
      GIT_CONFIG_SYSTEM: emptyConfig,
      GIT_AUTHOR_NAME: 'Reassigned Tester',
      GIT_AUTHOR_EMAIL: 'reassigned@example.com',
      GIT_COMMITTER_NAME: 'Reassigned Tester',
      GIT_COMMITTER_EMAIL: 'reassigned@example.com',
    };
    // Guard the guard: the probe cwd must not inherit an identity from a
    // surrounding repository's config, or the assertion is vacuous.
    process.chdir(tempDir);

    await expect(assertGitCommitIdentity(tempDir)).resolves.toBeUndefined();
  });

  it('still refuses when the reassigned process.env carries no identity', async () => {
    // Stripping the variables must reach the child too: an explicit `env`
    // that merely merged the OS block would leak the host runner's identity
    // and turn a real "no identity" into a false pass.
    //
    // Build a minimal env rather than deleting known identity keys: git also
    // auto-detects identity from `EMAIL`, from the hostname and user name, and
    // from any config the host exports (macOS runner images ship a system
    // gitconfig), so the only portable way to say "no identity" is to give
    // git nothing but what it needs to run.
    const { PATH, Path, HOME, USERPROFILE, SystemRoot, SYSTEMROOT, TEMP, TMP, TMPDIR } = process.env;
    process.env = {
      ...(PATH ? { PATH } : {}),
      ...(Path ? { Path } : {}),
      ...(HOME ? { HOME } : {}),
      ...(USERPROFILE ? { USERPROFILE } : {}),
      ...(SystemRoot ? { SystemRoot } : {}),
      ...(SYSTEMROOT ? { SYSTEMROOT } : {}),
      ...(TEMP ? { TEMP } : {}),
      ...(TMP ? { TMP } : {}),
      ...(TMPDIR ? { TMPDIR } : {}),
      HOME: HOME ?? USERPROFILE ?? tempDir,
      USERPROFILE: USERPROFILE ?? HOME ?? tempDir,
      XDG_CONFIG_HOME: path.join(tempDir, 'xdg-config'),
      GIT_CONFIG_GLOBAL: emptyConfig,
      GIT_CONFIG_SYSTEM: emptyConfig,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_TERMINAL_PROMPT: '0',
    };
    process.chdir(tempDir);

    await expect(assertGitCommitIdentity(tempDir)).rejects.toThrow(
      /No usable Git commit identity|Git is not available/
    );
  });
});
