"use strict";

const groupLabels = {head: "Heads", body: "Bodies", leg: "Legs", tail: "Tails"};
const shortcutAnimals = {head: "tiger", body: "shark", leg: "macaw", tail: "monkey"};

const largeCarousel = matchMedia(
  "(orientation: landscape) and (min-height: 800px), (orientation: portrait) and (min-width: 768px)"
);

const chest = document.querySelector("#chest");
const tray = document.querySelector("#tray");
const partShortcuts = document.querySelector("#part-shortcuts");
const chestTitle = document.querySelector("#chest-title");
const carousel = document.querySelector("#carousel");
const carouselStatus = document.querySelector("#carousel-status");
const previousPiece = document.querySelector("#previous-piece");
const nextPiece = document.querySelector("#next-piece");
const previousPeek = document.querySelector("#previous-peek");
const nextPeek = document.querySelector("#next-peek");

const chests = new Map();
let openPart;
let pieceIndex = 0;
let pieceJiggle;
let pieceSlides = [];

let highlightedTile = null;

for (const part of trayKinds) {
  const tiles = animalNames.map(animal => {
    const tile = makeButton(pieceLabel(animal, part));
    const image = makeImage();
    image.loading = "lazy";
    image.src = animalAsset(animal, part);
    tile.className = "tile";
    tile.dataset.animal = animal;
    tile.dataset.part = part;
    tile.append(image);
    tile.setAttribute("aria-pressed", "false");
    tile.onclick = () => {
      if (tile === highlightedTile) placeTrayPiece(part, animal);
      else setHighlightedTile(tile);
    };
    tile.addEventListener("pointerdown", event => beginDrag(event, part, animal));
    return tile;
  });
  const shortcut = makeButton(groupLabels[part]);
  shortcut.title = "Open " + groupLabels[part].toLowerCase() + " chest";
  shortcut.setAttribute("aria-controls", "tray");
  const chestArt = document.createElement("span");
  chestArt.className = "small-chest-art";
  chestArt.setAttribute("aria-hidden", "true");
  const carving = document.createElement("span");
  carving.className = "chest-carving";
  carving.dataset.part = part;
  const carvingImage = makeImage();
  carvingImage.src = animalAsset(shortcutAnimals[part], part);
  carving.append(carvingImage);
  chestArt.append(carving);
  shortcut.append(chestArt);
  shortcut.onclick = () => {
    if (openPart !== part) showTrayPart(part);
  };
  partShortcuts.append(shortcut);
  chests.set(part, {tiles, shortcut});
}

function visiblePieceCount() {
  return largeCarousel.matches ? 3 : 1;
}

function showWorldHeads() {
  const animal = firstWorldAnimal(stage.dataset.scene ?? "jungle");
  setHighlightedTile(null);
  showTrayPart("head", animalNames.indexOf(animal));
}

function showTrayPart(part, index = 0, focusIndex = index) {
  const {tiles, shortcut} = chests.get(part);
  const count = visiblePieceCount();
  const start = wrapPieceIndex(index, tiles.length);
  const visibleTiles = Array.from({length: Math.min(count, tiles.length)}, (_, offset) =>
    tiles[wrapPieceIndex(start + offset, tiles.length)]);
  const focusWasInTray = tray.contains(document.activeElement);
  for (const slide of pieceSlides) slide.cancel();
  pieceSlides = [];
  pieceJiggle?.cancel();
  openPart = part;
  pieceIndex = start;
  if (tray.children.length !== visibleTiles.length || tray.firstElementChild !== visibleTiles[0]) {
    tray.replaceChildren(...visibleTiles);
  }
  if (!visibleTiles.includes(highlightedTile)) setHighlightedTile(null);
  chestTitle.textContent = groupLabels[part];

  showNeighbor(previousPeek, enteringPiece(tiles, count, -1));
  showNeighbor(nextPeek, enteringPiece(tiles, count, 1));
  configureTutorialTray();
  const browsingDisabled = String(previousPiece.disabled || tiles.length <= count);
  previousPiece.setAttribute("aria-disabled", browsingDisabled);
  nextPiece.setAttribute("aria-disabled", browsingDisabled);
  for (const entry of chests.values()) {
    entry.shortcut.setAttribute("aria-pressed", String(entry.shortcut === shortcut));
  }
  if (focusWasInTray) {
    const focusTile = tiles[wrapPieceIndex(focusIndex, tiles.length)];
    (visibleTiles.includes(focusTile) ? focusTile : visibleTiles[0]).focus({preventScroll: true});
  }
}

