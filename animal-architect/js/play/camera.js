"use strict";

function createPlayCamera(world, navigation) {
  let position = 0;
  let active = null;
  let frame;
  let listeners;

  const animals = createPlayAnimals(world, move, () => !!active, startPan);

  let height = world.clientHeight;
  new ResizeObserver(() => {
    animals.finish();
    if (height) position *= world.clientHeight / height;
    height = world.clientHeight;
    move(0);
  }).observe(world);

  function move(distance) {
    position += distance;
    animals.render(position);
    world.style.setProperty("--play-offset", position + "px");
  }

  function advance(now) {
    // Limit jumps after a slow frame.
    const elapsed = Math.min(50, Math.max(0, now - active.last));
    move(active.velocity * elapsed / 1000);
    active.last = now;
  }

  function tick() {
    advance(performance.now());
    frame = requestAnimationFrame(tick);
  }

  function cancel() {
    if (!active) return;
    cancelAnimationFrame(frame);
    const {target, pointerId} = active;
    active = null;
    if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
  }

  function startPan(event) {
    world.setPointerCapture(event.pointerId);
    active = {target: world, pointerId: event.pointerId, x: event.clientX};
  }

  function pan(event) {
    if (active?.target !== world || active.pointerId !== event.pointerId) return;
    const distance = active.x - event.clientX;
    active.x = event.clientX;
    if (distance) move(distance);
  }

  function press(event) {
    if (animals.dragging || active || event.button !== 0) return;
    const button = event.currentTarget;
    const speed = Math.max(216, Math.min(432, world.clientWidth * .384));
    button.setPointerCapture(event.pointerId);
    active = {
      target: button, pointerId: event.pointerId, origin: position,
      velocity: speed * Number(button.dataset.direction), last: performance.now()
    };
    move(Math.sign(active.velocity) * 4);
    frame = requestAnimationFrame(tick);
  }

  function finish(event) {
    if (event.pointerId !== active?.pointerId) return;
    if (event.type === "pointerup" && active.target === world) {
      pan(event);
    } else if (event.type === "pointerup") {
      advance(performance.now());
      // A tap can end before the first frame. Finish its small step now,
      // without any momentum after release or extra travel on cancellation.
      const remaining = 18 - Math.abs(position - active.origin);
      if (remaining > 0) move(Math.sign(active.velocity) * remaining);
    }
    cancel();
  }

  function start() {
    animals.start();
    listeners = new AbortController();
    const options = {signal: listeners.signal};
    world.addEventListener("pointermove", pan, options);
    for (const target of [world, ...navigation.children]) {
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        target.addEventListener(type, finish, options);
      }
    }
    for (const button of navigation.children) {
      button.addEventListener("pointerdown", press, options);
      button.addEventListener("contextmenu", event => event.preventDefault(), options);
      button.addEventListener("click", event => {
        // Keyboard and assistive activation have no pointer travel.
        if (!event.detail && !animals.dragging && !active) move(Number(button.dataset.direction) * 48);
      }, options);
    }
    window.addEventListener("blur", cancel, options);
    window.addEventListener("pagehide", cancel, options);
    document.addEventListener("visibilitychange", cancel, options);
    navigation.hidden = false;
  }

  function stop() {
    cancel();
    animals.stop();
    listeners.abort();
    navigation.hidden = true;
  }

  return {prepare: animals.prepare, start, stop};
}
