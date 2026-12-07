# Genie — Hero Studies

**Live:** https://thelab.akeyo.io

## For AI agents

| You are told to… | Do this |
|---|---|
| run it locally | `npm run dev` → http://127.0.0.1:4173/ (Node only, no install) |
| build / test | `npm run build && npm run test:session`, then `node tests/<name>.mjs` for each suite |
| deploy | push to `main`; `.github/workflows/pages.yml` builds, tests and publishes `dist/` (minus `server/`, `.openai/`) to GitHub Pages |

Rules: `dist/` is the editable source of truth, not generated output (only `dist/server/index.js` is built). Keep `dist/CNAME` = `thelab.akeyo.io`. On GitHub Pages there is no `/api/session`, so sign-in is not available and the site runs anonymously by design.

---

A self-contained, dependency-free hero exploration using the supplied iridescent lamp. **Genie** is the site identity, and the journal copy is demonstration text. The top navigation has a menu and a Sign in entry; the introduction remains accessible from the exploration controls.

## Experience

Twelve individually authored ASCII motion studies progress from quiet type to coherent recursive fields. Six independent canvas planes share deterministic geometry. At zero depth the planes align; increasing depth introduces scale, spatial separation, and a phase history. Separation mode makes the planes inspectable. The artwork is the unchanged supplied 1536 × 1536 image.

Each character canvas extends 25% of the viewport width to the left and right, making its drawing surface 150% wide. The field is a fixed page background using the viewport as its containing block, so it covers the settings and footer even when panels expand. It remains inside the hero's original compositing group, preserving the lamp's lighten blend in both natural and pinned scrolling modes. Its wrapper clips overscan without horizontal page scrolling. Transparent section surfaces keep the characters at their chosen presence throughout, with no added dimming wash. A viewport-sized backing store preserves resolution without allocating six document-height canvases.

Memory lattice now fills an exact whole-cell transport ring: its populated span and wrapping period are identical, removing the moving empty vertical band. Neighbor connections also cross the ring seam. Stable logical bounds encompass the inverse transforms of every depth/separation setting and pointer extreme, so the deeper planes cannot pull an underpopulated edge into view. Added rows and columns preserve cell spacing, while individual lifetimes, motion and symbol clocks remain independent. The bounds stay fixed while depth animates, avoiding reseeding during separation. Specialized contour, ribbon, and framed studies keep their authored compositions while sharing the wider drawing surface.

The hero's small label reads **infinite wishes • one person**, with the separator retaining its previous position on desktop and mobile. The six separated frames render in a dedicated hero-sized canvas, shifted down 6px together with their titles for more clearance below the Explore the lab button. Their original relative geometry, layer order, optical transforms, and hero-attached scrolling remain independent of the page-wide character field. They use these exact captions:

| Step | Caption |
|---|---|
| 01 | `step 01 / get a genie` |
| 02 | `step 02 / make a wish` |
| 03 | `step 03 / profit` |
| 04 | `step 04 / create your reality` |
| 05 | `step 05 / share the abundance` |
| 06 | `step 06 / elevate & accend` |

The spelling **accend** is intentional and follows the requested copy.

### Starting preset and controls

The starting preset is:

| Setting | Default |
|---|---|
| Study | Memory lattice, effect 8 |
| Depth | 87% |
| Density | 100% |
| Motion speed | 1× |
| Character speed | 8.5× |
| Presence | 87% |
| Separate layers | On |
| Background isolation | On |
| Lamp at scroll 0 | Fully visible; automatic fading enabled |
| Scroll effects | On |
| Guides | Hidden |
| Scroll content with markers | On |
| Sequence start, marker 00 | 0px |
| Intelligence reveal span | 20px |
| Following text spans | 10px, except 15px from new's peak to light's peak |
| LAMP fade area | 0–70px |
| Move following areas | Off |
| Animation enabled | On except fade-back areas 09, 10, and 11 |
| One time per page load | On for all 11 text areas; off for the lamp |
| Minimum reappearance time | 1 second |
| Minimum lamp fade-out time | 0.5 seconds, including the first downward scroll |
| Maximum lamp opacity | 93%, including first paint and manual/automatic restoration |