function showNeighbor(peek, tile) {
  if (!tile) {
    peek.replaceChildren();
    return;
  }
  const src = animalAsset(tile.dataset.animal, tile.dataset.part);
  if (peek.firstElementChild?.getAttribute("src") === src) return;
  const image = makeImage();
  image.setAttribute("src", src);
  peek.replaceChildren(image);
}

function wrapPieceIndex(index, length) {
  return (index % length + length) % length;
}

function enteringPiece(tiles, count, direction) {
  if (tiles.length <= count) return undefined;
  const offset = direction > 0 ? count : -1;
  return tiles[wrapPieceIndex(pieceIndex + offset, tiles.length)];
}

function browsePieces(direction) {
  const {tiles} = chests.get(openPart);
  const entering = enteringPiece(tiles, visiblePieceCount(), direction);
  if (!entering) return;
  showTrayPart(openPart, pieceIndex + direction);
  carouselStatus.textContent = entering.getAttribute("aria-label");
}

previousPiece.onclick = () => browsePieces(-1);
nextPiece.onclick = () => browsePieces(1);

largeCarousel.addEventListener("change", () => {
  const {tiles} = chests.get(openPart);
  const tile = highlightedTile ?? document.activeElement;
  const focusedIndex = tiles.indexOf(tile);
  const index = focusedIndex < 0 ? pieceIndex : focusedIndex;
  showTrayPart(openPart, index, index);
});

function setHighlightedTile(tile) {
  if (tile === highlightedTile) return;
  highlightedTile?.setAttribute("aria-pressed", "false");
  highlightedTile = tile;
  highlightedTile?.setAttribute("aria-pressed", "true");
  highlightTargets();
}

function suggestMatchingPiece() {
  const counts = new Map();
  const missingParts = new Set();
  for (const [key, {part}] of slots) {
    const animal = parts.get(key);
    if (animal) counts.set(animal, (counts.get(animal) ?? 0) + 1);
    else missingParts.add(part);
  }

  const [leader, runnerUp] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!leader || leader[1] === runnerUp?.[1]) return false;

  const [animal] = leader;
  const nextPart = trayKinds.find(part => missingParts.has(part));
  if (!nextPart) return false;

  const {tiles} = chests.get(nextPart);
  const index = tiles.findIndex(tile => tile.dataset.animal === animal);
  const windowChanged = openPart !== nextPart || pieceIndex !== index;
  showTrayPart(nextPart, index);
  const tile = tiles[index];
  setHighlightedTile(tile);
  if (reducedMotion.matches) return true;

  const jiggle = () => jigglePiece(tile);
  if (windowChanged) {
    const offset = matchMedia("(orientation: portrait)").matches ? "18% 0" : "0 18%";
    // Move the artwork while keeping the newly visible buttons ready for taps and drags.
    pieceSlides = Array.from(tray.children, ({firstElementChild}) => firstElementChild.animate([
      {translate: offset, opacity: .65},
      {translate: "0 0", opacity: 1},
    ], {duration: 220, easing: "ease-out"}));
    const [firstSlide] = pieceSlides;
    firstSlide.addEventListener("finish", () => {
      if (pieceSlides[0] !== firstSlide) return;
      pieceSlides = [];
      if (highlightedTile === tile && !reducedMotion.matches) jiggle();
    }, {once: true});
  } else {
    jiggle();
  }
  return true;
}

function jigglePiece(tile) {
  if (reducedMotion.matches) return;
  pieceJiggle?.cancel();
  pieceJiggle = tile.firstElementChild.animate([
    {transform: "none"},
    {transform: "rotate(-9deg) scale(1.09)"},
    {transform: "rotate(8deg) scale(1.13)"},
    {transform: "rotate(-4deg) scale(1.06)"},
    {transform: "none"},
  ], {duration: 750, iterations: 2, easing: "ease-in-out"});
}
