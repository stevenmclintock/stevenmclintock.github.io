"use strict";

// One unit is the height of the panorama. Its horizontal origin is the
// centre of the opening view. Y marks the feet, so leave room above for the head.
const playScale = 1.25;
const playBounds = {top: .18 * playScale, grass: .7, bottom: .975};

function populateField(records, persist) {
  const animals = [];
  let next = -.085;
  for (const record of records) {
    const animal = resolveSavedAnimal(record);
    if (!animal) continue;
    const {x, y} = record.position ?? {};
    // Keep older placements near the skyline in view without rewriting them.
    if (Number.isFinite(x) && Number.isFinite(y) && y >= .18 && y <= playBounds.bottom) {
      animal.position = {x, y: Math.max(playBounds.top, y)};
    } else {
      animal.position = {x: next, y: .745 + (animal.id * .618034 % 1) * .18};
      persist(animal);
    }
    next = Math.max(next, animal.position.x + .32 + (animal.id * .414214 % 1) * .075);
    animals.push(animal);
  }
  return animals;
}

function fieldSprite(animal) {
  const node = document.createElement("div");
  node.className = "resident";
  node.dataset.scene = animal.world;
  const group = document.createElement("div");
  group.className = "animal-layout";
  node.append(group);
  const targets = animal.pieces.map(piece => {
    const slot = document.createElement("span");
    slot.className = "slot " + piece.slot;
    slot.dataset.animal = piece.animal;
    slot.style.zIndex = piece.layer;
    setSlotBounds(slot, piece.bounds);
    const image = new Image();
    image.draggable = false;
    image.src = piece.src;
    slot.append(image);
    group.append(slot);
    return {image, part: piece.part, animal: piece.animal};
  });
  return {node, targets};
}

function createPlayAnimals(world, pan, navigating, startPan) {
  const visible = new Map();
  let animals = [];
  let offset = 0;
  let session, drag, frame;
  let pending = Promise.resolve();

  function persist({id, position}) {
    pending = pending.then(() => savedAnimals.setPosition(id, position)).catch(console.warn);
  }

  // Keep the moving animal out of the sorted index until release.
  function sortAnimals() {
    animals.sort((a, b) => a.position.x - b.position.x);
  }

  function render(distance = offset) {
    offset = distance;
    const height = world.clientHeight;
    const middle = world.clientWidth / 2;
    const range = middle + height * .3 * playScale;
    const min = (offset - range) / height;
    const max = (offset + range) / height;
    let low = 0, high = animals.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (animals[mid].position.x < min) low = mid + 1;
      else high = mid;
    }
    for (const [animal, sprite] of visible) {
      if (drag?.animal !== animal && (animal.position.x < min || animal.position.x > max)) {
        sprite.node.remove();
        visible.delete(animal);
      }
    }
    for (let i = low; i < animals.length && animals[i].position.x <= max; i++) {
      const animal = animals[i];
      let sprite = visible.get(animal);
      if (!sprite) {
        sprite = fieldSprite(animal);
        visible.set(animal, sprite);
        world.append(sprite.node);
      }
    }
    for (const [animal, {node}] of visible) {
      const {x, y} = animal.position;
      const left = middle + x * height - offset;
      const held = drag?.animal === animal;
      node.classList.toggle("held", held);
      node.style.zIndex = held ? 1001 : Math.round(y * 1000);
      node.classList.toggle("grounded", y >= playBounds.grass);
      node.style.width = height * playScale * (.28 + Math.max(0, y - playBounds.grass) * .42) + "px";
      node.style.transform = "translate(" + left + "px," + y * height + "px) translate(-50%, -86%)";
    }
  }

  function pick(x, y) {
    let nearest = Infinity;
    let chosen;
    const ordered = [...visible].reverse().sort(([a], [b]) => b.position.y - a.position.y);
    for (const [animal, {node, targets}] of ordered) {
      if (distanceToRegion(node.getBoundingClientRect(), x, y) > 30) continue;
      for (const target of targets) {
        const distance = placedPieceDistance(target, target.animal, x, y);
        if (distance === 0) return animal;
        if (distance < nearest) {
          nearest = distance;
          chosen = animal;
        }
      }
    }
    return chosen;
  }

  function press(event) {
    if (drag || navigating() || event.button !== 0) return;
    const animal = pick(event.clientX, event.clientY);
    if (!animal) return startPan(event);
    world.setPointerCapture(event.pointerId);
    animals.splice(animals.indexOf(animal), 1);
    drag = {animal, origin: animal.position, offset, pointerId: event.pointerId,
      x: event.clientX, y: event.clientY, last: performance.now(), speed: 0};
    render();
  }

  function scroll(now) {
    const step = drag.speed * Math.min(50, now - drag.last) / 1000;
    drag.last = now;
    drag.animal.position.x += step / world.clientHeight;
    pan(step);
    frame = requestAnimationFrame(scroll);
  }

  function move(event) {
    if (event.pointerId !== drag?.pointerId) return;
    const bounds = world.getBoundingClientRect();
    const {origin, animal} = drag;
    animal.position = {
      x: origin.x + (event.clientX - drag.x + offset - drag.offset) / bounds.height,
      y: Math.max(playBounds.top, Math.min(playBounds.bottom, origin.y + (event.clientY - drag.y) / bounds.height))
    };
    render();
    const edge = Math.min(90, bounds.width * .16);
    const speed = Math.max(-1, Math.min(1,
      Math.min(0, (event.clientX - bounds.left) / edge - 1) +
      Math.max(0, 1 - (bounds.right - event.clientX) / edge)));
    if (speed && !drag.speed) {
      drag.last = performance.now();
      frame = requestAnimationFrame(scroll);
    } else if (!speed) cancelAnimationFrame(frame);
    drag.speed = speed * 225;
  }

  function finish(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.pointerId)) return;
    cancelAnimationFrame(frame);
    const {animal, origin, pointerId} = drag;
    drag = null;
    if (world.hasPointerCapture(pointerId)) world.releasePointerCapture(pointerId);
    if (event?.type === "pointerup" && animal.position !== origin) persist(animal);
    else animal.position = origin;
    animals.push(animal);
    sortAnimals();
    render();
  }

  // Load during the transition so the camera and residents appear together.
  // IndexedDB returns records in increasing id order. Only new arrivals need placement.
  let lastArrival = 0;
  function prepare() {
    session = new AbortController();
    const {signal} = session;
    pending.then(() => savedAnimals.getAll()).then(records => {
      if (signal.aborted) return;
      animals = populateField(records, persist);
      // On reload even the newest animal may already have a saved position.
      const newest = animals.at(-1);
      sortAnimals();
      if (newest?.id > lastArrival && !drag && !navigating()) {
        lastArrival = newest.id;
        pan(newest.position.x * world.clientHeight - offset);
      } else render();
    }).catch(console.warn);
  }

  function start() {
    const {signal} = session;
    world.classList.add("exploring");
    world.addEventListener("pointerdown", press, {signal});
    world.addEventListener("pointermove", move, {signal});
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      world.addEventListener(type, finish, {signal});
    }
    window.addEventListener("blur", finish, {signal});
    window.addEventListener("pagehide", finish, {signal});
    document.addEventListener("visibilitychange", finish, {signal});
  }

  function stop() {
    finish();
    session.abort();
    world.classList.remove("exploring");
    for (const {node} of visible.values()) node.remove();
    visible.clear();
    animals = [];
  }

  return {prepare, start, stop, render, finish, get dragging() { return !!drag; }};
}
