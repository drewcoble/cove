// Optional permissions. Run both ways:
//   COVE_OPTIONAL=1 node test/harness.mjs . test/permissions.js   # fresh install: none granted
//   node test/harness.mjs . test/permissions.js                   # all granted
(async () => {
  const log = [];
  const ok = (pass, message) => log.push(`${pass ? 'PASS' : 'FAIL'} ${message}`);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const send = async (type, args = {}) => {
    const result = await chrome.runtime.sendMessage({ type, ...args });
    if (!result?.ok) throw new Error(result?.error);
    return result.result;
  };
  const rt = async () => (await chrome.storage.session.get('rt')).rt;
  const wait = async (predicate, what) => {
    for (let i = 0; i < 100; i++) { if (await predicate()) return; await sleep(60); }
    throw new Error('Timed out waiting for ' + what);
  };
  const openSettings = async () => {
    document.querySelector('#settings').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 100, clientY: 400 }));
    await sleep(300);
    const pop = document.querySelector('#popover');
    return name => pop.querySelector(`input[name=${name}], input[data-access=${name}]`);
  };
  try {
    const windowId = (await chrome.windows.getCurrent()).id;
    const { permissions = [], origins = [] } = await chrome.permissions.getAll();
    const granted = origins.length > 0;
    const scripts = await chrome.scripting.getRegisteredContentScripts();
    const toggle = await openSettings();

    if (granted) {
      ok(permissions.includes('history') && permissions.includes('clipboardWrite'), 'granted run: history and clipboard are granted');
      ok(scripts.some(s => s.id === 'peek-trigger'), 'website access registers the Option-click script');
      ok(toggle('sites').checked && toggle('clipboard').checked, 'settings show website and clipboard access as on');
      ok(!toggle('peekOnAltClick').disabled && toggle('peekOnAltClick').checked, 'Peek settings are available with website access');
      ok(toggle('searchHistory').checked, 'history in search is on with the permission');
      log.push('(run with COVE_OPTIONAL=1 for the fresh-install checks)');
      return log.join('\n');
    }

    ok(!permissions.includes('history') && !permissions.includes('clipboardWrite'), 'fresh install: no history or clipboard permission');
    ok(scripts.length === 0, 'no content script is registered without website access');
    ok(!toggle('sites').checked && !toggle('clipboard').checked, 'settings show website and clipboard access as off');
    ok(['peekOnAltClick', 'peekFromEssentials', 'peekInSplitView'].every(n => toggle(n).disabled && !toggle(n).checked),
      'Peek settings are off and disabled until website access is allowed');
    ok(!toggle('searchHistory').checked && !toggle('searchHistory').disabled, 'history in search shows off but can be turned on');

    // Without a click Chrome refuses the request, as it does when you decline the prompt.
    const history = toggle('searchHistory');
    history.checked = true;
    history.dispatchEvent(new Event('change'));
    await sleep(500);
    ok(!history.checked && !(await chrome.permissions.contains({ permissions: ['history'] })),
      'a declined history request leaves the setting off');
    ok(typeof chrome.history === 'undefined', 'the history API is unavailable to extension pages until allowed');
    document.querySelector('#popover').hidden = true;

    const copied = await send('copyUrl', { windowId });
    await sleep(200);
    const toast = document.querySelector('#toast');
    ok(copied === false, 'Copy URL does nothing without clipboard access');
    ok(/clipboard access/.test(toast.textContent) && toast.querySelector('button')?.textContent === 'Allow',
      'the sidebar offers to allow clipboard access');
    ok(!(await chrome.storage.session.get('pendingAccess')).pendingAccess, 'an open sidebar takes the offer straight away');

    // A sidebar that the shortcut has just opened picks the offer up when it starts.
    await chrome.storage.session.set({ pendingAccess: { access: 'clipboard', windowId, at: Date.now() } });
    const panel = await chrome.tabs.create({ windowId, url: chrome.runtime.getURL('src/sidepanel.html'), active: false });
    let fresh;
    await wait(() => {
      fresh = chrome.extension.getViews({ type: 'tab' }).find(v => v !== window && v.document.querySelector('#toast')?.textContent);
      return !!fresh;
    }, 'the new sidebar to offer clipboard access');
    ok(/clipboard access/.test(fresh.document.querySelector('#toast').textContent) && !(await chrome.storage.session.get('pendingAccess')).pendingAccess,
      'a newly opened sidebar offers to allow clipboard access');
    await chrome.tabs.remove(panel.id);

    const before = (await chrome.windows.getAll()).length;
    await send('peek', { url: '__BASE__/peek-target', windowId });
    await sleep(500);
    ok((await chrome.windows.getAll()).length === before, 'Peek does not open without website access');

    // Search started from the sidebar has no activeTab grant, so it opens as a tab.
    const page = await chrome.tabs.create({ windowId, url: '__BASE__/search-host', active: true });
    await wait(async () => (await chrome.tabs.get(page.id)).status === 'complete', 'page load');
    await send('openSearch', { windowId });
    await wait(async () => Object.values((await rt()).searches || {}).some(s => s.launcherTabId), 'search tab');
    const session = Object.values((await rt()).searches).find(s => s.launcherTabId);
    ok(session.tabId === page.id && session.overlay === false, 'search from the sidebar opens in a tab without website access');
    await send('openSearch', { windowId });
    await wait(async () => !Object.keys((await rt()).searches || {}).length, 'search to close');
  } catch (error) { log.push('FAIL ' + error.stack); }
  return log.join('\n');
})()
