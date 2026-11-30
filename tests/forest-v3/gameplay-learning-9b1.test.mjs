import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const lab = fileURLToPath(new URL('../../labs/forest-9b1/', import.meta.url));

test('9B-1 isolated HTML completes two combat runs with optional speech and rewards', t => {
  const folder = mkdtempSync(join(tmpdir(), 'forest-9b1-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const html = join(folder, 'Three-Realms-9B-1.html');
  execFileSync(process.execPath, [join(lab, 'build.cjs'), html, '--verify'], { stdio: 'pipe' });
  for (const extra of [[], ['--after']]) {
    const evidence = execFileSync(process.execPath, [join(lab, 'verify.cjs'), html, ...extra], { encoding: 'utf8' });
    t.diagnostic(evidence.trim());
  }
});
