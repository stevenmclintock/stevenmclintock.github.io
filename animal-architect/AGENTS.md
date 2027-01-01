# Animal Architect

Work from the local Windows checkout and test changes there.

## Application architecture

- `js/app.js` is the application entry point. Load it last with classic deferred scripts for direct file launches. It coordinates the welcome screen, Build Mode startup and service worker registration. Own mode transitions here.
- `js/build/` and `styles/build/` own animal construction, board and chest layout, piece masks and hit testing, dragging, world selection, guidance and completion effects.
- Always launch in Build Mode. Play Mode owns the continuous panorama of Build worlds in `styles/play/`. Show saved animals alongside the shared audio and mode buttons and left and right navigation inset by the standard edge margin. Share the chest chevron styling in `styles/shared/arrows.css`. Keep navigation below the fixed controls and clear of device cutouts. Interactions in `js/play/` should load saved creations through the shared savedAnimals API and resolveSavedAnimal.
- Start navigation after entry and stop it before departure. In `js/play/camera.js`, move immediately on press, continue at a time-based speed while held and stop on release, cancellation, lost capture or focus loss. Centre the next Play visit on the newest saved animal at its first placement. Preserve the camera position on subsequent visits. Set `--play-offset` on `#play-world` to the camera distance in CSS pixels (default `0px`). Positive distances move scenery left. Move animals by the same amount as the foreground, keep controls fixed and wrap only the repeating panorama, never the logical camera position. Keep the grass open in front of the jungle, dinosaur gate, candy castle, stable, farm, pond and bird sanctuary. Keep the skyline intact and match the CSS wrap distance to the panorama aspect ratio. Reduced motion keeps all layers together.
- Reveal the shared Liquid Glass mode toggle after the first committed save or when a resolvable saved animal exists at startup. Keep both icons visible, a semi-transparent jungle monkey outline for Build and a full-colour completed macaw and tiger for Play. Use a single switch. Pressing anywhere on it changes modes. Synchronize the sliding glass indicator and checked state with the active mode and respect reduced motion.
- Centre one evenly spaced bottom row within the Build playfield or the full Play screen, respecting safe areas. Order visible controls as mode toggle, mute, world picker and trash. In Build, keep them above the chest when it sits below the board. Preserve audio state. Reverse the world transition on return, respect reduced motion and guard against overlapping switches, drags and saves. Keep Build Mode mounted but inert during travel and play. Preserve the world, outline, pieces, chest position and contextual controls. Cancel assistance on departure and restart its idle period on return.
- Modes may use shared code. Never call another mode's internals or depend on its DOM, styles or mutable state. Shared code must work independently of either mode.
- Show and enable trash only for a complete, unsaved animal in Build Mode.
- Keep the animal and world catalog, audio, preferences and common DOM helpers in `js/shared/`. Keep the catalog usable by the service worker without a DOM. Use `styles/shared/` for base styles and reusable Liquid Glass buttons. Keep feature-specific code with its mode until there is a concrete reason to share it.
- Keep a single asset tree in `assets/`. CSS in mode and shared folders references it via `../../assets/`.

## Saved animals

- Show the photorealistic fishing net only for a complete animal. Keep its open mesh transparent, with a wooden rim and right-hand handle matching the chest. Leave off the glass backing. Saving transfers the animal from Build Mode into the play world. Block repeat taps and conflicting interactions throughout the save and transfer. Persist the animal successfully before playing the chime or showing success. A failed save must leave the child's creation intact and ready to retry.
- Start the flight as soon as the checkmark appears. Keep the 1.2-second checkmark and jiggle running alongside it. Move all pieces as one intact group, shrinking into the measured center of the Play half of the toggle (`#play-mode`). Respect reduced motion. After both animations finish, reset to the selected world's empty outline and default chest without trash effects. If interrupted after commit, finish safely and unlock the game without saving again. Allow identical animals to be saved after rebuilding.

