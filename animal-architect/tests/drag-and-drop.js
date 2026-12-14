"use strict";

// Add this as a deferred script after js/app.js on a fresh copy of index.html.
// Open it directly. The result appears in body[data-drag-and-drop-test].
const dragTestWorlds = [["ocean", "shire-horse"], ["rainbow", "tiger"], ["stable", "tiger"]];
// Give newly occupied slots decoded dimensions before the synchronous pointer tests.
const dragTestAssets = new Set([
  ...scenes.map(scene => animalAsset(firstWorldAnimal(scene), "head")),
  ...Object.values(worlds).flatMap(({outline, fittedOutline}) =>
    [outline, fittedOutline].filter(Boolean).flatMap(animal => trayKinds.map(part => animalAsset(animal, part)))),
  ...["chicken", ...dragTestWorlds.map(([, animal]) => animal)]
    .flatMap(animal => trayKinds.map(part => animalAsset(animal, part))),
]);
for (const src of dragTestAssets) {
  const image = makeImage();
  image.hidden = true;
  image.src = src;
  document.body.append(image);
}

window.addEventListener("load", () => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const center = element => {
    const {left, top, width, height} = element.getBoundingClientRect();
    return [left + width / 2, top + height / 2];
  };
  function grabPoint(key, near) {
    const slot = slots.get(key);
    const sprite = fittedSpriteBounds(slot.image);
    for (let y = sprite.top - 14; y <= sprite.bottom + 14; y += 2) {
      for (let x = sprite.left - 14; x <= sprite.right + 14; x += 2) {
        const target = document.elementFromPoint(x, y);
        if (target !== stage && !board.contains(target)) continue;
        const distance = placedPieceDistance(slot, parts.get(key), x, y);
        if (near ? distance < 4 || distance > 10 : distance !== 0) continue;
        if (placedPieceAt(x, y) === key) return [x, y];
      }
    }
    throw new Error("Find a playable " + (near ? "nearby" : "direct") + " grab for " + key);
  }

  function drag(source, destination, pointerType, end = "pointerup", key = null, near = false) {
    const start = key ? grabPoint(key, near) : center(source);
    const originalPosition = destination === null;
    if (originalPosition) destination = start;
    const outlineVisibility = () => Array.from(slots.values(), ({outlineImage}) =>
      outlineImage.checkVisibility({visibilityProperty: true}));
    const beforeDrag = key ? outlineVisibility() : null;
    const originIndex = [...slots.keys()].indexOf(key);
    const expectOutline = (originVisible, phase) => {
      outlineVisibility().forEach((visible, index) => {
        assert(visible === (index === originIndex ? originVisible : beforeDrag[index]),
          "Preserve outline visibility for " + [...slots.keys()][index] + " " + phase + " " + key);
      });
      if (originVisible) assert(slots.get(key).outlineImage.naturalWidth > 0,
        "Show loaded outline artwork " + phase + " " + key);
    };
    const dispatch = (type, [clientX, clientY], target = source) => target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerId: 1, pointerType, clientX, clientY,
    }));
    // Synthetic events have no active native pointer to capture.
    source.setPointerCapture = () => {};
    try {
      dispatch("pointerdown", start, key ? document.elementFromPoint(...start) : source);
      assert(activeDrag?.button === source, "Start drag from the source");
      if (key) {
        assert(!beforeDrag[originIndex], "Hide the outline under the placed " + key);
        const before = center(slots.get(key).image);
        dispatch("pointermove", [start[0] + 2, start[1]]);
        assert(ghost.hidden, "Ignore a small wobble");
        expectOutline(false, "before lifting");
        dispatch("pointermove", [start[0] + 3, start[1]]);
        const after = center(ghostImage);
        assert(!ghost.hidden && Math.abs(after[0] - before[0] - 3) < 1 &&
          Math.abs(after[1] - before[1]) < 1, "Lift with three pixels of movement and keep the grab offset");
        expectOutline(true, "when lifting");
      }
      dispatch("pointermove", destination);
      assert(!ghost.hidden && activeDrag.button === source, "Keep the original piece selected during the drag");
      if (key) {
        expectOutline(true, "while dragging");
        assert(dragDestination(...destination) === (originalPosition ? board : chest),
          "Find drop destination for " + key);
      }
      dispatch(end, destination);
      if (key) {
        const returned = end === "pointerup" && !originalPosition;
        expectOutline(returned, "after ending the drag of");
        assert(slots.get(key).image.checkVisibility({visibilityProperty: true}) === !returned,
          "Restore the placed artwork unless the piece was returned");
      }
      assert(ghost.hidden && !activeDrag && !board.classList.contains("drop-target") &&
        !chest.classList.contains("return-target"), "Clear drag feedback");
    } finally {
      delete source.setPointerCapture;
    }
  }

  try {
    assert(welcome.open && welcome.getBoundingClientRect().width > 0, "Show the welcome splash");
    document.querySelector("#start").click();
    const chestBounds = chest.getBoundingClientRect();
    const chestInside = center(chest);
    const outsideChest = matchMedia("(orientation: portrait) and (max-width: 600px)").matches
      ? [chestBounds.left - 5, chestInside[1]]
      : [chestInside[0], chestBounds.top - 5];

    for (const input of ["mouse", "touch", "pen"]) {
      for (const [scene, foreign] of dragTestWorlds) {
        firstAnimalComplete = false;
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

        for (const end of ["pointercancel", "lostpointercapture"]) {
          drag(slot("tail"), chestInside, input, end, "tail", true);
          assert(parts.get("tail") === other, "Keep a placed piece after " + end);
        }
        drag(slot("tail"), null, input, "pointerup", "tail");
        assert(parts.get("tail") === other, "Keep a piece dropped at its original position");
        drag(slot("tail"), chestInside, input, "pointerup", "tail", true);
        assert(!parts.has("tail"), "Return to any part of the chest");
        drag(slot("body"), outsideChest, input, "pointerup", "body");
        assert(!parts.has("body"), "Return just outside the chest");
        drag(slot("head"), chestInside, input, "pointerup", "head");
        assert(parts.size === 0 && tray.firstElementChild.dataset.part === "head" &&
          tray.firstElementChild.dataset.animal === firstWorldAnimal(scene), "Reset to world heads on final return");

        for (const [part, key] of [["head", "head"], ["body", "body"], ["tail", "tail"],
          ["leg", "front"], ["leg", "front"]]) {
          showTrayAnimal(part, foreign);
          drag(tray.firstElementChild, center(slot(key)), input);
        }
        assert(animalIsComplete(), "Prefer the remaining leg slot and complete the animal");
        stopCelebration();
        drag(slot("front"), chestInside, input, "pointerup", "front", true);
        assert(!parts.has("front") && parts.has("body") && parts.has("back"),
          "Pick up the thin leg beside the body and the other leg");
      }
    }
    for (const animal of animalNames) {
      for (const part of trayKinds) assert(pieceMasks[animal + "-" + part], "Bundle every piece's touch mask");
    }
    for (const scene of scenes) {
      resetAnimal("");
      selectWorld(scene);
      place("head", firstWorldAnimal(scene));
      drag(slots.get("head").button, center(chest), "touch", "pointerup", "head", true);
      assert(parts.size === 0 && tray.firstElementChild.dataset.animal === firstWorldAnimal(scene),
        "Return a nearby grab to the default chest in " + scene);
    }
    document.body.dataset.dragAndDropTest = "passed";
  } catch (error) {
    document.body.dataset.dragAndDropTest = error.message;
    throw error;
  }
});
