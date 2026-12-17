"use strict";

// Load after js/app.js with no query, ?save=Preview, ?save=preview and ?x=1&save=preview.
window.addEventListener("load", async () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const enabled = new URL(location.href).searchParams.get("save") === "preview";
  const play = document.querySelector("#play-mode");
  const add = document.querySelector("#add-animal");
  const muteButton = document.querySelector("#mute");
  const visible = button => button.getClientRects().length > 0;
  const originalSave = savedAnimals.save;
  const originalSound = playSound;
  let chimes = 0;
  playSound = (kind, ...args) => {
    if (kind === "saved") chimes++;
    return originalSound(kind, ...args);
  };
  const checked = () => getComputedStyle(add.querySelector(".save-check")).display !== "none";
  let writes = 0;
  const name = "preview-test-" + Date.now() + Math.random();
  const store = createAnimalStore(name);
  let pending;
  savedAnimals.save = creation => {
    writes++;
    pending = writes === 1 ? Promise.reject(new Error("Simulated failure")) : store.save(creation);
    return pending;
  };
  try {
    document.querySelector("#start").click();
    const left = muteButton.getBoundingClientRect().left;
    assert(visible(play) === enabled && !visible(add), "Initial preview visibility");
    const controls = document.querySelector("#play-controls").getBoundingClientRect();
    const chestBounds = chest.getBoundingClientRect();
    assert(enabled ? play.getBoundingClientRect().right < left : left === controls.left, "Left alignment");
    assert(controls.bottom <= chestBounds.top || controls.right <= chestBounds.left, "Clear of chest");
    const pressed = muteButton.getAttribute("aria-pressed");
    muteButton.click();
    assert(muteButton.getAttribute("aria-pressed") !== pressed, "Mute");
    muteButton.click();
    sceneButton.click();
    assert(!sceneOptions.inert, "Open worlds");
    sceneButton.click();
    for (const key of slots.keys()) {
      assert(!visible(add), "Incomplete animal");
      add.click();
      assert(!writes, "Reject incomplete boards");
      place(key, key === "tail" ? "chicken" : "tiger");
    }
    assert(visible(play) === enabled && visible(add) === enabled, "Completed preview visibility");
    assert(left === muteButton.getBoundingClientRect().left, "Stable controls");
    const state = () => JSON.stringify([[...parts], stage.dataset.scene, tray.innerHTML, outlineLayer.innerHTML]);
    const before = state();
    const url = location.href;
    let plays = 0;
    play.addEventListener("click", () => plays++);
    add.click();
    assert(!plays, "Add must not activate Play Mode");
    play.click();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert(!checked() && !chimes, "No confirmation on failure or outside preview");
    assert(writes === Number(enabled) && location.href === url && state() === before, "Gate, failure and inactive Play");
    let record;
    if (enabled) {
      add.click();
      add.click();
      assert(writes === 2, "Retry once while transaction is pending");
      assert(!checked() && !chimes, "Wait for commit");
      const first = await pending;
      record = await createAnimalStore(name).get(first.id);
      assert(resolveSavedAnimal(record).pieces.every(piece => parts.get(piece.slot) === piece.animal),
        "Reload hybrid pieces");
      assert(state() === before, "Preserve completed board and chest");
      assert(checked() && chimes === 1, "Confirm successful save once");
      add.click();
      assert(writes === 2, "Ignore taps on the checkmark");
      await new Promise(resolve => setTimeout(resolve, 1300));
      drawBoard();
      assert(!checked() && add.disabled, "Restore disabled plus after confirmation");
      add.click();
      assert(writes === 2, "Block unchanged saves");
      place("tail", "lion");
      stopCelebration();
      assert(!add.disabled, "Enable after replacement");
      add.click();
      place("tail", "chicken");
      stopCelebration();
      await pending;
      await new Promise(resolve => setTimeout(resolve, 0));
      assert(!checked() && !add.disabled, "Previous commit cannot lock a changed animal");
      add.click();
      assert(writes === 4 && (await pending).id !== first.id, "Allow rebuilt identical animals");
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    layEgg.click();
    assert(effects.querySelector(".laid-egg"), "Lay egg");
    stopCelebration();
    parts.delete("head");
    drawBoard();
    assert(!visible(add) && layEgg.disabled && !reset.disabled, "Removed piece");
    place("head", "tiger");
    assert(!add.disabled && !checked(), "Removing and replacing a piece clears confirmation");
    reset.click();
    assert(!parts.size && !visible(add) && visible(play) === enabled, "Reset");
    if (enabled) assert((await store.get(record.id)).pieces[0].animal === "chicken", "Independent after reset");
    document.body.dataset.previewTest = "passed";
  } catch (error) {
    document.body.dataset.previewTest = error.message;
    throw error;
  } finally {
    savedAnimals.save = originalSave;
    playSound = originalSound;
    indexedDB.deleteDatabase(name);
  }
});