Every ordinary visit opens Memory lattice; an explicit `?effect=` link can select another study. Preference revision 7 migrated endpoint guides into independent start–end areas. Revision 8 applied one-time playback to all text areas and repeatable playback to the lamp. Revision 9 disables areas 09–11 while preserving saved ranges, one-time choices, visual tuning, and compatible Undo/Redo history. The original ranges remain: Intelligence spans 0–20px, light spans 50–65px, other text stages take 10px, and the lamp spans 0–70px. Range edits, enabled flags, and one-time choices are remembered locally; reached progress is held only in memory for the current page load. Reset restores the whole preset, including effect 8, isolation, separation, automatic lamp mode, hidden guides, natural scrolling, default areas and playback choices, and the one-second reappearance setting.

Motion speed is immediately visible in the main inspector and in Focus view, with a 0.25×–10× range and 1×/3×/6×/10× presets. Memory lattice also has an independent Character speed control from 0× (hold) to 10×. Movement and symbol changes have separate clocks; glyph lifetimes retain a third, steady clock so faster motion cannot accelerate their fades. Separate layers controls the character planes, while the independent Fade lamp button controls the lamp's opacity and subtle scale effect. Either can be active on its own or together. Background isolation softens the hero copy and reveals the full character field while keeping the lamp visible. Fade lamp and Restore lamp affect only the artwork; hovering over those controls does not reveal the copy. Restoring the lamp never changes the text mask. Restore view returns the text to normal brightness; Reset returns to the isolated starting preset. Controls also include pause, a 12-second-per-study tour, settings export, and Focus view. Reduced-motion preference starts at a composed still frame.

### Lamp activation

Contact with the lamp body, handle, or detached flame immediately starts the enabled text reveals on primary pointerdown. A slide or native scroll beginning there keeps the reveal running, even when the browser cancels the pointer gesture; release is not required. Wheel and trackpad scrolling over the lamp also starts the sequence once per gesture. Passive listeners leave native scrolling free, and keyboard or assistive clicks remain supported.

The entire touch timeline runs three times faster: the default run lasts about 0.907 seconds, with every stage start, duration, and minimum divided by three. The existing wipes and fades retain their configured order, overlap, and easing. Intelligence reaches 90%, in 70%, a 80%, new 90%, then light, the introduction, and actions reach 100%. The touch itself does not advance the lamp or return-phase clocks. Repeated touches do not reset a running or completed reveal. The active timeline finishes through scrolling, records one-time reveal progress, and hands reversible areas back to scroll control on a subsequent scroll. A touch can temporarily relight an already-returned word without erasing its return history. Touch-driven words use the faster timeline directly, without inheriting the reverse-scroll minimum; the lamp retains its independent fade and restoration timing. It also works with scroll effects off, and reduced motion reveals immediately. Replay, reset, and guide previews clear the touch run.

The lamp is a keyboard-accessible button with Enter/Space support, a focus indicator, and silhouette-limited pointer targets that avoid the surrounding empty image area. The lamp's full setting is clamped to 93%; its existing desktop/mobile faded levels, 0.5-second minimum fade-out, and configured restoration time are preserved. The manual-to-scroll handoff converts opacity using the same 93% ceiling.

### Scroll choreography

Text scroll effects operate with background isolation; automatic lamp fading also works in the restored view. The red reference line begins halfway between the eyebrow and headline and stays fixed in the viewport. It remains a single dashed line. Every animation has a colored dashed **area**, with independently editable start and finish edges. The areas move with the document and may overlap one another. Their coordinates are explicit pixels of page scroll, independent of font size, text wrapping, or layout measurements. Guides are initially hidden; showing them does not enable or disable the effects.

The default areas preserve the preceding choreography:

| Area | Start | Finish | Behavior |
|---|---:|---:|---|
| Intelligence · 00–01 | 0px | 20px | Soft wipe to 90% |
| in · 02 | 20px | 30px | Soft wipe to 70% |
| a · 03 | 30px | 40px | Soft wipe to 80% |
| new · 04 | 40px | 50px | Soft wipe to 90% |
| light · 05 | 50px | 65px | Whole-word fade to 100% |
| Research description · 06 | 65px | 75px | Whole-section fade to 100% |
| Explore lab · 07 | 75px | 85px | Lab and GitHub action-group fade to 100% |
| Intelligence · back · 08 | 85px | 95px | Fade from 90% to 80% |
| in · back · 09 | 95px | 105px | Disabled by default; enabling fades to the dim level |
| a · back · 10 | 105px | 115px | Disabled by default; enabling fades to the dim level |
| new · back · 11 | 115px | 125px | Disabled by default; enabling fades to the dim level |
| LAMP | 0px | 70px | Fade to the Fade lamp button level |

