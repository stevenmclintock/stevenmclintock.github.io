"use strict";

// Add this as a deferred script after game.js on a fresh copy of index.html.
// Open it directly. The result appears in body[data-drag-and-drop-test].
window.addEventListener("load", () => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const center = element => {
    const {left, top, width, height} = element.getBoundingClientRect();
    return [left + width / 2, top + height / 2];
  };
  function drag(source, destination, pointerType, end = "pointerup") {
    const dispatch = (type, [clientX, clientY]) => source.dispatchEvent(new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerId: 1, pointerType, clientX, clientY,
    }));
    // Synthetic events have no active native pointer to capture.
    source.setPointerCapture = () => {};
    try {
      dispatch("pointerdown", center(source));
      assert(activeDrag?.button === source, "Start drag from the source");
      dispatch("pointermove", destination);
      assert(!ghost.hidden, "Show the dragged piece");
      dispatch(end, destination);
      assert(ghost.hidden && !activeDrag && !board.classList.contains("drop-target") &&
        !chest.classList.contains("return-target"), "Clear drag feedback");
    } finally {
      delete source.setPointerCapture;
    }
  }

  try {
    assert(welcome.open && welcome.getBoundingClientRect().width > 0, "Show the welcome splash");
    if (previewTutorial) {
      document.querySelector("#start").click();
      drag(tray.firstElementChild, center(slots.get("body").button), "touch");
      assert(parts.get("head") === tutorialAnimal, "Use the forgiving outline in the tutorial");
      document.body.dataset.dragAndDropTest = "passed (tutorial preview)";
      return;
    }
    savePreference(tutorialKey, "seen");
    document.querySelector("#start").click();
    const chestBounds = chest.getBoundingClientRect();
    const chestInside = [chestBounds.right - 12, chestBounds.bottom - 12];
    const outsideChest = matchMedia("(orientation: portrait) and (max-width: 600px)").matches
      ? [chestBounds.left - 5, chestInside[1]]
      : [chestInside[0], chestBounds.top - 5];

    for (const input of ["mouse", "touch"]) {
      for (const [scene, foreign] of [["ocean", "shire-horse"], ["rainbow", "tiger"], ["stable", "tiger"]]) {
        resetAnimal("");
        selectWorld(scene);
        const slot = key => slots.get(key).button;
        const other = "chicken";
        const head = center(slot("head"));
        const animalBounds = outlineBounds();
        const aboveOutline = [center(slot("body"))[0], animalBounds.top - 12];

        drag(tray.firstElementChild, head, input);
        assert(parts.get("head") === firstWorldAnimal(scene), "Place directly at the head");
        showTrayAnimal("tail", foreign);
        drag(tray.firstElementChild, head, input);
        assert(parts.get("tail") === foreign, "Snap a mixed tail from the head area");
        showTrayAnimal("body", other);
        drag(tray.firstElementChild, aboveOutline, input);
        assert(parts.get("body") === other, "Accept a release above the outline");
        assert(tray.firstElementChild.dataset.animal === other, "Suggest from the last piece");
        showTrayAnimal("tail", other);
        drag(tray.firstElementChild, head, input);
        assert(parts.get("tail") === other, "Replace an occupied attachment");

        showTrayAnimal("leg", foreign);
        const farCorner = [1, 1];
        drag(tray.firstElementChild, farCorner, input);
        assert(parts.size === 3, "Reject a release clearly outside both destinations");
        const currentOutline = outlineBounds();
        const stacked = chestBounds.top > currentOutline.bottom;
        const between = stacked ? [center(slot("body"))[0], (chestBounds.top + currentOutline.bottom) / 2]
          : [(chestBounds.left + currentOutline.right) / 2, center(slot("body"))[1]];
        drag(tray.firstElementChild, between, input);
        assert(parts.size === 3, "Leave an exactly equidistant drop unchanged");
        for (const end of ["pointercancel", "lostpointercapture"]) {
          drag(tray.firstElementChild, head, input, end);
          assert(parts.size === 3, "Keep the animal after " + end);
        }

        drag(slot("tail"), chestInside, input);
        assert(!parts.has("tail"), "Return to any part of the chest");
        drag(slot("body"), outsideChest, input);
        assert(!parts.has("body"), "Return just outside the chest");
        drag(slot("head"), chestInside, input);
        assert(parts.size === 0 && tray.firstElementChild.dataset.part === "head" &&
          tray.firstElementChild.dataset.animal === firstWorldAnimal(scene), "Reset to world heads on final return");

        for (const [part, key] of [["head", "head"], ["body", "body"], ["tail", "tail"],
          ["leg", "front"], ["leg", "front"]]) {
          showTrayAnimal(part, foreign);
          drag(tray.firstElementChild, center(slot(key)), input);
        }
        assert(animalIsComplete(), "Prefer the remaining leg slot and complete the animal");
        stopCelebration();
      }
    }
    document.body.dataset.dragAndDropTest = "passed";
  } catch (error) {
    document.body.dataset.dragAndDropTest = error.message;
    throw error;
  }
});
