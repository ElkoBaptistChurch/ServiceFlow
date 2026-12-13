# ServiceFlow — To-Do

Feature requests and small jobs waiting to be built. Each entry is short on purpose:
it says **what** is wanted and **why**, not how. The agent that picks one up writes the plan.

Add entries with the `feature-request` skill (`/feature-request <idea>`), or by hand
using the template at the bottom.

## Picking up an entry (for planning/execution agents)

1. Change its **Status** to `in progress` and add the date.
2. Read the request, then the code under **Where to look**. That list is a starting point, not everything you need.
   Check `decisions.md` and `docs/superpowers/` for constraints.
3. If the request is unclear in a way the code can't settle, ask the user before you plan.
4. Write a plan in `docs/superpowers/plans/YYYY-MM-DD-<slug>.md`, then implement it with tests.
5. When it's finished, set **Status** to `done (YYYY-MM-DD)`, add a **Plan:** link, and move
   the entry to **Done**. Keep done entries brief.

---

## Open

### FR-001: Let the operator write fully custom CSS for Bible and song output styles

**Status:** open · **Added:** 2026-12-13 · **Size:** large

Right now the operator picks from built-in output style presets. They want full control
instead: write their own CSS for Bible styles and for song styles, so that every part of
the look (fonts, colours, layout, caption box, reference/label text, backgrounds) is
theirs to decide. "We let the user do everything." Custom styles should sit next to the
presets and be selectable in the same way. When creating one, the operator chooses to
either duplicate an existing preset and edit its CSS, or start from a blank slate, and saves
it under a name. The caption padding override still applies on top of custom CSS, just as it
does for presets. Custom styles show a small "×" for deleting; presets don't have one and
can't be deleted. Deleting asks for confirmation with the app's own in-app dialog, and
deleting the active style falls back to a preset.

**Done when:** the operator can make, edit, preview, save under a name and activate a style whose look comes entirely from their own CSS, for both Bible and song content; a saved custom style appears in the style bar and is selected like a preset; it can be deleted via its × after confirming, while presets cannot be deleted.
**Where to look:** `src/main/db/outputStylesRepository.ts`, `src/output/render.js`, `src/output/output.css`, `src/renderer/components/SettingsScreen.tsx`, `src/renderer/components/StyleCard.tsx`, `src/renderer/components/ConfirmDialog.tsx`
**Notes:** Merged with former FR-014 (save and delete). Open questions: which stable class names/markup must the output promise so user CSS doesn't break? Should CSS be sanitised or sandboxed (e.g. against remote `@import`/`url()`)? Which preset should a deleted active style fall back to: the default, or the one it was duplicated from?

### FR-002: Give ServiceFlow its own icon

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

ServiceFlow still shows Electron's default icon. The operator wants a proper icon of its own
on the installer, the desktop shortcut, the taskbar and the window title bar, and wants the
same mark used inside the app too. No church artwork exists yet, so the agent should design a
simple, original mark for ServiceFlow that stays readable at small sizes.

**Done when:** a Windows build shows the new icon on the installer, shortcut, taskbar and window, and the mark also appears in the app's own UI.
**Where to look:** `build/README.md`, `electron-builder.yml`, `src/main/index.ts`, `src/renderer/App.tsx`
**Notes:** The operator answered "both" to "app icon or icons in the UI". Read here as "app icon, plus the same mark shown in the UI", but it could also mean replacing the in-app button/toolbar glyphs. Confirm when planning. `build/README.md` says no icon is committed yet.

### FR-003: Remember the window's size, position and screen, with an always-on-top option

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

ServiceFlow always opens at a fixed 1440×900. The operator wants it to reopen exactly where
they left it: same size, same position, same monitor, and maximized if it was maximized.
Church PCs often run two or more screens, and the setup changes (a projector or second monitor
is unplugged, a resolution changes). If the saved screen is gone or the saved position would
be off-screen, the window must come back fully visible on a screen that exists, never lost
off the edge. The operator also wants an "Always on top" toggle, remembered between sessions,
so ServiceFlow stays visible over OBS on a single-monitor setup.

**Done when:** closing and reopening restores size, position, monitor and maximized state; unplugging the saved monitor still opens the window fully visible; always-on-top can be toggled and persists.
**Where to look:** `src/main/index.ts`, `src/main/db/settingsRepository.ts`, `src/renderer/components/SettingsScreen.tsx`
**Notes:** Where should the always-on-top toggle live: header, Settings, or both? Decide when planning.