Marker 00 is the start edge of the Intelligence area. There is no additional zero-height sequence-start area. The first four words use a vertical wipe with an exact 18px soft mask band; the underlying text remains crisp. Light, the research description, and the Explore lab action instead fade their whole brightness from the isolation dim level to their peak. Separate/Reunite layers and Fade/Restore lamp sit below all other studio settings, outside the hero's text animation. Their actions remain independent of each other and of the text stages. Each hero section has a single brightness treatment, without a second dimming mask on its parent.

**Light, the research description, and the entire action group remain at 100% throughout forward scrolling after their respective peaks.** These three sections have no fade-back areas. Intelligence's fade-back target is 80%. With areas 09–11 disabled, in, a, and new stay at their respective 70%, 80%, and 90% peaks. Enabling those return areas restores their fade to the isolation dim level (.22 on desktop, .12 on mobile). Independent area edits can change timing, create overlap, or move one section ahead of another.

#### Reappearance timing

**Minimum reappearance time** is adjustable from **Off to 3 seconds**, in 0.1-second steps, and defaults to one second. The minimum applies to complete upward reappearances, including Intelligence's 80%-to-90% reverse phase when its return area is repeatable. Disappearing text uses a short 150ms full-range release so a brief reveal can fade away promptly. Setting the control to Off disables this reappearance minimum; the lamp's separate fade-out minimum remains enabled.

The lamp has its own presentation clock in both directions. A complete scroll-driven fade-out takes at least 500ms, including the first fast downward scroll. It continues settling after scrolling stops, and a reversal starts from the currently displayed opacity. Its return to full brightness follows the reappearance setting, one second by default. The lamp clock does not slow forward text transitions, and no idle time can be spent on a newly received fade target.

Each element follows its latest target from its currently displayed state. Intermediate phases are never queued or replayed through virtual scrolling. A rapid dim-to-bright-to-dim pass therefore cannot produce a delayed full-brightness flash. At the one-second setting, a reveal encountered for 200ms can accumulate at most 20% of a complete visibility change, then relinquishes that partial amount when the target changes. Dim-to-dim jumps remain dim.

Forward text scrolling normally applies the current area targets directly. If a text reverse transition is still settling when direction changes, it retains continuity until it catches up. The text wipes retain their 18px feather, and the eyebrow and automatic lamp participate in the reappearance treatment. Background Pause does not pause the presentation response. Reduced-motion mode, explicit editor previews, guide geometry changes, reset, and undo/redo apply their target states immediately. The page itself and the guides always follow actual scroll position.

#### Enabled areas

Every animation area has an **Animation enabled** switch, separate from its one-time preference. Areas 09, 10, and 11 default to Off; all other areas default to On. A disabled stage contributes zero progress: a disabled reveal stays unrevealed, a disabled fade-back leaves its reveal bright, and a disabled lamp fade leaves the lamp visible. The fixed reference is a guide and has no animation toggle.

Disabled areas are labeled and muted, but remain selectable, draggable, and editable. Their geometry is retained, including in the overall scroll extent, so disabling a stage does not move the surrounding stages. They do not consume new one-time progress while disabled. Previously reached progress remains available if an area is enabled again within the same page load; Replay clears it. Enabled choices persist and participate in Undo, Redo, reset, and setup export.

#### One-time areas

Every reveal, fade-back, and lamp area has its own **One time per page load** switch. All seven text reveals and four fade-backs default to On; the lamp defaults to Off so it can fade and return repeatedly. When enabled, an area remembers the furthest progress reached and does not rewind as scrolling reverses. A partial pass retains partial progress; a completed pass retains completion. The switches remain individually editable: a word's reveal and fade-back are separate areas, so making the reveal one-time does not disable its separately configured fade-back.

