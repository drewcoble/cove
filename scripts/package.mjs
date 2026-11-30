// Builds the Chrome Web Store upload: dist/cove-<version>.zip with only what the extension
// loads (manifest, src/, the PNG icons and the license), never tests, notes or SVG sources.
//
//   node scripts/package.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const files = [
  'manifest.json',
  'LICENSE',
  ...fs.readdirSync(path.join(root, 'src')).map(f => `src/${f}`),
  ...fs.readdirSync(path.join(root, 'icons')).filter(f => f.endsWith('.png')).map(f => `icons/${f}`),
];

// Everything the manifest and the extension's pages point at must be in the zip.
const referenced = new Set([
  manifest.background.service_worker,
  manifest.side_panel.default_path,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
  ...manifest.web_accessible_resources.flatMap(r => r.resources),
]);
for (const page of files.filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) {
    if (!/^[a-z]+:/i.test(ref)) referenced.add(path.posix.normalize(path.posix.join(path.posix.dirname(page), ref)));
  }
}
for (const file of files.filter(f => f.endsWith('.js'))) {
  const js = fs.readFileSync(path.join(root, file), 'utf8');
  for (const [, ref] of js.matchAll(/from '(\.[^']+)'/g)) referenced.add(path.posix.normalize(path.posix.join(path.posix.dirname(file), ref)));
  for (const [, ref] of js.matchAll(/['"`](src\/[\w.-]+\.(?:js|html))['"`]/g)) referenced.add(ref);
}
const missing = [...referenced].filter(f => !files.includes(f));
if (missing.length) throw new Error('Referenced but not packaged: ' + missing.join(', '));

const out = path.join(root, 'dist', `cove-${manifest.version}.zip`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.rmSync(out, { force: true });
// -X leaves out macOS extended attributes; -D leaves out directory entries.
execFileSync('zip', ['-q', '-X', '-D', out, ...files], { cwd: root });
const kb = (fs.statSync(out).size / 1024).toFixed(1);
console.log(`${path.relative(root, out)}  ${files.length} files, ${kb} KB, version ${manifest.version}`);
