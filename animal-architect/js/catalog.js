"use strict";

const collections = [
  [
    "Jungle",
    [
      "monkey",
      "elephant",
      "tiger",
      "lion"
    ]
  ],
  [
    "Farm",
    ["cow", "sheep", "pig", "chicken"]
  ],
  [
    "Ocean",
    [
      "dolphin",
      "shark",
      "sea-turtle",
      "crocodile"
    ]
  ],
  [
    "Arctic",
    ["polar-bear", "arctic-wolf", "arctic-reindeer", "arctic-fox"]
  ],
  [
    "Insects",
    [
      "bumblebee",
      "ladybug",
      "grasshopper",
      "praying-mantis"
    ]
  ],
  [
    "Birds",
    [
      "macaw",
      "toucan",
      "peacock",
      "flamingo"
    ]
  ],
  [
    "Dinosaurs",
    [
      "tyrannosaurus",
      "triceratops",
      "brachiosaurus",
      "velociraptor"
    ]
  ],
  [
    "Rainbow",
    ["unicorn", "dragon", "loch-ness-monster", "griffin"]
  ]
];
const trayKinds = ["head", "body", "tail", "leg"];
const animalNames = collections.flatMap(([, animals]) => animals);
const animalAsset = (animal, part) => "assets/animals/" + animal + "-" + part + ".png";
const worlds = {
  jungle: {label: "Jungle", outline: "monkey"},
  ocean: {label: "Ocean", outline: "dolphin", glide: true},
  clouds: {label: "Sky", outline: "macaw", glide: true},
  arctic: {label: "Arctic", outline: "polar-bear"},
  farm: {label: "Farmyard", outline: "cow"},
  insects: {label: "Insect pond", outline: "ladybug"},
  dinosaur: {label: "Dinosaur", outline: "velociraptor"},
  rainbow: {label: "Rainbow", outline: "unicorn"},
};
const scenes = Object.keys(worlds);
const worldAnimals = scene => collections.find(([, animals]) =>
  animals.includes(worlds[scene].outline))[1];
const firstWorldAnimal = scene => worldAnimals(scene)[0];
const sceneImage = scene => "assets/" + scene + ".jpg";
const sceneIcon = scene => "assets/scene-" + scene + ".svg";