The switches persist with guide settings, while reached progress is local to the current page load. Reloading or choosing **Replay one-time animations** starts a new run. Replay returns to the top and clears reached progress without discarding the configured ranges or one-time choices. The whole-preset Reset also clears reached progress and restores its default settings. Editor previews sample the configured positions without using up one-time animations. Ordinary guide edits and layout changes do not restart one-time progress.

#### Layout and lamp

**Scroll content with markers** is on by default: the hero follows normal document flow alongside the page-attached areas. Turning it off selects the held-hero mode, which pins the hero after Intelligence reaches its first peak and releases it after the final area endpoint. The area overlay is a sibling of the hero inside `.hero-scroll-track`, so it keeps moving with the document while the hero is held. The red reference remains a separate body-level fixed element. A minimum page height supplies enough distance to reach all endpoints, including in Focus view; it does not force a scroll. Preview from top enables the sequence and navigates to its start; individual previews navigate to exact start or finish boundaries.

The lamp starts fully visible at scroll zero. Its default area fades from the first scroll pixel and reaches the existing Fade lamp button level at 70px: opacity .36 on desktop or .27 on mobile, with the same .97 scale. Both its start and finish can now move independently of every text area. The lamp holds its target opacity beyond the endpoint. Manual Fade lamp and Restore lamp temporarily override only the artwork; an actual change in page scroll resumes the automatic sequence from its displayed appearance. Explicit previews and opening Edit guides also resume automatic mode. These controls never change the text stages. The lamp's separate CSS transition is disabled during automatic sampling so the presentation controller owns its timing and manual override retains precedence.

The pure schedule calculates target values from independent intervals. A page-load playback layer applies each one-time area's retained progress. The return controller then converts targets into displayed values and feeds CSS custom properties for wipe masks, section brightness, return opacity, eyebrow reveal, and lamp appearance. Native scroll-timeline animations do not compete with these values. Geometry is measured relative to the scroll track rather than the sticky rectangle, preventing anchor drift in held mode. Resize, Focus, and font changes update geometry without rewriting configured intervals.

### Guide editor

**Edit guides** shows the dashed areas and opens a floating editor. Select an area through its label, the checkpoint legend, or the editor selector. Drag its start or finish edge to resize its scroll interval, or drag the area label to move both edges together. The editor provides exact **Start** and **Finish** fields, displays the resulting span, and lets the Up/Down buttons target the whole area or either edge. Up/Down moves 1px; Shift moves 10px. Preview applies the chosen edge immediately, with whole-area selection previewing its finish. The fixed reference instead exposes its single position measured from the top of the viewport.

With **Move following areas** off, an edit changes only the selected edge or area. Every area must retain at least 2px between its own start and finish, within the 0–5000px scroll range. There is no required gap or ordering between different areas. With the switch on, later-starting areas move bodily by the selected edit's clamped delta. Stable code order resolves equal starts. Membership is captured at the beginning of a gesture, so crossing another area does not pull it into an ongoing drag. Changing **Sequential spacing** arranges the text areas end to end again; it preserves each area's one-time choice and leaves the separate lamp interval independent.

Moving the red reference independently compensates all area start and finish offsets in the opposite direction, keeping their page positions physically unchanged. Moving the reference with following areas enabled shifts the reference and all areas together, preserving their relative offsets. The reference remains within the visible viewport.

**Undo**, **Redo**, and **Reset guides to defaults** recover range and one-time edits. Guide reset is available in both Scroll choreography and the floating editor. It restores the original reference offset, the twelve area intervals in the table, and their default one-time switches. The Intelligence interval remains 20px and the light interval 15px. It leaves the selected study, visual tuning, layer separation, isolation, scrolling mode, guide visibility, and minimum-reappearance setting unchanged. Whole-preset Reset is a separate control.

Guide reset is itself undoable. A completed drag or ruler-slider gesture creates one history entry; numeric commits, nudges, and one-time changes also record complete edits. The history retains up to 50 prior snapshots, supports redo until a new edit creates a different branch, and saves locally alongside current guide settings. Restoring compatible history from the line-only version migrates endpoint snapshots to intervals without discarding the original positions. Undo/Redo are disabled when their stacks are empty. A no-op edit or reset preserves available redo. Stored snapshots include interval settings and flags, never live one-time progress.

