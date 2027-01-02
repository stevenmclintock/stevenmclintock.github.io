"use strict";

// Use an empty test profile. Load after js/app.js on the default game URL.
window.addEventListener("load", async () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const build = document.querySelector("#build-mode");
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
  const pawVisible = () => getComputedStyle(add.querySelector(".save-paw")).display !== "none";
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
    assert(!visible(play) && !visible(add) && !visible(navigation), "Initial control visibility");
    const controls = document.querySelector("#play-controls").getBoundingClientRect();
    const chestBounds = chest.getBoundingClientRect();
    assert(Math.abs(controls.left + controls.width / 2 - board.getBoundingClientRect().left -
      board.getBoundingClientRect().width / 2) < 1, "Centre Build controls");
    assert(controls.bottom <= chestBounds.top || controls.right <= chestBounds.left, "Clear of chest");
    const pressed = muteButton.getAttribute("aria-pressed");
    const note = muteButton.querySelector("svg");
    const checkAudio = () => {
      const bounds = muteButton.getBoundingClientRect();
      assert(bounds.left === 10 && bounds.top === 10 && visible(note), "Music note at top left");
      assert((getComputedStyle(muteButton, "::after").content !== "none") ===
        (muteButton.ariaPressed === "true"), "Show slash only when muted");
    };
    checkAudio();
    await Promise.all([sceneButton, reset].map(button => button.querySelector("img").decode()));
    muteButton.click();
    assert(muteButton.ariaPressed !== pressed, "Mute");
    checkAudio();
    muteButton.click();
    const roundTrip = async () => {
      if (!visible(play)) {
        play.click();
        assert(stage.dataset.mode === "build" && !board.inert, "Reject Play Mode before unlocking");
        return;
      }
      const snapshot = () => JSON.stringify([stage.dataset.scene, [...parts], openPart, pieceIndex,
        sceneOptions.inert, add.hidden, reset.disabled]);
      const buildPositions = () => JSON.stringify([play.getBoundingClientRect(), muteButton.getBoundingClientRect()]);
      const initialPositions = buildPositions();
      const initial = snapshot();
      build.click();
      modeToggle.click();
      await Promise.all(playWorld.getAnimations().map(animation => animation.finished));
      assert(stage.dataset.mode === "play" && modeToggle.ariaChecked === "true", "Ignore overlapping switches");
      assert(board.inert && chest.inert && add.inert && !assistanceTimers.size &&
        !assistanceTarget && assistancePaw.hidden, "Suspend Build Mode");
      assert(snapshot() === initial && getComputedStyle(playWorld).opacity === "1", "Stable Play World");
      const [leftArrow, rightArrow] = navigation.children;
      const leftBounds = leftArrow.getBoundingClientRect();
      const rightBounds = rightArrow.getBoundingClientRect();
      const margin = 10;
      assert(Math.abs(play.getBoundingClientRect().bottom - stage.clientHeight + margin) < 1 &&
        Math.abs(build.getBoundingClientRect().left + play.getBoundingClientRect().right - innerWidth) < 1,
        "Centre Play controls");
      checkAudio();
      assert(leftBounds.left === margin && rightBounds.right === innerWidth - margin &&
        [leftBounds, rightBounds].every(rect => Math.abs(rect.top + rect.bottom - stage.clientHeight) < 1 &&
          Math.abs(rect.height - stage.clientHeight * .35) < 1 && rect.width >= 36), "Inset Play Mode arrows");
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
        modeToggle.ariaChecked === "false" &&
        snapshot() === initial && buildPositions() === initialPositions, "Restore Build Mode");
      assert(muteButton.getAttribute("aria-pressed") !== pressed, "Keep audio state across modes");
      muteButton.click();
    };
    sceneButton.click();
    assert(!sceneOptions.inert, "Open worlds");
    await roundTrip();
    sceneButton.click();
    selectWorld("farm");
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
    const button = add.getBoundingClientRect();
    const field = board.getBoundingClientRect();
    assert(Math.abs(button.left + button.width / 2 - field.left - field.width / 2) < 1 &&
      Math.abs(button.top + button.height / 2 - field.top - field.height / 2) < 1,
      "Centre the wand over the completed animal");
    const outline = build.querySelector("img");
    const animals = play.querySelector("img");
    await Promise.all([outline.decode(), animals.decode()]);
    const opacity = Number(getComputedStyle(outline).opacity);
    assert(outline.getAttribute("src") === "assets/build-outline.webp" && opacity > 0 && opacity < 1,
      "Show the translucent animal outline for Build");
    assert(animals.getAttribute("src") === "assets/play-animals.webp", "Show the completed pair for Play");
    const wand = new Image();
    wand.src = add.querySelector(".transport-wand").getAttribute("href");
    await wand.decode();
    const rocking = add.querySelector("svg").getAnimations().some(a => a.animationName === "rock-wand");
    assert(rocking === !reducedMotion.matches, "Rock only the wand when motion is allowed");
    const body = slots.get("body").button.getBoundingClientRect();
    const handle = document.elementFromPoint(button.left + button.width * .89, button.top + button.height * .88);
    assert(add.contains(handle), "Keep the wand handle visible and tappable over completed pieces");
    assert(button.left < body.right && button.right > body.left &&
      button.top < body.bottom && button.bottom > body.top, "Overlap the finished animal");
    assert(!visible(play) && visible(add), "Completion unlocks saving only");
    await roundTrip();
    assert(reset.offsetWidth === sceneButton.offsetWidth &&
      reset.querySelector("img").offsetWidth === sceneButton.querySelector("img").offsetWidth,
      "Match trash and world button sizes");
    assert(visible(reset) && Math.abs(sceneButton.getBoundingClientRect().left +
      reset.getBoundingClientRect().right - controls.left - controls.right) < 1, "Centre controls with trash");
    const state = () => JSON.stringify([[...parts], stage.dataset.scene, tray.innerHTML, outlineLayer.innerHTML]);
    const before = state();
    const url = location.href;
    let plays = 0;
    modeToggle.addEventListener("click", () => plays++);
    add.click();
    assert(!plays && writes === 1, "Save immediately without activating Play Mode");
    await new Promise(resolve => setTimeout(resolve, 0));
    assert(!visible(play) && !pawVisible() && !chimes, "No confirmation on failure");
    assert(writes === 1 && location.href === url && state() === before, "Failed save preserves the board");
    assert(assistanceTimers.size, "Offer help again after a failed save");
    for (const [element, property] of [[add, "disabled"], [add, "hidden"], [stage, "inert"]]) {
      element[property] = true;
      await Promise.resolve();
      assert(!assistanceTimers.size, "Cancel hints when the wand becomes unavailable");
      element[property] = false;
      await Promise.resolve();
      assert(assistanceTimers.size, "Restart from availability");
    }
    add.click();
    add.click();
    assert(!assistanceTimers.size && !assistanceTarget && assistancePaw.hidden, "Suspend hints during save");
    assert(writes === 2, "Retry once while transaction is pending");
    assert(!visible(play) && !pawVisible() && !chimes, "Wait for commit");
    const first = await pending;
    const record = await createAnimalStore(name).get(first.id);
    assert(resolveSavedAnimal(record).pieces.every(piece => parts.get(piece.slot) === piece.animal),
      "Reload hybrid pieces");
    assert(state() === before, "Preserve completed board and chest");
    assert(visible(play) && play.getBoundingClientRect().right < sceneButton.getBoundingClientRect().left,
      "Reveal the mode toggle before flight");
    assert(build.getBoundingClientRect().right === play.getBoundingClientRect().left, "Adjacent mode icons");
    assert(pawVisible() && chimes === 1, "Confirm successful save once");
    add.click();
    assert(writes === 2, "Ignore taps on the thumbs-up");
    const confirmation = () => add.querySelector("svg").getAnimations()[0] ?? add.getAnimations()[0];
    const feedback = confirmation();
    assert(Math.round(feedback.effect.getComputedTiming().activeDuration) === 1200, "Full 1.2 second thumbs-up");
    assert(reducedMotion.matches || feedback.animationName === "saved-jiggle", "Jiggle thumbs-up");
    const flight = board.getAnimations()[0];
    assert(stage.inert && flight && pawVisible() && animalIsComplete(), "Fly as the thumbs-up appears");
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
    assert(pawVisible() && stage.inert, "Keep confirmation visible after arrival");
    await feedback.finished;
    await new Promise(requestAnimationFrame);
    assert(!stage.inert && !parts.size && !visible(add) && reset.disabled, "Reset after arrival");
    assert(stage.dataset.scene === world && [...slots.values()].every(s => visible(s.outlineSlot)), "Keep world and outline");
    assert((await store.getAll()).length === 1 && (await store.get(first.id)), "One committed animal after reset");

    assert(visible(play) && !assistanceTarget, "Start a fresh mode toggle hint delay");
    await new Promise(resolve => setTimeout(resolve, assistanceTimings.normal.highlight + 100));
    assert(assistanceTarget === play, "Suggest the mode toggle after transfer");
    await roundTrip();
    assert(visible(play) && !play.classList.contains("assistance-highlight"), "Keep mode toggle unlocked after return");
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
    stopCelebration();
    parts.delete("head");
    drawBoard();
    assert(!visible(add) && reset.disabled && !visible(reset), "Removed piece");
    place("head", "tiger");
    assert(!add.disabled && !pawVisible(), "Removing and replacing a piece clears confirmation");
    reset.click();
    assert(!parts.size && !visible(add) && visible(play), "Reset");
    assert((await store.get(record.id)).pieces[0].animal === "chicken", "Independent after reset");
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
