"use strict";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const stage = document.querySelector("#stage");

const announcement = document.querySelector("#announcement");

function pieceLabel(animal, part) {
  const name = animal === "loch-ness-monster" ? "Loch Ness monster" : animal.replaceAll("-", " ");
  return name + " " + part;
}

function makeImage() {
  const image = new Image();
  image.alt = "";
  image.draggable = false;
  return image;
}

function makeButton(label) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.title = label.charAt(0).toUpperCase() + label.slice(1);
  return button;
}

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    try { sessionStorage.setItem(key, value); } catch {}
  }
}
