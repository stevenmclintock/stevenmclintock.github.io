"use strict";

// Use an empty test profile. Load after js/app.js with no query, ?save=Preview, ?save=preview and ?x=1&save=preview.
window.addEventListener("load", async () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const enabled = new URL(location.href).searchParams.get("save") === "preview";
  const play = document.querySelector("#play-mode");
  const navigation = document.querySelector("#play-navigation");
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
    assert(!visible(play) && !visible(add) && !visible(navigation), "Initial preview visibility");
    const controls = document.querySelector("#play-controls").getBoundingClientRect();
    const chestBounds = chest.getBoundingClientRect();
    assert(left === controls.left, "Left alignment");
    assert(controls.bottom <= chestBounds.top || controls.right <= chestBounds.left, "Clear of chest");
    const pressed = muteButton.getAttribute("aria-pressed");
    muteButton.click();
    assert(muteButton.getAttribute("aria-pressed") !== pressed, "Mute");
    muteButton.click();
    const roundTrip = async () => {
      if (!visible(play)) {
        play.click();
        assert(stage.dataset.mode === "build" && !board.inert, "Reject Play Mode before unlocking");
        return;
      }
      const snapshot = () => JSON.stringify([stage.dataset.scene, [...parts], openPart, pieceIndex,
        sceneOptions.inert, add.hidden, reset.disabled, layEgg.disabled]);
      const buildPositions = () => JSON.stringify([play.getBoundingClientRect(), muteButton.getBoundingClientRect()]);
      const initialPositions = buildPositions();
      const initial = snapshot();
      play.click();
      play.click();
      await Promise.all(playWorld.getAnimations().map(animation => animation.finished));
      assert(stage.dataset.mode === "play" && play.title === "Build Mode", "Ignore overlapping switches");
      assert(board.inert && chest.inert && add.inert && !assistanceTimers.size &&
        !assistanceTarget && assistancePaw.hidden, "Suspend Build Mode");
      assert(snapshot() === initial && getComputedStyle(playWorld).opacity === "1", "Stable Play World");
      const [leftArrow, rightArrow] = navigation.children;
      const leftBounds = leftArrow.getBoundingClientRect();
      const rightBounds = rightArrow.getBoundingClientRect();
      const margin = 10;
      assert(Math.abs(play.getBoundingClientRect().bottom - stage.clientHeight + margin) < 1 &&
        Math.abs(muteButton.getBoundingClientRect().bottom - stage.clientHeight + margin + 3) < 1 &&
        play.getBoundingClientRect().left === JSON.parse(initialPositions)[0].left, "Bottom-left Play controls");
      assert(leftBounds.left === margin && rightBounds.right === innerWidth - margin &&
        [leftBounds, rightBounds].every(rect => rect.top === margin && rect.bottom === stage.clientHeight - margin &&
          rect.width >= 48), "Inset Play Mode arrows");
      const distance = () => parseFloat(playWorld.style.getPropertyValue("--play-offset")) || 0;
      const origin = distance();
      leftArrow.click();
      assert(distance() < origin, "Explore left past the starting point");
      rightArrow.click();
      assert(distance() === origin, "Explore right to return");
      muteButton.click();
      play.click();
      await Promise.all(playWorld.getAnimations().map(animation => animation.finished));
      assert(stage.dataset.mode === "build" && !visible(navigation) && !board.inert && !chest.inert &&
        snapshot() === initial && buildPositions() === initialPositions, "Restore Build Mode");
      assert(muteButton.getAttribute("aria-pressed") !== pressed, "Keep audio state across modes");
      muteButton.click();
    };
    sceneButton.click();
    assert(!sceneOptions.inert, "Open worlds");
    await roundTrip();
    sceneButton.click();
    if (enabled) selectWorld("farm");
    for (const key of slots.keys()) {
      assert(!visible(add), "Incomplete animal");
      add.click();
      assert(!writes, "Reject incomplete boards");
      place(key, key === "tail" ? "chicken" : "tiger");
    }
    const settle = async () => {
      if (reducedMotion.matches) return;
      assert(add.hidden && !assistanceTimers.size, "Wait through the dance");
      finishDance();
      add.click();
      assert(!stage.inert && add.hidden && board.classList.contains("gallop"), "Reject saves during the run");
      travelAnimation.finish();
      await new Promise(resolve => travelAnimation.addEventListener("finish", resolve, {once: true}));
    };
    await settle();
    if (enabled) {
      const button = add.getBoundingClientRect();
      const body = slots.get("body").button.getBoundingClientRect();
      assert(button.left < body.right && button.right > body.left &&
        button.top < body.bottom && button.bottom > body.top, "Overlap the finished animal");
    }
    assert(!visible(play) && visible(add) === enabled, "Completed preview visibility");
    await roundTrip();
    assert(left === muteButton.getBoundingClientRect().left, "Stable controls");
    const state = () => JSON.stringify([[...parts], stage.dataset.scene, tray.innerHTML, outlineLayer.innerHTML]);
    const before = state();
    const url = location.href;
    let plays = 0;
    play.addEventListener("click", () => plays++);
    add.click();
    assert(!plays, "Add must not activate Play Mode");
    await new Promise(resolve => setTimeout(resolve, 0));
    assert(!visible(play) && !checked() && !chimes, "No confirmation on failure or outside preview");
    assert(writes === Number(enabled) && location.href === url && state() === before, "Save gate and failure");
    let record;
    if (enabled) {
      assert(assistanceTimers.size, "Offer help again after a failed save");
      for (const [element, property] of [[add, "disabled"], [add, "hidden"], [stage, "inert"]]) {
        element[property] = true;
        await Promise.resolve();
        assert(!assistanceTimers.size, "Cancel hints when the plus becomes unavailable");
        element[property] = false;
        await Promise.resolve();
        assert(assistanceTimers.size, "Restart from availability");
      }
      add.click();
      add.click();
      assert(!assistanceTimers.size && !assistanceTarget && assistancePaw.hidden, "Suspend hints during save");
      assert(writes === 2, "Retry once while transaction is pending");
      assert(!visible(play) && !checked() && !chimes, "Wait for commit");
      const first = await pending;
      record = await createAnimalStore(name).get(first.id);
      assert(resolveSavedAnimal(record).pieces.every(piece => parts.get(piece.slot) === piece.animal),
        "Reload hybrid pieces");
      assert(state() === before, "Preserve completed board and chest");
      assert(visible(play) && play.getBoundingClientRect().right < muteButton.getBoundingClientRect().left,
        "Reveal the portal before flight");
      assert(Math.abs(add.getBoundingClientRect().width - play.getBoundingClientRect().width * 2 / 3) < 1, "Keep plus size");
      assert(checked() && chimes === 1, "Confirm successful save once");
      add.click();
      assert(writes === 2, "Ignore taps on the checkmark");
      const confirmation = () => add.querySelector("svg").getAnimations()[0] ?? add.getAnimations()[0];
      const feedback = confirmation();
      assert(Math.round(feedback.effect.getComputedTiming().activeDuration) === 1200, "Full 1.2 second checkmark");
      assert(reducedMotion.matches || feedback.animationName === "saved-jiggle", "Jiggle checkmark");
      const flight = board.getAnimations()[0];
      assert(stage.inert && flight && checked() && animalIsComplete(), "Fly as the checkmark appears");
      flight.pause();
      flight.currentTime = 0;
      const world = stage.dataset.scene;
      const geometry = () => {
        const box = board.getBoundingClientRect();
        return [...slots.values()].flatMap(({image}) => {
          const r = image.getBoundingClientRect();
          return [(r.x - box.x) / box.width, (r.y - box.y) / box.height,
            r.width / box.width, r.height / box.height];
        });
      };
      const initial = geometry();
      const fullWidth = board.getBoundingClientRect().width;
      flight.currentTime = flight.effect.getTiming().duration / 2;
      assert(reducedMotion.matches || board.getBoundingClientRect().width < fullWidth, "Shrink during flight");
      assert(geometry().every((value, i) => Math.abs(value - initial[i]) < .001), "Keep pieces together");
      add.click();
      assert(stage.inert && writes === 2 && animalIsComplete(), "Ignore taps during flight");
      flight.play();
      await flight.finished;
      assert(checked() && stage.inert, "Keep confirmation visible after arrival");
      await feedback.finished;
      await new Promise(requestAnimationFrame);
      assert(!stage.inert && !parts.size && !visible(add) && layEgg.disabled && reset.disabled, "Reset after arrival");
      assert(stage.dataset.scene === world && [...slots.values()].every(s => visible(s.outlineSlot)), "Keep world and outline");
      assert((await store.getAll()).length === 1 && (await store.get(first.id)), "One committed animal after reset");

      assert(visible(play) && !assistanceTarget, "Start a fresh portal hint delay");
      await new Promise(resolve => setTimeout(resolve, assistanceTimings.normal.highlight + 100));
      assert(assistanceTarget === play, "Suggest the portal after transfer");
      await roundTrip();
      assert(visible(play) && !play.classList.contains("assistance-highlight"), "Keep portal unlocked after return");
      const rebuild = () => record.pieces.forEach(piece => place(piece.slot, piece.animal));
      rebuild();
      await settle();
      assert(assistanceTimers.size, "Resume save hints on rebuilding");
      add.click();
      assert((await pending).id !== first.id, "Allow rebuilt identical animals");
      await new Promise(requestAnimationFrame);
      board.getAnimations()[0].cancel();
      await new Promise(requestAnimationFrame);
      assert(!stage.inert && !parts.size && !board.getAnimations().length && writes === 3, "Recover after interrupted flight");
      rebuild();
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
