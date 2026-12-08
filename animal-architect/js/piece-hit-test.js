"use strict";

const minimumPieceTarget = 48;
const pieceTouchPadding = 12;
const pieceMaskBytes = new Map();
const clipPaths = new Map();
const clipContext = document.createElement("canvas").getContext("2d");

function fittedSpriteBounds(sprite, box = sprite.getBoundingClientRect()) {
  const aspect = sprite.naturalWidth / sprite.naturalHeight || 1;
  const width = Math.min(box.width, box.height * aspect);
  const height = Math.min(box.height, box.width / aspect);
  const left = box.left + (box.width - width) / 2;
  const top = box.top + (box.height - height) / 2;
  return {left, top, width, height, right: left + width, bottom: top + height};
}

function pieceClip(image) {
  const clip = getComputedStyle(image).clipPath;
  // Board artwork uses percentage polygons relative to the image element.
  if (!clip.startsWith("polygon(")) return null;
  if (!clipPaths.has(clip)) {
    const path = new Path2D();
    clip.slice(8, -1).split(",").forEach((point, index) => {
      const [x, y] = point.trim().split(/\s+/).map(parseFloat);
      if (index === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.closePath();
    clipPaths.set(clip, path);
  }
  return clipPaths.get(clip);
}

function placedPieceDistance(slot, animal, x, y) {
  const {image, part} = slot;
  const box = image.getBoundingClientRect();
  const sprite = fittedSpriteBounds(image, box);
  if (!sprite.width || !sprite.height) return Infinity;
  const key = animal + "-" + part;
  if (!pieceMaskBytes.has(key)) pieceMaskBytes.set(key, atob(pieceMasks[key] ?? ""));
  const mask = pieceMaskBytes.get(key);
  if (!mask) {
    const distance = distanceToRegion(sprite, x, y);
    return distance <= pieceTouchPadding ? distance : Infinity;
  }

  const clip = pieceClip(image);
  const insideClip = (px, py) => !clip || clipContext.isPointInPath(clip,
    (px - box.left) / box.width * 100, (py - box.top) / box.height * 100);
  const pointerInsideClip = insideClip(x, y);
  const cellWidth = sprite.width / pieceMaskSize;
  const cellHeight = sprite.height / pieceMaskSize;
  let nearest = Infinity;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let index = 0; index < pieceMaskSize ** 2; index++) {
    if (!(mask.charCodeAt(index >> 3) & (1 << (index % 8)))) continue;
    const cellLeft = sprite.left + (index % pieceMaskSize) * cellWidth;
    const cellTop = sprite.top + Math.floor(index / pieceMaskSize) * cellHeight;
    const centerX = cellLeft + cellWidth / 2;
    const centerY = cellTop + cellHeight / 2;
    if (!insideClip(centerX, centerY)) continue;
    const cellRight = cellLeft + cellWidth;
    const cellBottom = cellTop + cellHeight;
    const distance = distanceToRegion({left: cellLeft, top: cellTop, right: cellRight, bottom: cellBottom}, x, y);
    if (distance === 0 && pointerInsideClip) return 0;
    nearest = Math.min(nearest, distance || Math.hypot(centerX - x, centerY - y));
    left = Math.min(left, cellLeft);
    right = Math.max(right, cellRight);
    top = Math.min(top, cellTop);
    bottom = Math.max(bottom, cellBottom);
  }
  // Give thin artwork at least 48 px across its narrow axis, without
  // treating the empty corners of a large sprite as part of the artwork.
  const padX = Math.max(pieceTouchPadding, (minimumPieceTarget - (right - left)) / 2);
  const padY = Math.max(pieceTouchPadding, (minimumPieceTarget - (bottom - top)) / 2);
  const withinTarget = x >= left - padX && x <= right + padX &&
    y >= top - padY && y <= bottom + padY;
  return withinTarget && nearest <= Math.hypot(padX, padY) ? nearest : Infinity;
}

function placedPieceAt(x, y) {
  let nearest = Infinity;
  let selected = null;
  // Slots are inserted in paint order. Keep the upper piece on equal hits.
  for (const [key, slot] of [...slots].reverse()) {
    const animal = parts.get(key);
    if (!animal) continue;
    const distance = placedPieceDistance(slot, animal, x, y);
    if (distance < nearest) {
      if (distance === 0) return key;
      nearest = distance;
      selected = key;
    }
  }
  return selected;
}
