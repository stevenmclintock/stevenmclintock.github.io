"use strict";

// A slot determines the part type, so the two legs can share an asset or differ.
function animalSnapshot({world, pieces}) {
  const keys = Object.keys(layout);
  if (!scenes.includes(world) || !Array.isArray(pieces) || pieces.length !== keys.length) {
    throw new TypeError("Invalid world or piece count");
  }
  const parts = new Map();
  const ordered = keys.map((slot, layer) => {
    const piece = pieces[layer];
    const animal = piece?.animal;
    if (piece?.slot !== slot || !animalNames.includes(animal)) {
      throw new TypeError("Invalid piece for " + slot);
    }
    parts.set(slot, animal);
    return {slot, animal};
  });
  return {schemaVersion: 1, world, outline: animalOutline(world, parts), pieces: ordered};
}

// Keep unreadable records intact so a future catalog or reader can recover them.
function resolveSavedAnimal(record) {
  if (record?.schemaVersion !== 1 || !scenes.includes(record.world) ||
      !animalNames.includes(record.outline) || !Array.isArray(record.pieces) ||
      record.pieces.length !== Object.keys(layout).length) return null;
  const pieces = [];
  for (const [slot, bounds] of Object.entries(layout)) {
    const layer = pieces.length;
    const piece = record.pieces[layer];
    if (piece?.slot !== slot || !animalNames.includes(piece.animal)) return null;
    const part = partForSlot(slot);
    pieces.push({slot, layer, part, animal: piece.animal, src: animalAsset(piece.animal, part),
      bounds: [...bounds]});
  }
  return {...record, pieces};
}

function upgradeAnimalDatabase(database, oldVersion) {
  // Append incremental oldVersion checks here. Preserve existing records.
  if (oldVersion < 1) {
    database.createObjectStore("animals", {keyPath: "id", autoIncrement: true});
  }
}

function createAnimalStore(name, storage = () => globalThis.indexedDB) {
  const databaseVersion = 1;

  function open() {
    return new Promise((resolve, reject) => {
      const request = storage().open(name, databaseVersion);
      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        reject(new Error("Animal database upgrade blocked"));
      };
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = event => {
        if (blocked) {
          request.transaction.abort();
          return;
        }
        upgradeAnimalDatabase(request.result, event.oldVersion);
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked) database.close();
        else resolve(database);
      };
    });
  }

  // Short-lived connections avoid stale handles after suspension or upgrades.
  async function run(mode, operation) {
    const database = await open();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = database.transaction("animals", mode);
        transaction.onabort = () => reject(transaction.error ?? new Error("Animal transaction aborted"));
        const request = operation(transaction.objectStore("animals"));
        transaction.oncomplete = () => resolve(request.result);
      });
    } finally {
      database.close();
    }
  }

  return {
    async init() {
      (await open()).close();
    },
    async save(creation) {
      const snapshot = {...animalSnapshot(creation), createdAt: new Date().toISOString()};
      const id = await run("readwrite", store => store.add(snapshot));
      return {...snapshot, id};
    },
    get: id => run("readonly", store => store.get(id)),
    getAll: () => run("readonly", store => store.getAll()),
    // Optional metadata on schema 1. No new store or index is needed.
    async setPosition(id, {x, y}) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError("Invalid position");
      await run("readwrite", store => {
        const request = store.get(id);
        request.onsuccess = () => {
          if (request.result) store.put({...request.result, position: {x, y}});
        };
        return request;
      });
    },
    delete: id => run("readwrite", store => store.delete(id)),
  };
}

const savedAnimals = createAnimalStore("animal-architect");
