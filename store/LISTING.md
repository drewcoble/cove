# Chrome Web Store listing

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole),
tab by tab. Regenerate the upload and the images with:

```bash
node scripts/package.mjs
CHROME_ARGS='["--host-resolver-rules=MAP *.example.com 127.0.0.1","--disable-features=HttpsUpgrades"]' HARNESS_TIMEOUT=240000 node test/harness.mjs . scripts/store-assets.mjs
```

Bump `version` in `manifest.json` before every upload after the first.

---

## Package

Upload `dist/cove-<version>.zip`.

## Store listing

**Name:** Cove (from the manifest)

**Summary** (from the manifest's `description`, 132 characters max):

> Vertical tabs for Chrome with spaces, pinned tabs that remember their home, shared Essentials and Peek.

**Category:** Productivity → Tools

**Language:** English

**Description:**

```text
Cove moves your tabs into a vertical sidebar and keeps them organized in spaces, so work, personal and side projects each have their own set of tabs.

• Spaces: separate sets of tabs, each backed by a Chrome tab group. Switch with a click, a keyboard shortcut, or by number.
• Pinned tabs that remember their home: rename a pinned tab and it keeps your name. Navigate away and one click on ↺ takes it back to its pinned page.
• Essentials: your everyday sites in a grid that stays put in every space. They're Chrome's pinned tabs, kept in the same order, so ⌘1–⌘8 / Ctrl+1–8 match the grid.
• Closing a tab keeps you in your space: Cove picks the tab you used most recently in the same space instead of jumping somewhere else.
• Peek: Option-click (Alt-click) a link to open it in a floating window. Links from Essentials open in Peek too, so your inbox stays where it is. Keep a Peek as a tab with ⌘↩.
• Search: one shortcut to find open tabs, pinned tabs, spaces, closed tabs and (if you allow it) history, or to type an address or search the web.
• Folders and tab trees: group pinned tabs into folders, and tabs opened from links nest under the page they came from.
• Archive and undo: closed tabs are kept on your computer, and one shortcut brings back the last close, including every tab a Clear closed.
• Export and import your setup to move it to another computer.

Private by design
Cove has no servers, accounts or analytics, and nothing it handles leaves your computer. Website access, browsing history and clipboard access are optional: Cove asks for each only when you turn on the feature that needs it.

Getting started
Click Cove's toolbar icon to open the sidebar. To put it on the left, open Chrome Settings → Appearance → Side panel. Set a search shortcut at chrome://extensions/shortcuts.

Cove is open source under the MIT license: https://github.com/drewcoble/cove
```

**Images** (all in `store/`):

| Field | File |
|---|---|
| Store icon (128×128) | `icons/icon128.png` |
| Screenshots (1280×800), in this order | `screenshot-1.png` (spaces and Essentials), `screenshot-2.png` (light mode, another space), `screenshot-3.png` (search), `screenshot-4.png` (settings) |
| Small promo tile (440×280) | `promo-small.png` |
| Marquee promo tile (1400×560), optional | `promo-marquee.png` |

**Official URL:** none (needs a verified domain)

**Homepage URL:** https://github.com/drewcoble/cove

**Support URL:** https://github.com/drewcoble/cove/issues

**Mature content:** No

## Privacy

**Single purpose:**

```text
Cove manages your browser tabs from a vertical sidebar: it organizes them into spaces, pinned tabs and Essentials, and helps you find, preview and reopen them.
```

**Permission justifications:**

| Permission | Justification |
|---|---|
| `tabs` | Reads the title, address and icon of open tabs to list them in the sidebar, keep pinned tabs and Essentials attached to their pages, and switch, move, close and reopen tabs. |
| `tabGroups` | Each space is a Chrome tab group. Cove creates, names, colours, collapses and moves groups to match your spaces. |
| `storage` | Saves spaces, pinned tabs, Essentials, folders, settings and the closed-tab archive on this computer. |
| `sidePanel` | Cove's interface is Chrome's side panel. |
| `favicon` | Shows site icons for pinned tabs and Essentials that aren't open right now. |
| `search` | Sends web searches typed into Cove's search to the user's default search engine. |
| `offscreen` | The Copy URL shortcut writes to the clipboard from an offscreen document, because the service worker has no clipboard access. |
| `activeTab` | When the user presses Cove's search shortcut, shows the search panel over the current page without needing access to every site. |
| `scripting` | Injects Cove's own packaged scripts: the search panel over the current page when the user opens search, the Peek toolbar into Peek windows, and the Option-click handler on sites the user has allowed. |
| `contextMenus` | Adds "Open link in Peek" to the right-click menu for links. |
| `webNavigation` | Learns which tab opened a new tab (onCreatedNavigationTarget), to nest it under its source in tab trees and to open links from Essentials in Peek. |
| `history` (optional) | Requested only when the user turns on "Use browsing history in search", to suggest pages visited in the last 90 days. Read only inside Cove's search page and never sent anywhere; Cove keeps only the addresses of results the user picks, on this computer, to rank them first next time. |
| `clipboardWrite` (optional) | Requested only when the user allows Copy URL to use the clipboard, to put the current tab's address on it. |
| Host permission `<all_urls>` (optional) | Requested only when the user turns on "Let Cove work on websites": catches Option-click on links to open them in Peek, opens links from Essentials in Peek, and shows search over the page when opened from the sidebar. Cove doesn't read or change page content beyond that. |

**Remote code:** No, I am not using remote code. (All scripts are in the package.)

**Data usage.** Tick these, since Cove handles them even though they never leave the computer:

- **Web history**: open tab addresses and titles, the closed-tab archive, and browsing history in
  search when allowed.
- **User activity**: Option-click on links, when website access is allowed.

Then tick all three certifications:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://github.com/drewcoble/cove/blob/main/PRIVACY.md

## Distribution

- **Payments:** Free
- **Visibility:** Public, or Unlisted to share by link only while you try it out.
- **Regions:** All regions

## Test instructions (for the reviewer)

```text
No account or sign-in is needed.
1. Click the Cove toolbar icon to open the sidebar.
2. Right-click a tab and choose "Add to Essentials" or "Pin tab" (or drag it onto the grid at the top or the pinned list).
3. Settings (sliders icon, bottom left) has the optional permissions: "Let Cove work on websites" enables Peek (Option/Alt-click a link), "Use browsing history in search" adds history to search, and "Let Copy URL use the clipboard" enables the Copy URL shortcut (Cmd/Ctrl+Shift+C).
4. Search opens from the magnifier at the top of the sidebar; a keyboard shortcut can be set at chrome://extensions/shortcuts.
```
