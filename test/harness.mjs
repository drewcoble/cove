// Minimal CDP-over-pipe harness: launches Chrome with a throwaway profile, loads the unpacked
// extension, opens an extension page and evaluates a test script inside it.
//
//   node test/harness.mjs . test/scenarios.js test/phase2.js     # behaviour tests
//   SHOT=/tmp/panel node test/harness.mjs . test/visual.js      # screenshots of the panel
//
// Branded Chrome ignores --load-extension, but still allows Extensions.loadUnpacked over a
// DevTools pipe when started with --enable-unsafe-extension-debugging.
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stageExtension } from './stage.mjs';
import { pathToFileURL } from 'node:url';

const [extArg, testFile, phase2File] = process.argv.slice(2);
const extPath = stageExtension(path.resolve(extArg));
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

let fixturePort;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/redirect')) { res.writeHead(302, { Location: '/home' }); return res.end(); }
  res.writeHead(200, { 'content-type': 'text/html' });
  // #far points at another site (localhost vs 127.0.0.1); #blank opens a new tab on the same site.
  res.end(`<title>Page ${req.url}</title><a id="l" href="/other">x</a> <a id="far" href="http://localhost:${fixturePort}/far">far</a> <a id="blank" href="/opened" target="_blank">blank</a>`);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
fixturePort = server.address().port;
const base = `http://127.0.0.1:${fixturePort}`;

const profile = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'cove-profile-'));
const chrome = spawn(CHROME, [
  '--headless', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
  `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  // Extra flags as a JSON array, e.g. host mapping for scripts/store-assets.mjs.
  ...JSON.parse(process.env.CHROME_ARGS || '[]'), 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let stderr = '';
chrome.stderr.on('data', d => (stderr += d));

let id = 0;
const pending = new Map();
let buf = '';
chrome.stdio[4].on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\0')) !== -1) {
    const msg = JSON.parse(buf.slice(0, i));
    buf = buf.slice(i + 1);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === 'Target.attachedToTarget') {
      onAttached(msg.params);
    }
  }
});

// Headless windows never have OS focus, so pages and frames report document.hasFocus() as
// false. Emulate a focused window on every page and frame (as a real browser in front would
// be), so behaviour that depends on focus, like the search overlay, is tested as users see it.
async function onAttached({ sessionId, targetInfo, waitingForDebugger }) {
  if (targetInfo.type === 'page' || targetInfo.type === 'iframe') {
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }, sessionId).catch(() => {});
    await cdp('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId).catch(() => {});
  }
  if (waitingForDebugger) await cdp('Runtime.runIfWaitingForDebugger', {}, sessionId).catch(() => {});
}
const cdp = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const msgId = ++id;
    pending.set(msgId, { resolve, reject });
    chrome.stdio[3].write(JSON.stringify({ id: msgId, method, params, sessionId }) + '\0');
  });

const done = code => { try { chrome.kill(); } catch {} server.close(); setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 500); return; process.exit(code); };
setTimeout(() => { console.error('TIMEOUT\n', stderr.slice(-2000)); done(2); }, +process.env.HARNESS_TIMEOUT || 90000);

try {
  await cdp('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  const { id: extId } = await cdp('Extensions.loadUnpacked', { path: extPath });
  await new Promise(r => setTimeout(r, 1500));
  const { targetId } = await cdp('Target.createTarget', { url: `chrome-extension://${extId}/src/sidepanel.html` });
  const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await new Promise(r => setTimeout(r, 1500));
  let res;
  if (testFile.endsWith('.mjs')) {
    const driver = await import(pathToFileURL(path.resolve(testFile)).href);
    res = { result: { value: await driver.run({ cdp, sessionId, targetId, extId, base }) } };
  } else {
    const script = fs.readFileSync(testFile, 'utf8').replaceAll('__BASE__', base);
    res = await cdp('Runtime.evaluate', { expression: script, awaitPromise: true, returnByValue: true }, sessionId);
  }
  if (res.exceptionDetails) { console.error('EXCEPTION', JSON.stringify(res.exceptionDetails, null, 2)); done(1); }
  // A phase-1 script may return JSON { log, payload }; payload is substituted for
  // __PAYLOAD__ in the phase-2 script (used by the export -> reinstall -> import test).
  let payload = 'null';
  try {
    const parsed = JSON.parse(res.result.value);
    if (parsed && 'log' in parsed) {
      res.result.value = parsed.log;
      payload = JSON.stringify(parsed.payload ?? null);
    }
  } catch {}
  console.log(res.result.value);
  if (process.env.SHOT) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: 300, height: 760, deviceScaleFactor: 2, mobile: false }, sessionId);
    await cdp('Runtime.evaluate', { expression: "document.documentElement.style.transition='none'" }, sessionId);
    for (const scheme of ['dark', 'light']) {
      await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }, sessionId);
      await new Promise(r => setTimeout(r, 600));
      const shot = await cdp('Page.captureScreenshot', { format: 'png' }, sessionId);
      fs.writeFileSync(process.env.SHOT + '-' + scheme + '.png', Buffer.from(shot.data, 'base64'));
    }
  }
  let out = res.result.value;
  if (phase2File) {
    await cdp('Target.closeTarget', { targetId }).catch(() => {});
    const again = await cdp('Extensions.loadUnpacked', { path: extPath });
    if (again.id !== extId) console.error('extension id changed', again.id, extId);
    let s2;
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise(r => setTimeout(r, 1500));
      try {
        const t2 = await cdp('Target.createTarget', { url: `chrome-extension://${extId}/src/sidepanel.html` });
        s2 = await cdp('Target.attachToTarget', { targetId: t2.targetId, flatten: true });
        await new Promise(r => setTimeout(r, 1000));
        const probe = await cdp('Runtime.evaluate', { expression: 'typeof chrome?.storage?.local', returnByValue: true }, s2.sessionId);
        if (probe.result.value === 'object') break;
        await cdp('Target.closeTarget', { targetId: t2.targetId }).catch(() => {});
      } catch (e) { /* extension still reloading */ }
    }
    const res2 = await cdp('Runtime.evaluate', { expression: fs.readFileSync(phase2File, 'utf8').replaceAll('__PAYLOAD__', payload), awaitPromise: true, returnByValue: true }, s2.sessionId);
    if (res2.exceptionDetails) { console.error('EXCEPTION', JSON.stringify(res2.exceptionDetails, null, 2)); done(1); }
    console.log('--- after extension reload (session state wiped) ---\n' + res2.result.value);
    out += res2.result.value;
  }
  done(/FAIL/.test(out) ? 1 : 0);
} catch (e) {
  console.error(e, stderr.slice(-2000));
  done(1);
}