### Memory lattice motion

Memory lattice moves continuously sideways and crossfades symbols on independent per-instance phases. Motion, character changes, and each glyph’s seeded lifetime are driven by separate clocks. Fade timing, the quiet gap, and the next position vary between appearances. Instances relocate to new lattice cells only at zero opacity; symbols crossfade in place and connecting lines follow both endpoints. Individual glyphs fade at viewport edges before wrapping offscreen. Connections also fade when their endpoints move apart, so no line spans a screen wrap. The lattice has no shared scrolling reset or collective respawn.

## Files

- `dist/index.html`: hero, effect catalog, accessible controls, and help dialog.
- `dist/styles.css`: responsive composition and styling.
- `dist/site-menu.js` and `dist/site-menu.css`: circular account button, header menu, sign-in/sign-up overlay, account photo presentation, and real session lookup.
- `dist/sticky-header.js` and `dist/sticky-header.css`: fixed header that compresses its vertical space without resizing its contents or moving the scroll guides.
- `dist/app.js`: six-plane renderer, scroll choreography and guide-editor integration, reference compensation, animation lifecycle, and controls.
- `dist/scroll-sequence.js`: independent animation intervals, legacy endpoint migration, pure sampling, and individual/cascade edge or area moves.
- `dist/scroll-playback.js`: page-load progress retention for selectively enabled one-time areas.
- `dist/reverse-scroll.js`: configurable reappearance timing, an independent half-second lamp fade-out minimum, quick text disappearance release, and latest-target presentation.
- `dist/preferences.js`: one-time and enabled-default migrations while retaining saved geometry and guide history.
- `dist/guide-editor.js`: draggable area edges/bodies, precise start/finish controls, one-time switches, keyboard adjustments, and drag snapshots.
- `dist/guide-history.js`: bounded guide-setting snapshots, undo/redo, undoable resets, and validated history restoration.
- `dist/effects-foundation.js`: effects 1–6.
- `dist/effects-recursive.js`: effects 7–12.
- `dist/assets/lamp.png`: the original supplied artwork.
- `dist/assets/mono.woff`: locally hosted Noto Mono; license beside it.
- `dist/preview-mobile.html`: a 390px-wide view of the same page.
- `worker/index.js`: server-only session endpoint and the embedded-asset Worker template.
- `scripts/build-worker.mjs`: deterministic packaging of the editable frontend into `dist/server/index.js`.
- `scripts/dev-worker.mjs`: managed-preview adapter serving the current frontend files and an anonymous local session.
- `tests/session-worker.mjs`: identity, cache policy, original asset bytes, and Worker route checks.

## Rendering and integration

The frontend is buildless HTML, CSS, and JavaScript with no dependencies or external rendering resources. `dist/` remains its editable source. A small Cloudflare Worker provides the session endpoint and serves those same files as embedded assets; the tracked hosting manifest retains the existing private Site identity and audience. The original `lamp.png` filename is preserved, although its supplied bytes are WebP; the Worker serves the matching MIME type without changing the image.

The supplied geometric Genie mark replaces the previous sparkle in the header and sign-in overlay. These on-site uses load `assets/genie-mark.svg`, a self-contained SVG that embeds the original artwork and uses a luminance-to-alpha display filter: black becomes transparent, white remains white, and the original geometry is preserved. The separate PNG and ICO favicons are sized from the original image and deliberately retain its opaque black background. The on-site image boxes are enlarged to 1.7 times their original sizes, with `object-fit: contain` keeping the square mark undistorted. The account/person control, menu icon, and lamp are separate assets and are unchanged by this brand update.

The headline and the two-line introduction ("Products, experiments, and rsi / to push you beyond the frontier") keep their original left alignment on desktop. At 650px and below, the headline, introduction, eyebrow, and action row are centered; the eyebrow gets a matching right-hand dash. "Explore the lab" is followed by the original outlined GitHub button with its icon, visible label, subtle fill, and hover treatment, and both share the persistent action-group fade. GitHub currently opens https://github.com until a specific destination is supplied. Headline word boxes include .15em of bottom ink space with an equal negative margin, so animation masks and the gradient on "light" preserve descenders without shifting line spacing or the reference guide.