### FR-004: Let the operator zoom the whole interface

**Status:** open · **Added:** 2026-12-13 · **Size:** small

The operator wants to make the ServiceFlow window's text and controls bigger or smaller, for
sitting further from the screen or using a small laptop. Ctrl+plus and Ctrl+minus zoom in and
out, Ctrl+0 resets, and the zoom level is remembered between sessions. This only scales the
operator's window, never the OBS output.

**Done when:** Ctrl+plus, Ctrl+minus and Ctrl+0 change the interface scale, and the level survives a restart.
**Where to look:** `src/main/index.ts`, `src/renderer/App.tsx`
**Notes:** The default Electron menu (which normally provides zoom roles) was removed, so the shortcuts need wiring explicitly. Should the current zoom be visible or adjustable in Settings too?

### FR-005: Custom slides with the operator's own text

**Status:** open · **Added:** 2026-12-13 · **Size:** large

Besides Bibles and songs, the operator wants to write slides with entirely their own text
(announcements, welcome messages, prayer lists, liturgy) and save them for reuse. A saved item
is a named set of slides, like a song: one title, several slides, and the operator arrows
through them the same way. These sets live in the Library next to songs and Bibles, can be
found in search and staged like anything else. Custom slides get their own style category in
Settings, separate from the Bible and song styles.

**Done when:** the operator can create, edit and delete a named set of custom slides, stage it, step through it live, and pick a style for custom slides in Settings.
**Where to look:** `src/main/db/schema.ts`, `src/main/db/songRepository.ts`, `src/renderer/components/LibraryScreen.tsx`, `src/output/render.js`
**Notes:** `staged_items.type` and `output_styles.content_type` are both limited to `'bible','song'` by CHECK constraints, so this needs a migration. Related: FR-001 (custom CSS styles should cover this third content type too).

### FR-006: Tell the operator when a newer version is available

**Status:** open · **Added:** 2026-12-13 · **Size:** small

The church PC can sit on an old ServiceFlow for months without anyone noticing. On launch,
the app should check the GitHub Releases page and, if a newer version exists, show a small,
dismissible note ("Version X is available — download") that opens the release page. It must
never interrupt a live service: no modal, no automatic install. If the PC is offline or the
check fails, nothing is shown.

**Done when:** a build older than the latest release shows the note on launch, and an offline launch shows nothing and raises no error.
**Where to look:** `src/main/index.ts`, `src/renderer/App.tsx`, `.github/workflows/build.yml`
**Notes:** Releases are created by `build.yml` on `v*` tags and the repo is public, so an unauthenticated API check works. Should "skip this version" be remembered? Decide when planning.

### FR-007: Search Bibles and songs from one box

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

Today the operator has to pick Bible or Song mode before searching. They want one search box
that looks in both at once and shows the results in separate, clearly labelled groups, so
typing "amazing grace" or "John 3" just works without switching first. Keyboard navigation
through the results (arrows, Enter) should carry across the groups.

**Done when:** a single query returns matching Bible and song results together, grouped, and either kind can be staged from the same list.
**Where to look:** `src/renderer/components/SearchPanel.tsx`, `src/renderer/searchQuery.ts`
**Notes:** Do the browse/content sub-modes survive, merge, or go away? Is there still a way to limit a search to one kind? Decide when planning.

### FR-008: Preview a search result before staging it

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

The operator wants to see what a search result contains before adding it to the service, so
they pick the right song among similar titles or the right passage. Hovering a result, or
pressing → on the keyboard-selected one, shows a short preview: the first lines of a song,
the text of a Bible verse, or the opening verses of a chapter. The preview must not stage or
put anything live.

**Done when:** songs, verses and chapters in search results can each be previewed by hover and by keyboard without being staged.
**Where to look:** `src/renderer/components/SearchPanel.tsx`, `src/main/ipc/handlers.ts`
**Notes:** Related: FR-007 (the unified result list should support the preview too).

### FR-009: Show a test pattern on the output for lining up OBS

**Status:** open · **Added:** 2026-12-13 · **Size:** small

