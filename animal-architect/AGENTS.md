# Animal Architect

Before making any changes, fetch the latest `main` from https://github.com/stevenmclintock/stevenmclintock.github.io and use its `animal-architect/` directory as the source of truth. Apply and test changes against that revision before updating any deployed copy or source archive.

When adding animals to the treasure chest, keep one scrollable tray ordered by body part across the entire catalog. Show all heads first, then all bodies, then all tails, then all reusable legs or feet. Start each part group on a new row, even when the preceding group does not fill its last row. Keep the groups in this order and insert each new animal's pieces into their matching groups. Place farm animals immediately after jungle animals in each part group.

Always call the selectable backgrounds “worlds” in player-facing text, including tooltips, accessible labels, and tutorial steps.

Start every tooltip with a capital letter. Use sentence case and preserve the capitalization of proper names.

Make button consistency a design priority. Give new controls the shared Liquid Glass treatment and match the existing buttons' shape, spacing, and interaction states. Use the same dark monochrome color and stroke weight for control symbols. Keep the habitat picker trigger recognizable as a globe in every state. Use one shared Liquid Glass tint for all in-game glass buttons and update it when the player changes worlds. Indicate pressed, selected, and disabled states without changing the shared glass tint.

Show the welcome splash screen every time the game opens. Call music playback directly from the player's Let’s build! tap so browsers such as iOS Safari receive a user gesture.

Use the shared CSS `--game-overlay` color for every grey backdrop that covers gameplay, including the welcome splash and tutorial spotlight. Keep it a light, neutral grey with enough opacity that playfield details remain subdued. Adjust the shared value to change the tint or opacity across the game.

Add a tutorial step for every new button in the main control row alongside the mute, globe, egg, and trash controls.

Require new players to finish the full tutorial before enabling gameplay. Resume an unfinished tutorial at its current step and do not repeat it after completion. Honor existing tutorial completion and keep stored keys stable. During development and review, use `?tutorial=preview` to replay the current tutorial after Let’s build! without changing normal-play tutorial progress.

Enable Google Analytics (G-HD39GMR9RV) only on the top-level production URL https://mclintock.dev/animal-architect, including the trailing-slash form of the same route. Never load the tag on Codex or ChatGPT Sites, preview URLs, other paths, or other origins. Keep the production URL check before creating the tag or making an Analytics request.

Use consistent animal outline styling across worlds. When an outline is hard to see against detailed scenery, soften the world artwork or its overlay using the shared background styling.

Account for portrait and landscape layouts on small and large screens in every gameplay and interface change. Keep the code tidy by reusing shared logic and styles and removing duplicates.