Build the deployable Worker with `node scripts/build-worker.mjs`, then validate it with `node tests/session-worker.mjs`. The build emits `dist/server/index.js` and its deployment manifest while leaving editable frontend files intact. Run the official managed preview with `sites-preview start /workspace/sites/lumen-hero-lab`; its `scripts.dev` adapter reads current frontend files directly, so ordinary UI edits only need a browser refresh. The local session is anonymous, and local requests cannot impersonate a hosted user.

The header stays at the top while scrolling. During the first 72px it becomes shorter: 95 to 68px on desktop, 82 to 64px on tablet, and 76 to 64px on mobile. The logo, text, circular account button, and icon-only Menu retain their sizes. A permanent spacer preserves the hero's document position, so header compression never changes animation ranges or guide positions. Focus view hides both the header and spacer; reduced-motion users get a fixed header without compression.

A circular account button sits immediately left of Menu and opens the existing account/sign-in overlay. The same account photo appears in the header and account view when the verified session supplies `user.avatarUrl`. The client uses this provider-independent field, accepts HTTPS or same-origin image URLs, omits the referrer, and keeps a person icon when an image is absent or fails. Clearing or changing accounts invalidates any pending image load before a previous account's photo can appear. Returning to the tab refreshes the real session.

Hosted identity comes from the Sites authentication headers, read only by the Worker. `GET /api/session` returns a display name, email, and nullable avatar URL when authenticated, uses `private, no-store`, and never exposes authentication credentials or the site-scoped user ID. The current Sites identity contract does not provide a photo claim, and the available account metadata contains no photo, so `avatarUrl` is currently `null`. No invented header, guessed provider URL, or local preference supplies a user's identity or photo. Google, WhatsApp, and Claude remain unconnected providers; adding photo presentation does not connect their authentication. The account view offers the supported sign-out action. The footer invitation reads **make a wish**.

The overlay provides sign-in and sign-up presentations. **Continue with ChatGPT** and **Sign out** use normal top-level anchors to the platform-owned authentication routes. The Google, WhatsApp, and Claude rows are visible as requested, explicitly labeled **Not connected**, and explain their unavailable state when selected. They do not start a fabricated provider flow. Connecting those methods requires supported provider configuration beyond the site's existing native ChatGPT identity. The site's owner-private audience is preserved, so the platform access gate still applies before a hosted visitor reaches the hero.

To adapt the hero into an existing site, keep the `.hero` markup, relevant CSS, local image/font, and renderer/effect modules; adapt the Genie identity and copy to the site. Retaining the scroll choreography also requires the `.hero-scroll-track` wrapper with its sibling marker overlay, the body-level reference guide, and the shared scroll model. An existing host must supply its own genuine session endpoint if it retains the account interface. The study inspector is intentionally an exploration UI and may be omitted from the finished journal once a treatment is selected.

Each effect exports metadata and `render(ctx, environment)`. Its environment supplies visible CSS-pixel dimensions, extended horizontal and vertical `bounds`, time, depth, layer index, density, eased normalized pointer coordinates, and text/line helpers. Geometry and content are deterministic; phase offsets that depend on the layer are multiplied by depth. The host offsets the drawing origin before applying the optical transforms, and clears the entire expanded surface each frame. Drawing is device-pixel-ratio aware, with a six-million-pixel budget per plane (proportional to the 50% wider surface, preserving the former pixel density). Decorative canvas rendering pauses when the document is hidden, and keeps running when the hero scrolls away; active canvas motion is capped near 40 frames per second. The scroll presenter uses its own timing, independent of the canvas clocks, Pause control, and drawing throttle. It reconciles to current targets rather than replaying missed motion. The animation engine requires no WebGL or animation library. Its timing, settings, and page-load playback state remain local to the browser.

## Keyboard

Left/right switches effects. Home/end on the effect tabs select the first/last study. Space pauses or resumes when focus is not on an interactive control. On a guide handle, Up/Down adjusts its position by 1px, or 10px with Shift; Enter or Space selects it. The editor's Up/Down buttons support the same Shift modifier, and Enter commits a numeric start, finish, or reference-position field. Escape closes the guide editor when open; otherwise it closes the native help dialog or leaves Focus view. All controls are native inputs or named buttons, with visible keyboard focus.

