"use strict";

const soundNotes = {
  return: [[380, 520, .09, .085, .07], [760, 920, .15, .07]],
  gallop: Array.from({length: 6}, () => [
    [355, 147, .10, .30, .085, "triangle"],
    [275, 106, .12, .24, .185, "triangle"],
  ]).flat(),
  glide: [[260, 400, .35, .045, .64], [330, 220, .42, .05, .62], [230, 310, .42, .04]],
  egg: [[610, 275, .13, .15, .09, "triangle"], [225, 570, .19, .17, .16, "triangle"], [175, 95, .14, .13]],
  lift: [[480, 720, .09]],
  snap: [[680, 340, .1]],
  finish: [
    [523.25, 523.25, .28, .035, .085],
    [659.25, 659.25, .30, .032, .085],
    [783.99, 783.99, .36, .028, .085],
    [1046.5, 1046.5, .44, .018],
  ],
};

let audio;
let effectsGain;

function prepareAudio() {
  if (muted || !window.AudioContext) return null;
  try {
    if (!audio) {
      audio = new AudioContext();
      effectsGain = audio.createGain();
      effectsGain.connect(audio.destination);
    }
    if (audio.state === "suspended" || audio.state === "interrupted") {
      void audio.resume().catch(() => {});
    }
    return audio;
  } catch {
    return null;
  }
}

function soundNote(context, from, to, duration, volume, start, type = "sine") {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + .019);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(effectsGain);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
  oscillator.start(start);
  oscillator.stop(start + duration);
  return oscillator;
}

function playSound(kind, delay = 0) {
  const context = prepareAudio();
  if (!context) return [];
  let start = context.currentTime + delay;
  return soundNotes[kind].map(([from, to, duration, peak = .14, interval = duration + .035, type]) => {
    const note = soundNote(context, from, to, duration, peak, start, type);
    start += interval;
    return note;
  });
}

const music = document.querySelector("#game-music");
const mute = document.querySelector("#mute");
const audioIcons = {on: "assets/audio-on.svg", off: "assets/audio-off.svg"};

let muted = readPreference("animal-architect-muted") === "true";

function startMusic() {
  if (muted || !music.paused) return;
  // Use the trusted gesture when Safari or another browser blocks autoplay.
  music.play().catch(() => {});
}

function updateMute() {
  mute.setAttribute("aria-pressed", String(muted));
  mute.title = muted ? "Unmute audio" : "Mute audio";
  mute.querySelector("img").src = muted ? audioIcons.off : audioIcons.on;
  if (effectsGain) effectsGain.gain.value = muted ? 0 : 1;
  if (muted) {
    music.pause();
  }
}

mute.onclick = () => {
  muted = !muted;
  savePreference("animal-architect-muted", String(muted));
  updateMute();
  if (!muted) startMusic();
};

stage.addEventListener("click", event => {
  if (!mute.contains(event.target)) startMusic();
}, true);
updateMute();