- Keep persistence in `js/shared/saved-animals.js`. Build Mode captures completed boards with `saveCompletedAnimal()`. Future Play Mode should read records through the shared API without accessing Build Mode. Keep startup and gameplay independent of storage availability.
- The asynchronous `savedAnimals` API opens IndexedDB lazily. Use `init()` to check readiness, `save({world, pieces})` to create a new snapshot, `get(id)` to return a record or `undefined`, `getAll()` to list records and `delete(id)` to remove one. Handle rejected promises at the interaction boundary. Writes resolve after commit. Keep all operations local and offline, including direct file launches where browser storage is available.
- Record schema 1 includes a generated numeric `id`, ISO UTC `createdAt`, `schemaVersion`, original `world`, fitted `outline` and five independent `{slot, animal}` entries in painting order (tail, back, front, body, head). Both leg slots resolve to the leg asset. Preserve stable catalog IDs and logical placement for hybrids. Never store image data, screen coordinates or transient animation state.
- Use `resolveSavedAnimal(record)` for asset paths, layers and base bounds. Skip unresolved records without deleting them. In `js/shared/animal-layout.js`, bounds are center x, center y, width and height as percentages. Apply `styles/shared/animal-layout.css` for world and species adjustments. Use a positioned `.animal-layout` inside a `data-scene` ancestor, with centered absolute `.slot` elements carrying their slot class, `data-animal`, layer and four `--slot-*` bounds. Keep these rules shared across renderers.
- IndexedDB database `animal-architect` version 1 uses the `animals` store with auto-incrementing key path `id`. Increment the database version for store changes and append ordered `oldVersion` checks in `upgradeAnimalDatabase`. Preserve records across skipped versions. Version record and layout changes separately from database upgrades. Retain readers or migrate older records before changing slot semantics or catalog identifiers. Test upgrades and offline round trips in `tests/persistence.js`.

## Child-friendly interaction design

Design every gameplay interaction for preschool-aged children who are still developing fine motor skills, hand-eye coordination, and spatial awareness.

- Prioritise player intent over gesture precision. Use generous touch targets and forgiving drop zones. Never require pixel-perfect positioning or unnecessarily precise gestures. Snap objects into place automatically when the player's intent is reasonably clear.
- Give interactive elements touch targets of at least 48 × 48 CSS pixels where practical. Extend the invisible hit area around small, thin, or irregular artwork so preschool players can grab it easily. If targets overlap, prefer the visible element touched directly, then the nearest candidate.
- Make interactions predictable, consistent, and easy to discover without written instructions. Let players recover naturally from accidental or unsuccessful actions. Avoid punitive feedback, unnecessary friction, and frustrating interaction requirements.
- Give immediate, positive, and satisfying feedback for successful actions. Keep interactions accessible across supported screen sizes and input methods.

## Game implementation

Include only animals with their own head, body, tail, and reusable leg or foot pieces. Every animal must have its own artwork for all four piece types. Use pieces from the same animal for its world outline and matching-piece suggestions.

Review every completed animal in Build and Play at phone and desktop sizes. Make sure each tail extends visibly beyond the body with a natural length and an attached root. Check the outline and mixed animals after adjusting shared placement.

Optimise new and existing images when adding or changing artwork. Compare encoded sizes, retain sharp detail and transparency at display size, and keep the smaller high-quality version. Check large assets especially, avoid repeated lossy encoding and update all references and offline cache entries after format changes.

Regenerate the touch masks with `tests/generate-piece-masks.ps1` after adding or changing animal artwork so direct touches follow each piece's visible shape, including during file launches.

Match the game's realistic art direction for every new animal piece and world background, including fantasy subjects. Give animal pieces believable anatomy, naturalistic lighting, and detailed fur, feathers, scales, or skin. Give worlds realistic depth, lighting, and materials even when the scenery is fantastical.

When adding animals, put each piece in its matching chest and keep the chests in this order: heads, bodies, tails, and reusable legs or feet. In each carousel, place farm animals immediately after jungle animals.

Allow players to combine pieces from any animal in every world. Base automatic suggestions on the most recently placed piece, including in mixed animals. Put the suggested piece first in the carousel and preserve its highlight and jiggle. When the outline is empty, open chests at the start of the current world's collection. Use the same reset behavior for the trash button and returning the final piece to the chest. Both should open the Heads chest at the world's default. Derive suggestions and defaults from the existing animal and world catalog, and test mixed-animal suggestions and both reset paths across worlds.

All game features and designs must also work when `index.html` is opened directly from the filesystem (`file://`) in a supported browser. Use relative paths for bundled assets and keep gameplay and layout independent of a local server, network requests, and service workers. Before shipping a change, open `index.html` from the extracted source folder and verify the affected visuals and interactions, including the welcome screen in Microsoft Edge on Windows when available.

Avoid scrollbars in new features. Use visible tap controls, such as back and forward buttons, to help preschool players browse content.

