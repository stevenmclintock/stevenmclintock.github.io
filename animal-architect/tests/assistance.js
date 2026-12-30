"use strict";

// Load after js/app.js in a test copy of index.html.
window.addEventListener("load", async () => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const nativeTimeout = window.setTimeout;
  const nativeClear = window.clearTimeout;
  const nativeNow = performance.now;
  const pending = new Map();
  let time = 0;
  let nextTimer = 0;
  const advance = ms => {
    const end = time + ms;
    while (pending.size) {
      const [id, timer] = [...pending].sort((a, b) => a[1].at - b[1].at)[0];
      if (timer.at > end) break;
      time = timer.at;
      pending.delete(id);
      timer.callback();
    }
    time = end;
  };

  const saved = readPreference(firstAnimalKey);
  try {
    window.setTimeout = (callback, delay) => {
      const id = ++nextTimer;
      pending.set(id, {at: time + delay, callback});
      return id;
    };
    window.clearTimeout = id => pending.delete(id);
    performance.now = () => time;
    assert(welcome.open, "Show the welcome screen before starting assistance");
    document.querySelector("#start").click();
    firstAnimalComplete = false;
    restartAssistance();

    const first = tray.firstElementChild;
    assert(assistanceTarget === first && !previousPiece.disabled && !sceneButton.disabled,
      "Show the onboarding hint immediately and allow browsing");
    advance(2999);
    assert(!assistanceJiggle, "Wait three seconds before jiggling");
    advance(1);
    assert(reducedMotion.matches || assistanceJiggle?.effect.target === first.firstElementChild,
      "Jiggle the suggested artwork");
    assert(reducedMotion.matches || assistanceJiggle.effect.getTiming().iterations === Infinity,
      "Keep jiggling until the next interaction");
    advance(2999);
    assert(assistancePaw.hidden, "Wait six seconds from the start of the same idle period");
    advance(1);
    assert(!assistancePaw.hidden, "Demonstrate the first drag");
    const pawWidth = Math.max(66, Math.min(99.5, Math.min(innerWidth, innerHeight) * .112));
    assert(Math.abs(assistancePaw.offsetWidth - pawWidth) <= 1, "Render the paw at half its previous size");

    const pointer = type => new PointerEvent(type, {pointerId: 31, bubbles: true, isPrimary: true});
    nextPiece.dispatchEvent(pointer("pointerdown"));
    assert(assistancePaw.hidden && !assistanceTarget &&
      (reducedMotion.matches || assistanceJiggle.playState === "idle"), "Dismiss assistance and stop jiggling on input");
    nextPiece.click();
    const browsed = tray.firstElementChild;
    advance(6000);
    assert(tray.firstElementChild === browsed && assistancePaw.hidden, "Leave active browsing alone");
    nextPiece.dispatchEvent(pointer("pointerup"));
    advance(1999);
    assert(tray.firstElementChild === browsed, "Give the player time between taps");
    advance(1);
    assert(tray.firstElementChild === first, "Resume navigation help after browsing");

    place("head", "chicken");
    advance(6000);
    assert(assistanceTarget?.dataset.animal === "chicken" && assistancePaw.hidden,
      "Suggest the next piece while the demonstration cools down");
    advance(lastPawAt + assistancePawCooldown - time - 1);
    assert(assistancePaw.hidden, "Respect the full cooldown after a recent demonstration");
    advance(1);
    assert(!assistancePaw.hidden && assistanceTarget?.dataset.part === "body",
      "Show the paw again after cooldown without requiring a missed drop");
    const previousPaw = pawAnimation;
    advance(assistancePawCooldown - 1);
    assert(pawAnimation === previousPaw, "Wait out the cooldown without replaying early");
    advance(1);
    assert(pawAnimation !== previousPaw && !assistancePaw.hidden,
      "Repeat the demonstration while the same piece is still waiting");
    sceneButton.click();
    const cancelledPaw = pawAnimation;
    advance(assistancePawCooldown);
    assert(assistancePaw.hidden && !assistanceTarget && pawAnimation === cancelledPaw,
      "Cancel the queued repeat while choosing a world");
    selectWorld("stable");
    resetAnimal("");
    assert(assistanceTarget?.dataset.animal === firstWorldAnimal("stable"), "Reset to the current world");

    for (const key of slots.keys()) place(key, "tiger");
    assert(firstAnimalComplete && readPreference(firstAnimalKey) === "yes", "Persist first completion");
    if (savePreview) {
      if (!reducedMotion.matches) {
        assert(addAnimal.hidden && !assistanceTimers.size, "No save help during celebration");
        stopCelebration();
        await Promise.resolve();
      }
      const {highlight, jiggle, paw} = assistanceTimings.normal;
      advance(highlight - 1);
      assert(!assistanceTarget, "Wait from completion before highlighting");
      advance(1);
      assert(assistanceTarget === addAnimal && !tray.querySelector(".assistance-highlight"),
        "Suggest only the available plus");
      advance(jiggle - highlight);
      assert(reducedMotion.matches || assistanceJiggle.effect.target === addAnimal.querySelector("svg"),
        "Jiggle only the symbol");
      advance(paw - jiggle - 1);
      assert(assistancePaw.hidden, "Wait for the normal paw delay");
      advance(1);
      const frames = pawAnimation.effect.getKeyframes();
      assert(!assistancePaw.hidden && new Set(frames.map(f => f.transform.split("scale")[0])).size === 1,
        "Keep the paw stationary over the plus");
      assert(reducedMotion.matches || new Set(frames.map(f => f.transform)).size > 1, "Press and release");
      const tap = pawAnimation;
      advance(assistancePawCooldown);
      assert(tap !== pawAnimation && animalIsComplete(), "Repeat without saving");
      lastPawAt = -Infinity;
    } else {
      advance(9000);
      assert(!assistanceTarget && assistancePaw.hidden, "Skip hidden save controls");
    }
    resetAnimal("");
    advance(1999);
    assert(!assistanceTarget, "Wait two seconds in normal play");
    advance(1);
    assert(assistanceTarget === tray.firstElementChild, "Highlight after two seconds in normal play");
    const previousJiggle = assistanceJiggle;
    advance(1999);
    assert(assistanceJiggle === previousJiggle, "Wait four seconds to jiggle in normal play");
    advance(1);
    assert(reducedMotion.matches || assistanceJiggle !== previousJiggle, "Jiggle after four seconds");
    advance(4000);
    assert(!assistancePaw.hidden, "Demonstrate during a new normal-play idle period");

    lastPawAt = -Infinity;
    place("head", "chicken");
    assert(tray.firstElementChild.dataset.part === "body" &&
      tray.firstElementChild.dataset.animal === "chicken" && !assistanceTarget,
      "Advance immediately after placement and restart the highlight delay");
    advance(7999);
    assert(assistancePaw.hidden, "Do not demonstrate before the returning player idle threshold");
    advance(1);
    assert(!assistancePaw.hidden, "Show another demonstration after the next placement");
    resetAnimal("");

    lastPawAt = performance.now() - assistancePawCooldown;
    assistanceDragMissed("head", "chicken");
    advance(7999);
    assert(assistancePaw.hidden, "Wait eight seconds for a normal-play demonstration");
    advance(1);
    assert(!assistancePaw.hidden, "Respond to a missed drop in normal play");
    resetAnimal("");
    assert(assistancePaw.hidden, "Clearing the board cancels an active demonstration");
    document.body.dataset.assistanceTest = "passed";
  } catch (error) {
    document.body.dataset.assistanceTest = error.message;
    throw error;
  } finally {
    stopAssistance();
    stopCelebration();
    window.setTimeout = nativeTimeout;
    window.clearTimeout = nativeClear;
    performance.now = nativeNow;
    if (saved === null) {
      try { localStorage.removeItem(firstAnimalKey); } catch {}
    } else savePreference(firstAnimalKey, saved);
  }
});
