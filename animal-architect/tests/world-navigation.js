"use strict";

// Add this as a deferred script after js/app.js on a fresh copy of index.html.
// Open it directly. The result appears in body[data-world-navigation-test].
window.addEventListener("load", async () => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };

  function expectChest(scene, part, expected, highlighted) {
    const first = tray.firstElementChild;
    assert(first.dataset.part === part && first.dataset.animal === expected,
      scene + " should start the " + part + " chest on " + expected);
    assert(first.classList.contains("assistance-highlight") === highlighted, "Set the first piece's highlight");
    assert(tray.children.length === visiblePieceCount(), "Fill the visible carousel");
    const index = animalNames.indexOf(expected);
    assert(previousPeek.firstElementChild.getAttribute("src") ===
      animalAsset(animalNames[wrapPieceIndex(index - 1, animalNames.length)], part), "Previous preview");
    assert(nextPeek.firstElementChild.getAttribute("src") ===
      animalAsset(animalNames[wrapPieceIndex(index + visiblePieceCount(), animalNames.length)], part),
      "Next preview");
  }

  try {
    assert(welcome.open && welcome.getBoundingClientRect().width > 0, "Show the welcome splash");
    firstAnimalComplete = false;
    document.querySelector("#start").click();
    firstAnimalComplete = false;
    assert(!welcome.open && !previousPiece.disabled && !nextPiece.disabled, "Open unrestricted gameplay");

    for (const scene of scenes) {
      resetAnimal("");
      selectWorld(scene);
      const defaultAnimal = firstWorldAnimal(scene);
      const [, matching] = worldAnimals(scene);
      const [foreignHead, foreignBody] = animalNames.filter(animal => !worldAnimals(scene).includes(animal));
      expectChest(scene, "head", defaultAnimal, true);
      chests.get("tail").shortcut.click();
      expectChest(scene, "tail", defaultAnimal, false);

      place("head", foreignHead);
      expectChest(scene, "body", foreignHead, true);
      place("body", foreignBody);
      expectChest(scene, "tail", foreignBody, true);
      place("tail", matching);
      expectChest(scene, "leg", matching, true);
      place("front", foreignBody);
      expectChest(scene, "leg", foreignBody, true);
      reset.click();
      assert(reset.hidden && reset.disabled && parts.size === 4, "Protect an incomplete animal");
      place("back", matching);
      firstAnimalComplete = false; // Keep testing onboarding highlights after reset.
      assert(!reset.hidden && !reset.disabled, "Offer trash on completion");
      reset.click();
      assert(parts.size === 0, "Clear all pieces with the trash button");
      expectChest(scene, "head", defaultAnimal, true);

      place("tail", foreignBody);
      expectChest(scene, "head", foreignBody, true);
      const {x, y, width, height} = chest.getBoundingClientRect();
      activeDrag = {pointerId: 1, part: "tail", animal: foreignBody, button: slots.get("tail").button,
        moved: true, origin: "tail"};
      endDrag({type: "pointerup", pointerId: 1, clientX: x + width / 2, clientY: y + height / 2});
      assert(parts.size === 0, "Return the last piece to the chest");
      expectChest(scene, "head", defaultAnimal, true);

      place("head", matching);
      place("body", matching);
      place("tail", foreignBody);
      expectChest(scene, "leg", foreignBody, true);
    }

    await Promise.all([previousPeek, nextPeek].map(peek => peek.firstElementChild.decode()));

    async function expectWrapPreviews(part) {
      showTrayPart(part);
      for (const direction of [-1, 1, -1, 1]) {
        const arrow = direction < 0 ? previousPiece : nextPiece;
        const peek = direction < 0 ? previousPeek : nextPeek;
        const preview = peek.firstElementChild;
        const src = preview.getAttribute("src");
        arrow.click();
        const entering = direction < 0 ? tray.firstElementChild : tray.lastElementChild;
        assert(entering.firstElementChild.getAttribute("src") === src, "Preview the piece that enters after wrapping");
      }
      await Promise.all([previousPeek, nextPeek].map(async peek => {
        const image = peek.firstElementChild;
        await image.decode();
        assert(image.getBoundingClientRect().width > 0, "Render visible art under the arrow");
      }));
    }
    for (const part of trayKinds) await expectWrapPreviews(part);

    const expectedCollections = {
      jungle: ["monkey", "elephant", "tiger", "lion"],
      farm: ["cow", "sheep", "pig", "chicken"],
      ocean: ["dolphin", "shark", "sea-turtle", "orca"],
      arctic: ["polar-bear", "arctic-wolf", "arctic-reindeer", "arctic-fox"],
      insects: ["bumblebee", "ladybug", "grasshopper", "praying-mantis"],
      clouds: ["macaw", "toucan", "american-robin", "bald-eagle"],
      dinosaur: ["tyrannosaurus", "triceratops", "brachiosaurus", "velociraptor"],
      rainbow: ["unicorn", "fantasy-pony", "cute-cat", "pink-poodle"],
      stable: ["shire-horse", "arabian-horse", "american-quarter-horse", "appaloosa"],
    };
    const expectedAnimals = Object.values(expectedCollections).flat();
    assert(scenes.length === Object.keys(expectedCollections).length, "Check every world");
    for (const part of trayKinds) {
      const {tiles} = chests.get(part);
      assert(tiles.map(tile => tile.dataset.animal).join() === expectedAnimals.join(),
        "Keep exactly one " + part + " per animal in catalog order");
    }
    async function buildFromChests(scene, creature) {
      stopCelebration();
      resetAnimal("");
      selectWorld(scene);
      assert(tray.firstElementChild.dataset.animal === firstWorldAnimal(scene), "Reset to world heads");
      for (const part of ["head", "body", "tail", "leg", "leg"]) {
        const animal = creature[part];
        chests.get(part).shortcut.click();
        const steps = wrapPieceIndex(animalNames.indexOf(animal) - pieceIndex, animalNames.length);
        for (let step = 0; step < steps; step++) nextPiece.click();
        const tile = tray.firstElementChild;
        assert(tile.dataset.animal === animal, "Find " + animal + " " + part + " in its chest");
        if (tile !== highlightedTile) tile.click();
        assert([...slots.values()].some(slot => slot.part === part && slot.button.classList.contains("target")),
          "Highlight a destination for " + part);
        tile.click();
        if ((worlds[scene].fittedOutline === animal || worlds[scene].matchCollectionOutline) &&
            Object.values(creature).every(piece => piece === animal)) {
          for (const [key, {outlineSlot, outlineImage, part: slotPart}] of slots) {
            if (parts.has(key)) continue;
            assert(outlineSlot.dataset.animal === animal &&
              outlineImage.getAttribute("src") === animalAsset(animal, slotPart), "Draw the matching outline for " + animal);
          }
        }
      }
      assert(animalIsComplete(), "Complete " + JSON.stringify(creature));
      await Promise.all([...slots].map(async ([key, {image, part}]) => {
        assert(parts.get(key) === creature[part], "Keep the selected " + key);
        await image.decode();
      }));
    }

    for (const [scene, animals] of Object.entries(expectedCollections)) {
      assert(worldAnimals(scene).join() === animals.join(), "Use the four animals in " + scene);
      for (const animal of animals) {
        await buildFromChests(scene, {head: animal, body: animal, tail: animal, leg: animal});
      }
    }
    selectWorld("jungle");
    sceneButton.click();
    const stableOption = sceneOptions.querySelector('[data-scene="stable"]');
    assert(!sceneOptions.inert && stableOption.title === "Stable world", "Offer Stable World in the picker");
    const choices = sceneOptions.querySelectorAll("button:not([hidden])");
    assert(choices.length === scenes.length - 1 && !sceneOptions.querySelector('[data-scene="jungle"]').offsetWidth,
      "Hide the current world and offer all others");
    for (const option of choices) {
      const preview = option.firstElementChild;
      await preview.decode();
      assert(preview.getAttribute("src") === sceneIcon(option.dataset.scene) &&
        preview.naturalWidth >= 192, "Load each world's illustrated preview");
      assert(option.offsetWidth > sceneButton.offsetWidth, "Give previews larger touch targets");
    }
    stableOption.click();
    assert(sceneOptions.inert && stableOption.hidden && !sceneOptions.querySelector('[data-scene="jungle"]').hidden && stage.dataset.scene === "stable", "Enter Stable World");
    const stableBackground = new Image();
    stableBackground.src = sceneImage("stable");
    await stableBackground.decode();
    sceneButton.click();
    sceneOptions.querySelector('[data-scene="jungle"]').click();
    assert(sceneOptions.inert && stage.dataset.scene === "jungle", "Leave Stable World");

    await buildFromChests("stable", {head: "arabian-horse", body: "tiger", tail: "appaloosa", leg: "cow"});
    await buildFromChests("ocean", {head: "dolphin", body: "shire-horse", tail: "orca", leg: "american-quarter-horse"});
    const welcomeCreature = {head: "tiger", body: "bumblebee", tail: "chicken", leg: "unicorn"};
    const welcomeWorlds = scenes.filter(scene => worldAnimals(scene).some(animal =>
      Object.values(welcomeCreature).includes(animal)));
    assert(welcomeWorlds.length === 4, "Mix four worlds in the splash creature");
    const welcomeArt = document.querySelector(".welcome-creature");
    assert(welcomeArt?.getAttribute("src") === "assets/welcome-jungle-bumble.webp", "Show Jungle Bumble");
    await welcomeArt.decode();
    await buildFromChests("rainbow", welcomeCreature);
    stopCelebration();
    resetAnimal("");
    place("head", "flamingo");
    assert(parts.size === 0, "Ignore an unavailable piece");

    document.body.dataset.worldNavigationTest = "passed (" + visiblePieceCount() + " visible)";
  } catch (error) {
    document.body.dataset.worldNavigationTest = error.message;
    throw error;
  }
});
