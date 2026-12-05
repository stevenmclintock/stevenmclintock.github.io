"use strict";

// Add this as a deferred script after game.js on a fresh copy of index.html.
// Open it directly. The result appears in body[data-world-navigation-test].
window.addEventListener("load", async () => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };

  function expectSuggestion(scene, part, expected = firstWorldAnimal(scene)) {
    const first = tray.firstElementChild;
    assert(first.dataset.part === part && first.dataset.animal === expected,
      scene + " should start the " + part + " chest on " + expected);
    assert(first.getAttribute("aria-pressed") === "true", "Highlight the first visible piece");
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
    if (previewTutorial) {
      document.querySelector("#start").click();
      assert(tutorialActive() && previousPiece.disabled && nextPiece.disabled, "Require the tutorial");
      place("head", tutorialAnimal);
      assert(tray.firstElementChild.dataset.part === "body" && highlightedTile.dataset.animal === tutorialAnimal,
        "Keep the tutorial's own piece suggestion");
      document.body.dataset.worldNavigationTest = "passed (tutorial preview)";
      return;
    }
    savePreference(tutorialKey, "seen");
    document.querySelector("#start").click();
    assert(!welcome.open && !tutorialActive(), "Open gameplay after the welcome splash");

    for (const scene of scenes) {
      stopCelebration();
      parts.clear();
      selectWorld(scene);
      const expected = firstWorldAnimal(scene);
      const foreign = ["monkey", "bumblebee", "cow"].filter(animal => animal !== expected);

      place("head", foreign[0]);
      expectSuggestion(scene, "body");
      previousPiece.click();
      nextPiece.click();
      assert(tray.firstElementChild.dataset.animal === expected, "Browse in both directions");
      // Browse to a piece from another collection and place it using the tray.
      const steps = wrapPieceIndex(animalNames.indexOf(foreign[1]) - pieceIndex, animalNames.length);
      for (let step = 0; step < steps; step++) nextPiece.click();
      const foreignBody = tray.firstElementChild;
      assert(foreignBody.dataset.animal === foreign[1], "Browse to another world's body");
      foreignBody.click();
      foreignBody.click();
      assert(parts.get("body") === foreign[1], "Keep the manually selected body");
      expectSuggestion(scene, "tail");

      place("tail", foreign[0]);
      expectSuggestion(scene, "leg");
      place("front", foreign[1]);
      expectSuggestion(scene, "leg");
      place("back", expected);
      assert(animalIsComplete(), "Complete the mixed-world animal");

      stopCelebration();
      parts.clear();
      place("tail", foreign[0]);
      expectSuggestion(scene, "head");

      parts.clear();
      const [, matching, other] = worldAnimals(scene);
      place("head", matching);
      expectSuggestion(scene, "body", matching);
      place("body", matching);
      expectSuggestion(scene, "tail", matching);
      place("tail", foreign[0]);
      expectSuggestion(scene, "leg", matching);

      parts.clear();
      place("head", foreign[0]);
      place("body", foreign[0]);
      expectSuggestion(scene, "tail");

      parts.clear();
      place("head", matching);
      place("body", other);
      expectSuggestion(scene, "tail");
      place("tail", matching);
      place("front", other);
      expectSuggestion(scene, "leg");
    }

    if (!reducedMotion.matches) {
      const slide = pieceSlides[0];
      if (slide) {
        const finished = new Promise(resolve => slide.addEventListener("finish", resolve, {once: true}));
        slide.finish();
        await finished;
      }
      assert(pieceJiggle?.effect.target === tray.firstElementChild.firstElementChild,
        "Jiggle the first piece after the carousel slides");
    }
    await Promise.all([previousPeek, nextPeek].map(peek => peek.firstElementChild.decode()));
    document.body.dataset.worldNavigationTest = "passed (" + visiblePieceCount() + " visible)";
  } catch (error) {
    document.body.dataset.worldNavigationTest = error.message;
    throw error;
  }
});