When setting up or adjusting the OBS Browser Source, the operator wants to see where text will
land without putting real content live. A "Show test pattern" control in the style settings'
**Advanced** section (alongside custom padding and, once built, custom CSS) puts a safe-area
grid with sample text on the output, using the selected style, so the source can be sized and
positioned. It's clearly marked as on, and turning it off returns the output to whatever was
live (or blank) before.

**Done when:** the operator can turn the test pattern on and off from Advanced, the output shows it in the chosen style, and turning it off restores the previous output.
**Where to look:** `src/renderer/components/OutputPaddingEditor.tsx`, `src/renderer/components/SettingsScreen.tsx`, `src/output/render.js`, `src/main/server/server.ts`
**Notes:** Related: FR-001 (custom CSS lives in the same Advanced area; the pattern is a natural way to check a custom style). Should it turn itself off when leaving Settings so it can't be left on during a service?

### FR-010: Find songs and Bible books despite typos

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

Typing fast under pressure, the operator misspells things: "Phillipians", "Amazng Grace",
"Psalms 23" vs "Psalm 23". When an exact search finds nothing (or little), search should still
offer the closest matching book names and song titles, and ideally song lyrics. Exact matches
must keep ranking first so normal searches don't get noisier.

**Done when:** common misspellings of book names and song titles still return the intended result, and exact searches return the same top results as today.
**Where to look:** `src/shared/bibleBooks.ts`, `src/main/db/bibleRepository.ts`, `src/main/db/songRepository.ts`, `src/main/db/fts.ts`
**Notes:** Is typo tolerance needed for lyric and verse-text search (FTS), or only titles and book names? Decide when planning. Related: FR-007.

### FR-011: Resizable operator panels that remember their sizes

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

The operator wants to drag the dividers between the search area, the staged list and the
content pane to give more room to whatever matters on their screen. The sizes are remembered
between sessions, separately for each monitor the window is used on, since a laptop screen and
a large monitor want different splits. A double-click on a divider (or a reset option) puts it
back to the default.

**Done when:** panels can be resized by dragging, sizes survive a restart, and moving the window to a different monitor uses that monitor's saved sizes.
**Where to look:** `src/renderer/App.tsx`, `src/main/db/settingsRepository.ts`
**Notes:** Related: FR-003 (per-monitor window memory), FR-004 (zoom). The existing narrow/docked layout must keep working. Should sizes be per monitor, or per monitor and zoom level?

### FR-012: Text formatting in custom slides

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

Custom slides (FR-005) need more than plain text: an announcement wants a heading with smaller
details underneath. The operator wants simple formatting while writing a slide: bold, italic,
a few text sizes, and alignment (left/centre/right). Formatting shows on the output on top of
the custom-slide style, and the text still auto-fits the screen.

**Done when:** the operator can apply bold, italic, size and alignment to parts of a custom slide and see them on the output.
**Where to look:** `src/output/render.js`, `src/output/fit.js`
**Notes:** Depends on FR-005. Formatting must not let a slide break the output (e.g. arbitrary HTML); how it's stored is a planning question. Related: FR-001.

### FR-013: Live preview while editing custom slides and custom CSS

**Status:** open · **Added:** 2026-12-13 · **Size:** medium

While writing a custom slide (FR-005/FR-012) or a custom CSS style (FR-001), the operator wants
to see the result as they type: a to-scale preview, next to the editor, drawn exactly as the
output would draw it in the chosen style. Nothing reaches the real OBS output until they save
(and, for slides, put it live).

**Done when:** both editors show a preview that updates as the operator types and matches what the output shows after saving.
**Where to look:** `src/renderer/components/StylePreview.tsx`, `src/renderer/components/StylePreviewModal.tsx`, `src/output/render.js`
**Notes:** Depends on FR-001 and FR-005. Related: FR-009 (test pattern for checking a style on the real output).

## In progress

_None._

## Done

_None._

---

<!--
Entry template: copy it into "Open". IDs go up by one and are never reused.

### FR-000: Short imperative title

**Status:** open · **Added:** YYYY-MM-DD · **Size:** small | medium | large

What the user wants and why, in 2–5 plain sentences, from the operator's point of view.

**Done when:** one or two observable outcomes (optional).
**Where to look:** `src/...`, `src/...` (optional: likely starting points)
**Notes:** constraints, open questions, related FRs (optional)
-->
