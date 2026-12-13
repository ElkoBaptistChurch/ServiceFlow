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
presets and be selectable in the same way.

**Done when:** the operator can make, edit, preview and activate a style whose look comes entirely from their own CSS, for both Bible and song content.
**Where to look:** `src/main/db/outputStylesRepository.ts`, `src/output/render.js`, `src/output/output.css`, `src/renderer/components/SettingsScreen.tsx`
**Notes:** Open questions: do custom styles start from scratch or as an editable copy of a preset? Which stable class names/markup must the output promise so user CSS doesn't break? How do the custom styles interact with the existing padding override (`OutputPaddingEditor`)? Should CSS be sanitised or sandboxed (e.g. against remote `@import`/`url()`)?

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
