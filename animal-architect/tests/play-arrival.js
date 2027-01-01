"use strict";

// Load after js/app.js in a fresh test profile.
window.addEventListener("load", async () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const name = "arrival-test-" + Date.now();
  const original = {...savedAnimals};
  const store = createAnimalStore(name);
  const offset = () => parseFloat(playWorld.style.getPropertyValue("--play-offset"));
  const enter = async () => {
    await switchMode("play");
    const deadline = performance.now() + 3000;
    while (!playWorld.querySelector(".resident") && performance.now() < deadline) {
      await new Promise(requestAnimationFrame);
    }
    assert(playWorld.querySelector(".resident"), "Load residents on entry");
  };
  try {
    Object.assign(savedAnimals, store);
    document.querySelector("#start").click();
    const pieces = animal => Object.keys(layout).map(slot => ({slot, animal}));
    for (let i = 0; i < 6; i++) await store.save({world: "jungle", pieces: pieces("tiger")});
    for (const key of slots.keys()) place(key, "elephant");
    stopCelebration();
    addAnimal.click();
    while (stage.inert) await new Promise(requestAnimationFrame);
    assert(!modeToggle.hidden && !parts.size, "Transfer the new elephant");
    // Simulate a reload after a previous session placed the newest animal offscreen.
    const saved = (await store.getAll()).at(-1);
    await store.setPosition(saved.id, {x: 4, y: .8});
    await enter();
    const elephant = playWorld.querySelector('[data-animal="elephant"]').closest(".resident");
    const box = elephant.getBoundingClientRect();
    assert(offset() > innerWidth / 2 && Math.abs(box.left + box.width / 2 - innerWidth / 2) < 1,
      "Centre the newest animal beyond the initial view");
    document.querySelector('#play-navigation [data-direction="-1"]').click();
    const moved = offset();
    await switchMode("build");
    await enter();
    assert(offset() === moved, "Retain browsing position without a new arrival");
    await switchMode("build");
    await store.save({world: "jungle", pieces: pieces("lion")});
    await enter();
    assert(offset() > moved && playWorld.querySelector('[data-animal="lion"]'), "Follow a later save");
    document.body.dataset.arrivalTest = "passed";
  } catch (error) {
    document.body.dataset.arrivalTest = error.message;
    throw error;
  } finally {
    Object.assign(savedAnimals, original);
    indexedDB.deleteDatabase(name);
  }
});
