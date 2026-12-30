"use strict";

// Load after js/app.js in a test copy of index.html.
window.addEventListener("load", async () => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  async function rejects(promise) {
    try { await promise; } catch { return; }
    throw new Error("Expected operation to fail");
  }

  const name = "animal-test-" + Date.now() + Math.random();
  const store = createAnimalStore(name);
  try {
    await store.init();
    await rejects(saveCompletedAnimal(store));
    document.querySelector("#start").click();
    selectWorld("ocean");
    const expected = [
      ["tail", "chicken"], ["back", "lion"], ["front", "cow"],
      ["body", "orca"], ["head", "orca"],
    ];
    for (const [slot, animal] of expected) place(slot, animal);
    const first = await saveCompletedAnimal(store);
    assert(animalIsComplete() && expected.every(([key, animal]) => parts.get(key) === animal),
      "Saving must leave the board alone");
    const pending = saveCompletedAnimal(store);
    resetAnimal("");
    selectWorld("farm");
    const second = await pending;
    assert(first.id !== second.id && Number.isFinite(Date.parse(first.createdAt)), "Independent identity");
    const json = JSON.stringify(first);
    first.pieces[0].animal = "pig";
    const reopened = createAnimalStore(name);
    await reopened.init();
    const record = await reopened.get(first.id);
    assert(JSON.stringify(record) === json, "Reopening preserves snapshot");
    assert(record.schemaVersion === 1 && record.world === "ocean" && record.outline === "orca",
      "Capture fitted outline and original world");
    const resolved = resolveSavedAnimal(JSON.parse(json));
    expected.forEach(([slot, animal], layer) => {
      const piece = resolved.pieces[layer];
      assert(piece.layer === layer && piece.slot === slot && piece.animal === animal &&
        piece.src === animalAsset(animal, ["tail", "leg", "leg", "body", "head"][layer]) &&
        piece.bounds.join() === layout[slot].join(), "Reconstruct " + slot);
    });
    assert(JSON.stringify(second.pieces) === JSON.stringify(record.pieces), "Snapshot before awaiting");
    assert(!resolveSavedAnimal({...record, schemaVersion: 99}), "Unknown schema");
    const missing = {...record, pieces: [...record.pieces]};
    missing.pieces[0] = {slot: "tail", animal: "retired"};
    assert(!resolveSavedAnimal(missing), "Missing definition");
    await rejects(store.save(missing));
    await rejects(store.save({...record, world: "missing"}));
    await rejects(store.save({...record, pieces: record.pieces.slice(1)}));
    await rejects(store.save({...record, pieces: Array(5).fill(record.pieces[0])}));
    await rejects(createAnimalStore(name, () => undefined).init());

    // Abort after the add succeeds to catch promises resolved before commit.
    const add = IDBObjectStore.prototype.add;
    try {
      IDBObjectStore.prototype.add = function(value) {
        const request = add.call(this, value);
        request.onsuccess = () => this.transaction.abort();
        return request;
      };
      await rejects(store.save(record));
    } finally {
      IDBObjectStore.prototype.add = add;
    }
    assert((await store.getAll()).length === 2, "Only committed records");
    const initialized = [];
    const field = populateField([record, missing, second], animal => initialized.push(animal.id));
    assert(initialized.join() === [first.id, second.id].join() &&
      field[0].position.x < 0 && field[1].position.x > field[0].position.x &&
      field[1].position.y !== field[0].position.y, "Space valid legacy animals across the grass");
    const sprite = fieldSprite(field[0]);
    assert(sprite.node.dataset.scene === "ocean" && sprite.targets.every((target, i) =>
      target.image.getAttribute("src") === resolved.pieces[i].src), "Restore hybrid in its own world");
    const moved = {...record, position: {x: 6.25, y: .18}};
    const expanded = populateField([moved, second], animal => {
      assert(animal.id === second.id, "Only initialize the new animal");
    });
    assert(expanded[0].position.x === 6.25 && expanded[0].position.y === .18 && expanded[1].position.x > 6.25,
      "Preserve sky placement beyond the panorama and extend the field");

    await store.setPosition(second.id, {x: -8.4, y: .82});
    await rejects(store.setPosition(second.id, {x: NaN, y: .82}));
    assert(!(await store.get(first.id)).position, "Move only one copy");
    await store.delete(first.id);
    assert(await store.get(first.id) === undefined && (await store.getAll())[0].id === second.id,
      "Delete only one copy");

    // Exercise the upgrade path on a populated v1 database without replacing its store.
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 2);
      request.onupgradeneeded = event => upgradeAnimalDatabase(request.result, event.oldVersion);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    try {
      const remaining = await new Promise((resolve, reject) => {
        const request = db.transaction("animals").objectStore("animals").get(second.id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      assert(remaining.id === second.id && remaining.position.x === -8.4 && remaining.position.y === .82, "Upgrade preserves records");
    } finally {
      db.close();
    }
    await rejects(store.init());
    document.body.dataset.persistenceTest = "passed";
  } catch (error) {
    document.body.dataset.persistenceTest = error.message;
    throw error;
  } finally {
    indexedDB.deleteDatabase(name);
  }
});
