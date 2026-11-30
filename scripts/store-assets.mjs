// Makes the Chrome Web Store images in store/ from Cove's real sidebar and search, filled with
// made-up demo tabs served from a local server under *.example.com:
//
//   CHROME_ARGS='["--host-resolver-rules=MAP *.example.com 127.0.0.1","--disable-features=HttpsUpgrades"]' \
//     HARNESS_TIMEOUT=240000 node test/harness.mjs . scripts/store-assets.mjs
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'store');
const WORK = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'cove-store-'));
const PORT = 47811;
const SIDEBAR = { width: 340, height: 800 };
const PAGE = { width: 940, height: 800 };

// White glyphs on a coloured tile, used as each demo site's favicon and page logo.
const GLYPHS = {
  mail: '<rect x="5" y="7" width="14" height="10" rx="2"/><path d="m5.5 8 6.5 5 6.5-5"/>',
  calendar: '<rect x="5" y="6" width="14" height="13" rx="2"/><path d="M5 10h14M9 4v4M15 4v4"/>',
  chat: '<path d="M6 7h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7l-4 3v-3H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/>',
  doc: '<path d="M8 4h6l4 4v12H8z"/><path d="M10.5 12h5M10.5 15h5"/>',
  board: '<rect x="5" y="5" width="4" height="14" rx="1"/><rect x="10" y="5" width="4" height="9" rx="1"/><rect x="15" y="5" width="4" height="11" rx="1"/>',
  code: '<path d="m9 8-4 4 4 4M15 8l4 4-4 4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 7c0-1 1-1 1-2M13 7c0-1 1-1 1-2"/>',
  plane: '<path d="M3 13l18-7-7 18-2.5-8.5z"/>',
  note: '<path d="M10 17V6l9-2v11"/><circle cx="7.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  book: '<path d="M5 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H5zM19 5h-6M19 5v12h-6"/>',
};
const icon = (glyph, color) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="${color}"/>` +
  `<g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[glyph]}</g></svg>`;

const lorem = [
  'Ship the offline mode beta to the first 50 teams and collect feedback weekly.',
  'Cut median sync time below two seconds on large workspaces.',
  'Replace the legacy import flow with the new guided setup.',
];
const PAGES = {
  'mail.example.com/': { title: 'Inbox (3) – Mail', app: 'Mail', glyph: 'mail', color: '#d9534f' },
  'calendar.example.com/': { title: 'Calendar – This week', app: 'Calendar', glyph: 'calendar', color: '#3b7ddd' },
  'chat.example.com/': { title: 'Chat – #design', app: 'Chat', glyph: 'chat', color: '#7c5cd6' },
  'docs.example.com/roadmap': { title: 'Q3 Roadmap – Docs', app: 'Docs', glyph: 'doc', color: '#2f8f6b', doc: 'roadmap' },
  'docs.example.com/specs': { title: 'Design specs – Docs', app: 'Docs', glyph: 'doc', color: '#2f8f6b' },
  'docs.example.com/standup': { title: 'Standup notes – Docs', app: 'Docs', glyph: 'doc', color: '#2f8f6b' },
  'handbook.example.com/': { title: 'Team handbook', app: 'Handbook', glyph: 'book', color: '#c27c0e' },
  'tracker.example.com/': { title: 'Sprint 14 – Tracker', app: 'Tracker', glyph: 'board', color: '#0b8a9c' },
  'code.example.com/pull/142': { title: 'Add offline mode · Pull request #142', app: 'Code', glyph: 'code', color: '#333a45' },
  'code.example.com/docs/api': { title: 'API reference – Sync', app: 'Code', glyph: 'code', color: '#333a45' },
  'weather.example.com/': { title: 'Weather – Seattle', app: 'Weather', glyph: 'sun', color: '#e3a008' },
  'recipes.example.com/': { title: 'Weeknight lemon pasta – Recipes', app: 'Recipes', glyph: 'bowl', color: '#d4622a' },
  'travel.example.com/': { title: 'Lisbon trip – Itinerary', app: 'Travel', glyph: 'plane', color: '#1f7fb8', doc: 'trip' },
  'music.example.com/': { title: 'Focus mix – Music', app: 'Music', glyph: 'note', color: '#d6336c' },
};

const BODIES = {
  roadmap: `<h1>Q3 Roadmap</h1><p class="meta">Product · Updated Monday</p>
    <h2>Goals</h2><ul>${lorem.map(l => `<li>${l}</li>`).join('')}</ul>
    <h2>Milestones</h2><table><tr><th>Milestone</th><th>Owner</th><th>Date</th><th>Status</th></tr>
    <tr><td>Offline mode beta</td><td>Platform</td><td>Jul 18</td><td><span class="pill ok">On track</span></td></tr>
    <tr><td>Sync performance</td><td>Infra</td><td>Aug 8</td><td><span class="pill warn">At risk</span></td></tr>
    <tr><td>Guided setup</td><td>Growth</td><td>Aug 29</td><td><span class="pill ok">On track</span></td></tr>
    <tr><td>Public API v2</td><td>Platform</td><td>Sep 19</td><td><span class="pill">Planned</span></td></tr></table>
    <h2>Open questions</h2><p>Do we gate offline mode behind the beta flag for enterprise plans, or ship it to everyone with a staged rollout? Decide by the July planning review.</p>`,
  trip: `<h1>Lisbon trip</h1><p class="meta">Itinerary · 5 days</p>
    <div class="days">${[
      ['Thu', 'Arrive, check in near Alfama, dinner in Graça'],
      ['Fri', 'Tram 28, castle, sunset at the miradouro'],
      ['Sat', 'Day trip to Sintra: Pena Palace and the gardens'],
      ['Sun', 'Belém: tower, monastery and pastries'],
      ['Mon', 'LX Factory, then the airport'],
    ].map(([d, t]) => `<div class="day"><b>${d}</b><span>${t}</span></div>`).join('')}</div>
    <h2>Bookings</h2><ul><li>Flights confirmed, seats 14A and 14B</li><li>Apartment in Alfama, 4 nights</li><li>Sintra train tickets on Saturday morning</li></ul>`,
};

function page({ title, app, glyph, color, doc }) {
  const body = BODIES[doc] ?? `<h1>${title.split(' – ')[0]}</h1><p class="meta">${app}</p><p>${lorem.join(' ')}</p>`;
  return `<!doctype html><meta charset="utf-8"><title>${title}</title><link rel="icon" href="/favicon.svg">
  <style>
    body { margin: 0; font: 15px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1f2328; background: #f6f7f9; }
    header { display: flex; align-items: center; gap: 10px; height: 56px; padding: 0 28px; background: #fff; border-bottom: 1px solid #e3e6ea; font-weight: 600; }
    header img { width: 26px; height: 26px; }
    header nav { margin-left: auto; display: flex; gap: 18px; color: #67707a; font-weight: 500; font-size: 14px; }
    main { max-width: 720px; margin: 28px auto; background: #fff; border: 1px solid #e3e6ea; border-radius: 12px; padding: 32px 40px; }
    h1 { margin: 0; font-size: 28px; } h2 { margin: 26px 0 8px; font-size: 17px; }
    .meta { margin: 4px 0 0; color: #67707a; font-size: 13px; }
    ul { padding-left: 20px; margin: 0; } li { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #eceef1; } th { color: #67707a; font-weight: 500; }
    .pill { padding: 2px 8px; border-radius: 99px; background: #eef0f3; font-size: 12px; }
    .ok { background: #e3f4ea; color: #1d7a45; } .warn { background: #fdf0d8; color: #9a5b00; }
    .days { display: grid; gap: 8px; margin-top: 18px; } .day { display: flex; gap: 14px; padding: 10px 14px; background: #f6f7f9; border-radius: 8px; }
    .day b { width: 36px; color: ${color}; }
  </style>
  <header><img src="/favicon.svg" alt="">${app}<nav><span>Home</span><span>Shared</span><span>Recent</span></nav></header>
  <main>${body}</main>`;
}

const server = http.createServer((req, res) => {
  const host = (req.headers.host || '').split(':')[0];
  const key = Object.keys(PAGES).find(k => k === host + req.url) ?? Object.keys(PAGES).find(k => k.startsWith(host + '/'));
  const p = PAGES[key];
  if (!p) return res.writeHead(404).end();
  if (req.url === '/favicon.svg') return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end(icon(p.glyph, p.color));
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page(p));
});

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function run({ cdp, sessionId, extId }) {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const ev = async (expression, sid = sessionId) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sid);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };

  // ---- Demo setup, through Cove's own handlers.
  const W = await ev(`(async () => {
    const send = async (type, a = {}) => { const r = await chrome.runtime.sendMessage({ type, ...a }); if (!r?.ok) throw new Error(type + ': ' + r?.error); return r.result; };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const loaded = async id => { for (let i = 0; i < 80; i++) { const t = await chrome.tabs.get(id); if (t.status === 'complete' && t.favIconUrl) return; await sleep(100); } };
    const { config } = await chrome.storage.local.get('config');
    const work = config.spaces[0].id;
    await send('updateSpace', { spaceId: work, name: 'Work', icon: '', color: 'blue' });
    const W = (await chrome.windows.create({ url: 'http://docs.example.com:${PORT}/roadmap' })).id;
    await sleep(1500);
    const personal = await send('createSpace', { windowId: W, name: 'Personal', color: 'green' });
    await send('createSpace', { windowId: W, name: 'Side project', color: 'purple' });
    await send('switchSpace', { windowId: W, spaceId: work });
    const open = async (url, spaceId = work) => { const id = await send('newTab', { windowId: W, spaceId, url }); await loaded(id); return id; };

    for (const url of ['http://mail.example.com:${PORT}/', 'http://calendar.example.com:${PORT}/', 'http://chat.example.com:${PORT}/']) {
      await send('pinTab', { tabId: await open(url), spaceId: null });
    }
    const roadmap = (await chrome.tabs.query({ windowId: W })).find(t => t.url.includes('/roadmap')).id;
    await loaded(roadmap);
    const projects = await send('createFolder', { spaceId: work, name: 'Projects' });
    await send('pinTab', { tabId: roadmap, spaceId: work, folderId: projects });
    await send('pinTab', { tabId: await open('http://docs.example.com:${PORT}/specs'), spaceId: work, folderId: projects });
    await send('pinTab', { tabId: await open('http://handbook.example.com:${PORT}/'), spaceId: work });
    const tracker = await open('http://tracker.example.com:${PORT}/');
    await send('pinTab', { tabId: tracker, spaceId: work });
    const cfg = (await chrome.storage.local.get('config')).config;
    await send('renamePin', { pinId: cfg.spaces.find(s => s.id === work).pins.at(-1), title: 'Sprint board' });

    const pr = await open('http://code.example.com:${PORT}/pull/142');
    const api = await open('http://code.example.com:${PORT}/docs/api');
    await send('setTabParent', { tabId: api, parentId: pr });
    await open('http://docs.example.com:${PORT}/standup');
    await open('http://weather.example.com:${PORT}/');

    await send('pinTab', { tabId: await open('http://travel.example.com:${PORT}/', personal), spaceId: personal });
    await send('pinTab', { tabId: await open('http://recipes.example.com:${PORT}/', personal), spaceId: personal });
    await open('http://music.example.com:${PORT}/', personal);

    await send('switchSpace', { windowId: W, spaceId: work });
    await chrome.tabs.update(roadmap, { active: true });
    await sleep(800);
    return W;
  })()`);

  // ---- A sidebar for window W, in its own window so it isn't one of W's tabs.
  const { targetId: panelTarget } = await cdp('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { sessionId: panel } = await cdp('Target.attachToTarget', { targetId: panelTarget, flatten: true });
  await cdp('Page.enable', {}, panel);
  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `if (globalThis.chrome?.windows) chrome.windows.getCurrent = () => chrome.windows.get(${W});`,
  }, panel);
  await cdp('Emulation.setDeviceMetricsOverride', { ...SIDEBAR, deviceScaleFactor: 2, mobile: false }, panel);
  await cdp('Page.navigate', { url: `chrome-extension://${extId}/src/sidepanel.html` }, panel);
  await sleep(1500);
  await ev("document.documentElement.style.transition = 'none'", panel);

  const pageSession = async match => {
    const { targetInfos } = await cdp('Target.getTargets');
    const t = targetInfos.find(x => x.type === 'page' && x.url.includes(match));
    const { sessionId: s } = await cdp('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    await cdp('Emulation.setDeviceMetricsOverride', { ...PAGE, deviceScaleFactor: 2, mobile: false }, s);
    // As the harness does: a headless window never has OS focus, and search needs it.
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }, s);
    return s;
  };
  const scheme = async (value, ...sessions) => {
    for (const s of sessions) await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }, s);
    await sleep(500);
  };
  const shot = async (s, name) => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s);
    fs.writeFileSync(path.join(WORK, name), Buffer.from(data, 'base64'));
    return name;
  };
  const shots = [];

  // 1. Work space, dark.
  const roadmapPage = await pageSession('/roadmap');
  await scheme('dark', panel);
  shots.push([await shot(panel, 'side-1.png'), await shot(roadmapPage, 'page-1.png')]);

  // 2. Personal space, light, on the itinerary.
  await ev(`(async () => {
    const { config } = await chrome.storage.local.get('config');
    await chrome.runtime.sendMessage({ type: 'switchSpace', windowId: ${W}, spaceId: config.spaces[1].id });
    const trip = (await chrome.tabs.query({ windowId: ${W} })).find(t => t.url.includes('travel.example.com'));
    await chrome.tabs.update(trip.id, { active: true });
  })()`);
  await sleep(1200);
  const tripPage = await pageSession('travel.example.com');
  await scheme('light', panel);
  shots.push([await shot(panel, 'side-2.png'), await shot(tripPage, 'page-2.png')]);

  // 3. Search over the roadmap, dark.
  await ev(`(async () => {
    const { config } = await chrome.storage.local.get('config');
    await chrome.runtime.sendMessage({ type: 'switchSpace', windowId: ${W}, spaceId: config.spaces[0].id });
    const doc = (await chrome.tabs.query({ windowId: ${W} })).find(t => t.url.includes('/roadmap'));
    await chrome.tabs.update(doc.id, { active: true });
  })()`);
  await sleep(1000);
  await scheme('dark', panel, roadmapPage);
  // The overlay needs keyboard focus, or it swaps itself for a search tab.
  await ev(`chrome.windows.update(${W}, { focused: true })`);
  await sleep(300);
  await ev(`chrome.runtime.sendMessage({ type: 'openSearch', windowId: ${W} })`);
  let frame;
  for (let i = 0; i < 40 && !frame; i++) {
    await sleep(250);
    frame = (await cdp('Target.getTargets')).targetInfos.find(t => t.type === 'iframe' && t.url.includes('launcher.html'));
  }
  if (!frame) throw new Error('search did not open over the page: ' + await ev(`chrome.storage.session.get('rt').then(({ rt }) => JSON.stringify(rt.searches))`)
    + ' page: ' + await ev(`JSON.stringify({ host: !!document.querySelector('cove-search'), focus: document.hasFocus(), url: location.href })`, roadmapPage));
  const { sessionId: launcher } = await cdp('Target.attachToTarget', { targetId: frame.targetId, flatten: true });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, launcher);
  await ev(`(() => { const i = document.querySelector('#search'); i.value = 'doc'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`, launcher);
  await sleep(800);
  shots.push([await shot(panel, 'side-3.png'), await shot(roadmapPage, 'page-3.png')]);
  await ev(`(() => { const i = document.querySelector('#search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })()`, launcher);
  await ev(`chrome.runtime.sendMessage({ type: 'openSearch', windowId: ${W} })`);
  await sleep(800);

  // 4. Settings, light.
  await scheme('light', panel, roadmapPage);
  await ev("document.querySelector('#settings').click()", panel);
  await sleep(600);
  shots.push([await shot(panel, 'side-4.png'), await shot(roadmapPage, 'page-4.png')]);

  // ---- Compose at the store's exact sizes.
  const { targetId: composeTarget } = await cdp('Target.createTarget', { url: 'about:blank', newWindow: true });
  const { sessionId: compose } = await cdp('Target.attachToTarget', { targetId: composeTarget, flatten: true });
  await cdp('Page.enable', {}, compose);
  const render = async (html, size, file) => {
    const htmlPath = path.join(WORK, file.replace('.png', '.html'));
    fs.writeFileSync(htmlPath, html);
    await cdp('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false }, compose);
    await cdp('Page.navigate', { url: pathToFileURL(htmlPath).href }, compose);
    await sleep(900);
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, compose);
    fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  };
  fs.mkdirSync(OUT, { recursive: true });
  for (const [i, [side, pg]] of shots.entries()) {
    await render(`<body style="margin:0;display:flex;background:#000">
      <img src="${side}" style="width:${SIDEBAR.width}px;height:${SIDEBAR.height}px">
      <img src="${pg}" style="width:${PAGE.width}px;height:${PAGE.height}px"></body>`, { width: 1280, height: 800 }, `screenshot-${i + 1}.png`);
  }

  // Promo tiles: the icon, the name and a line, on the icon's own colours.
  fs.copyFileSync(path.join(ROOT, 'icons/icon128.png'), path.join(WORK, 'icon128.png'));
  const tile = (w, h, iconSize, name, line, extra = '') => `<body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;
    background:linear-gradient(135deg,#0d2b40,#11707f);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
    display:flex;align-items:center;gap:${iconSize / 4}px;padding:0 ${iconSize / 2}px;box-sizing:border-box;color:#fff">
    <img src="icon128.png" style="width:${iconSize}px;height:${iconSize}px;margin:-${iconSize / 8}px">
    <div><div style="font-size:${name}px;font-weight:700;letter-spacing:-.02em">Cove</div>
    <div style="font-size:${line}px;color:#f3d9a8;margin-top:4px">Vertical tabs, spaces and Essentials</div></div>${extra}</body>`;
  await render(`<body style="margin:0;width:440px;height:280px;background:linear-gradient(135deg,#0d2b40,#11707f);
    font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#fff;display:flex;flex-direction:column;
    align-items:center;justify-content:center;text-align:center">
    <img src="icon128.png" style="width:104px;height:104px;margin:-10px 0 -6px">
    <div style="font-size:46px;font-weight:700;letter-spacing:-.02em">Cove</div>
    <div style="font-size:17px;color:#f3d9a8;margin-top:2px">Vertical tabs, spaces and Essentials</div></body>`,
    { width: 440, height: 280 }, 'promo-small.png');
  await render(tile(1400, 560, 200, 104, 30,
    `<img src="side-1.png" style="margin-left:auto;align-self:flex-end;width:340px;height:520px;object-fit:cover;object-position:top;border-radius:14px 14px 0 0;box-shadow:0 20px 60px rgba(0,0,0,.45)">`),
    { width: 1400, height: 560 }, 'promo-marquee.png');

  server.close();
  return 'PASS wrote ' + fs.readdirSync(OUT).filter(f => f.endsWith('.png')).join(', ');
}
