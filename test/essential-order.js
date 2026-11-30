// Chrome's pinned tabs follow the Essentials order, and dragging pinned tabs in the tab strip
// reorders the Essentials.
(async () => {
  const log = [];
  const ok = (pass, message) => log.push(`${pass ? 'PASS' : 'FAIL'} ${message}`);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const send = async (type, args = {}) => {
    const result = await chrome.runtime.sendMessage({ type, ...args });
    if (!result?.ok) throw new Error(result?.error);
    return result.result;
  };
  const essentials = async () => (await chrome.storage.local.get('config')).config.essentials;
  const tabPin = async () => (await chrome.storage.session.get('rt')).rt.tabPin;
  const wait = async (predicate, what) => {
    for (let i = 0; i < 100; i++) { if (await predicate()) return; await sleep(60); }
    throw new Error('Timed out waiting for ' + what);
  };
  try {
    const windowId = (await chrome.windows.getCurrent()).id;
    // Pinned tabs in the strip, as pin ids, left to right.
    const strip = async () => {
      const pins = await tabPin();
      return (await chrome.tabs.query({ windowId, pinned: true })).sort((a, b) => a.index - b.index).map(t => pins[t.id]);
    };
    const same = async () => JSON.stringify(await strip()) === JSON.stringify(await essentials());

    for (const path of ['/one', '/two', '/three', '/four']) {
      const tab = await chrome.tabs.create({ windowId, url: '__BASE__' + path, active: false });
      await wait(async () => (await chrome.tabs.get(tab.id)).status === 'complete', 'page load');
      await send('pinTab', { tabId: tab.id, spaceId: null, index: 0 });
    }
    await wait(same, 'pinned tabs to match');
    ok((await essentials()).length === 4 && (await same()), 'Essentials added at the front still line up with Chrome\'s pinned tabs');

    let order = await essentials();
    await send('movePin', { pinId: order[3], spaceId: null, index: 0 });
    await wait(same, 'reorder to reach the strip');
    ok((await strip())[0] === order[3], 'reordering Essentials in Cove reorders Chrome\'s pinned tabs');

    // A drag in Chrome's tab strip (chrome.tabs.move is what the strip does).
    order = await essentials();
    const pins = await tabPin();
    const first = Number(Object.keys(pins).find(id => pins[id] === order[0]));
    await chrome.tabs.move(first, { index: 2 });
    await wait(async () => (await essentials())[2] === order[0], 'Cove to adopt the strip order');
    ok(await same(), 'dragging a pinned tab in Chrome\'s strip reorders the Essentials');

    // An unloaded Essential comes back in its place, not at the end.
    order = await essentials();
    await send('unloadPin', { windowId, pinId: order[1] });
    await wait(async () => !Object.values(await tabPin()).includes(order[1]), 'unload');
    ok(JSON.stringify(await essentials()) === JSON.stringify(order), 'unloading an Essential keeps the Essentials order');
    await send('openPin', { windowId, pinId: order[1] });
    await wait(same, 'reopened Essential to take its place');
    ok((await strip())[1] === order[1], 'a reopened Essential goes back to its place among the pinned tabs');
  } catch (error) { log.push('FAIL ' + error.stack); }
  return log.join('\n');
})()
