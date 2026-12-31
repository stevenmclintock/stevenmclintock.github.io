"use strict";

function createPlayCamera(world, navigation) {
  let position = 0;
  let active = null;
  let frame;
  let listeners;

  const animals = createPlayAnimals(world, move, () => !!active);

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
    const {button, pointerId} = active;
    active = null;
    if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
  }

  function press(event) {
    if (animals.dragging || active || event.button !== 0) return;
    const button = event.currentTarget;
    const speed = Math.max(180, Math.min(360, world.clientWidth * .32));
    button.setPointerCapture(event.pointerId);
    active = {
      button, pointerId: event.pointerId, origin: position,
      velocity: speed * Number(button.dataset.direction), last: performance.now()
    };
    frame = requestAnimationFrame(tick);
  }

  function finish(event) {
    if (event.pointerId !== active?.pointerId) return;
    if (event.type === "pointerup") {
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
    for (const button of navigation.children) {
      button.addEventListener("pointerdown", press, options);
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        button.addEventListener(type, finish, options);
      }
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