While the guide editor is open, Ctrl/Cmd+Z undoes a guide change. Shift+Ctrl/Cmd+Z or Ctrl+Y redoes it. These shortcuts leave native undo behavior intact in inputs, textareas, and editable text. An active drag is committed as one gesture before a guide-history shortcut runs.

## Regression checks

Run `node tests/scroll-sequence.mjs` for default and overlapping intervals, seven reveals and four returns, Intelligence's 90% peak and 80% return, persistent later sections, independent lamp bounds, legacy endpoint migration, individual/cascade edge or area moves, bounds, stable gesture snapshots, reverse sampling, and invalid inputs. The pure model tests complement browser checks of CSS presentation values, the 18px wipe masks, one-second upward returns and brief pulses, natural scrolling and optional holding, guide dragging and keyboard/numeric edits, reference compensation, grouped action controls, and manual lamp override/resume behavior.

Run `node tests/guide-history.mjs` for snapshot isolation, overlapping ranges, one-time-only changes, multi-setting undo/redo, undoable resets, no-op preservation of redo, branching, the history limit, matching persisted state, legacy line-history migration, and malformed-history rejection. Browser checks cover complete drag/slider gestures, both reset locations, keyboard shortcuts, and restoration after reload.

Run `node tests/lamp-activation.mjs` for immediate contact, pointer-cancel continuity, passive scrolling, wheel gesture grouping, keyboard activation, primary-button filtering, and listener cleanup. Run `node tests/lamp-reveal.mjs` for exact three-times-faster timing and easing, overlap, disabled stages, repeat safety, reduced motion, and cancellation. Run `node tests/scroll-playback.mjs` for touch-to-scroll handoff and independent one-time retention, default text-versus-lamp behavior, partial progress, reverse scrolling, preview isolation, reset, and fresh-page playback. Run `node tests/reverse-scroll.mjs` for configurable reappearance duration, first-scroll lamp fade timing, independent forward text, direct touch words without changing the lamp's clock, proportional brief pulses, hidden jumps, quick text disappearance release, stationary settling, lamp seeds, and immediate bypass. Run `node tests/preferences.mjs` for the saved-settings and history migration.

Run `node tests/memory-lattice-continuity.mjs` to sample several minutes of animation, including 10× motion with steady lifecycle timing. It checks independent motion and character clocks, held symbols through respawns, smooth symbol crossfades, visible horizontal travel, invisible relocation, gradual opacity changes, distributed births, persistent field coverage, the former wrap boundaries, and coincident/deferred layer histories.

Run `node tests/lattice-overscan.mjs` for active offscreen glyphs, seam-free ring coverage across a 1,000-second transport sweep, vertical row coverage, continuous entry, invisible recycling, unchanged velocity/size, and consistent histories. Run `node tests/field-geometry.mjs` for complete six-plane coverage through intermediate depth/separation settings and pointer extremes on mobile and desktop. Run `node tests/hero-frame-geometry.mjs` to compare frame corners, labels, opacity, and stacking order with the original hero-local geometry.

## Motion direction for the next revision

The user requested a final speed-control pass on the current Memory lattice. If their next feedback about the lattice says the motion is still not right, return to the original Memory lattice implementation in commit `041c25ab3c382015191da13433591b340483ac4f`, file `dist/effects-recursive.js`, and rebuild from that motion instead of further adjusting the current replacement. Preserve the original moving lattice character and useful speed while correcting the shared cell-wrap snap: instances must fade independently and reappear at independent positions/times, without a collective cut. Retain independent motion and character speed controls, steady fade timing, separate lamp/layer controls, lamp-visible isolation, and the reference guide with its scroll-driven text reveal. Restoring the lamp must leave the text's isolation and reveal unchanged. This fallback changes the lattice motion implementation only: preserve the current starting preset and preference migration, marker 00 and its independent first span, seven reveals with four returns and persistent light/research/actions, 18px wipe bands and whole-section fades, the draggable guide editor and reference compensation, independent lamp completion with a 93%-opacity automatic start, manual lamp override/resume behavior, natural scrolling with optional holding, and hidden guides by default.
