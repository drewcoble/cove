// Copies the extension to a temporary folder for a test run, with its optional permissions
// (website access, history, clipboard) made required, as if you'd allowed them all in settings:
// a headless browser can't answer Chrome's permission prompt. COVE_OPTIONAL=1 leaves them
// optional and ungranted, as on a fresh install.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SKIP = new Set(['.git', 'test', 'tasks']);

export function stageExtension(extPath) {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'cove-ext-'));
  fs.cpSync(extPath, dir, { recursive: true, filter: src => !SKIP.has(path.relative(extPath, src).split(path.sep)[0]) });
  if (!process.env.COVE_OPTIONAL) {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    manifest.permissions.push(...manifest.optional_permissions);
    manifest.host_permissions = manifest.optional_host_permissions;
    delete manifest.optional_permissions;
    delete manifest.optional_host_permissions;
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  }
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