Keep both carousel previews in sync with the pieces their buttons will bring into view. Update the visible previews after every navigation, including wrapping between the end and the start of each carousel, rapid alternating taps, chest switches, automatic jumps, and orientation or viewport changes. Verify both directions in the one-piece and three-piece layouts. Check the visible artwork under the transparent buttons, since a correct image URL alone does not prove the preview repainted.

Always call the selectable backgrounds “worlds” in player-facing text, including tooltips and accessible labels.

Start every tooltip with a capital letter. Use sentence case and preserve the capitalization of proper names.

Make button consistency a design priority. Give new controls the shared Liquid Glass treatment and match the existing buttons' shape, spacing, and interaction states. Use realistic colour artwork for the human ear, world picker trigger and trash can. Overlay sound waves on the ear when audio is on and a red slash when muted. Show larger world choices with the actual scenery and matching default animal outline. Regenerate previews and mode icons with tests/generate-control-art.cjs when the source artwork or layout changes. Keep the farm barn, dinosaur palm and rainbow candy together on the world picker trigger in every state. Use one shared Liquid Glass tint for all in-game glass buttons and update it when the player changes worlds. Indicate pressed, selected, and disabled states without changing the shared glass tint.

Show the welcome splash screen every time the game opens. Call music playback directly from the player's Let’s build! tap so browsers such as iOS Safari receive a user gesture.

Use the shared CSS `--game-overlay` color for every grey backdrop that covers gameplay, including the welcome splash. Keep it a light, neutral grey with enough opacity that playfield details remain subdued. Adjust the shared value to change the tint or opacity across the game.

## Adaptive assistance

**Guide when necessary. Encourage when appropriate. Get out of the way whenever possible.**

Make suggested chest pieces wiggle gently and playfully. Use small movements and smooth easing at each change of direction. Keep the artwork recognisable and the tap and drag target steady throughout the animation.

Gameplay begins as soon as the welcome screen closes. Integrate future Build Mode features and worlds with the assistance controller in `js/build/assistance.js`. Keep help visual and preserve the game's interaction sounds.

Manage delays in `assistanceTimings`. Measure each delay from the same idle period. Before the first animal is completed, highlight immediately, jiggle after 3 seconds, and consider the paw after 6 seconds. After completion, use 2, 4, and 8 seconds. Store first completion locally. Allow a quiet period after interaction before moving the carousel again.

Use the world catalog and the current animal to suggest pieces for empty slots. After each placement, immediately show the next suggestion first in the carousel and restart the idle timers. Keep navigation hints available at every experience level. Once the jiggle starts, keep it running until input or a state change, respecting reduced-motion preferences. Use the configured paw delay for the first demonstration in an idle period and wait out any remaining cooldown. Repeat after each cooldown while the same suggested piece is still waiting and the player is idle. Cancel visual help immediately on input and suspend it during dragging, browsing, and world selection. Reevaluate after changes to the board or world and stop piece hints on completion.

When the fishing net becomes available, start a fresh idle period using the same normal delays and paw cooldown. Rock the artwork gently from appearance, keeping the touch target still. Respect reduced motion and use the normal highlight without adding a second jiggle. Demonstrate a stationary tap with the paw, never triggering a save. Cancel help on input, reset, loss of availability or leaving Build Mode. Keep help off throughout saving, confirmation and flight. Restart after a failed save or on the fresh board after transfer. Leave completed animals without a visible net clear of assistance.

## Deployment and maintenance

Enable Google Analytics (G-HD39GMR9RV) only on the top-level production URL https://mclintock.dev/animal-architect, including the trailing-slash form of the same route. Never load the tag on Codex or ChatGPT Sites, preview URLs, other paths, or other origins. Keep the production URL check before creating the tag or making an Analytics request.

Use consistent animal outline styling across worlds. When an outline is hard to see against detailed scenery, soften the world artwork or its overlay using the shared background styling.

Account for portrait and landscape layouts on small and large screens in every gameplay and interface change. Keep the code tidy by reusing shared logic and styles and removing duplicates.

Organize code and styles into small, focused files by feature where practical. Keep related logic together and make dependencies clear. This keeps pull request diffs easier to review, helps isolate bugs to the affected feature, and reduces the risk of regressions when changing other parts of the game.

Place game JavaScript files in `js/` and CSS files in `styles/`. Keep the service worker at the app root so it can cover the whole game. Keep the welcome screen’s inline styles with its HTML so its layout is available on direct file launches. When moving or adding files, update the HTML references, stylesheet asset paths, and offline cache list.

Keep automated test scripts, fixtures, and other test-only files in `tests/`, separate from the files loaded by the game.
