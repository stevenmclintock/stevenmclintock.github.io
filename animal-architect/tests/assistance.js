"use strict";

// Load after js/app.js in a test copy of index.html.
window.addEventListener("load", () => {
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
    assert(assistanceTile === first && !previousPiece.disabled && !sceneButton.disabled,
      "Show the onboarding hint immediately and allow browsing");
    advance(2999);
    assert(!pieceJiggle, "Wait three seconds before jiggling");
    advance(1);
    assert(reducedMotion.matches || pieceJiggle?.effect.target === first.firstElementChild,
      "Jiggle the suggested artwork");
    assert(reducedMotion.matches || pieceJiggle.effect.getTiming().iterations === Infinity,
      "Keep jiggling until the next interaction");
    advance(2999);
    assert(assistancePaw.hidden, "Wait six seconds from the start of the same idle period");
    advance(1);
    assert(!assistancePaw.hidden, "Demonstrate the first drag");
    const pawWidth = Math.max(66, Math.min(99.5, Math.min(innerWidth, innerHeight) * .112));
    assert(Math.abs(assistancePaw.offsetWidth - pawWidth) <= 1, "Render the paw at half its previous size");

    const pointer = type => new PointerEvent(type, {pointerId: 31, bubbles: true, isPrimary: true});
    nextPiece.dispatchEvent(pointer("pointerdown"));
    assert(assistancePaw.hidden && !assistanceTile &&
      (reducedMotion.matches || pieceJiggle.playState === "idle"), "Dismiss assistance and stop jiggling on input");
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
    assert(assistanceTile?.dataset.animal === "chicken" && assistancePaw.hidden,
      "Suggest the next piece while the demonstration cools down");
    advance(lastPawAt + assistancePawCooldown - time - 1);
    assert(assistancePaw.hidden, "Respect the full cooldown after a recent demonstration");
    advance(1);
    assert(!assistancePaw.hidden && assistanceTile?.dataset.part === "body",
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
    assert(assistancePaw.hidden && !assistanceTile && pawAnimation === cancelledPaw,
      "Cancel the queued repeat while choosing a world");
    selectWorld("stable");
    resetAnimal("");
    assert(assistanceTile?.dataset.animal === firstWorldAnimal("stable"), "Reset to the current world");

    for (const key of slots.keys()) place(key, "tiger");
    assert(firstAnimalComplete && readPreference(firstAnimalKey) === "yes", "Persist first completion");
    advance(9000);
    assert(!assistanceTile && assistancePaw.hidden, "Leave a complete animal clear of assistance");
    resetAnimal("");
    advance(1999);
    assert(!assistanceTile, "Wait two seconds in normal play");
    advance(1);
    assert(assistanceTile === tray.firstElementChild, "Highlight after two seconds in normal play");
    const previousJiggle = pieceJiggle;
    advance(1999);
    assert(pieceJiggle === previousJiggle, "Wait four seconds to jiggle in normal play");
    advance(1);
    assert(reducedMotion.matches || pieceJiggle !== previousJiggle, "Jiggle after four seconds");
    advance(4000);
    assert(!assistancePaw.hidden, "Demonstrate during a new normal-play idle period");

    lastPawAt = -Infinity;
    place("head", "chicken");
    assert(tray.firstElementChild.dataset.part === "body" &&
      tray.firstElementChild.dataset.animal === "chicken" && !assistanceTile,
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
