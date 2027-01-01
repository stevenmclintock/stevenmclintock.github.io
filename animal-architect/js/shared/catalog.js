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
      "orca"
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
      "american-robin",
      "bald-eagle"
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
    ["unicorn", "fantasy-pony", "cute-cat", "pink-poodle"]
  ],
  [
    "Stable",
    ["shire-horse", "arabian-horse", "american-quarter-horse", "appaloosa"]
  ]
];
const animalLabels = {
  "american-robin": "American robin",
  "shire-horse": "Shire Horse",
  "arabian-horse": "Arabian Horse",
  "american-quarter-horse": "American Quarter Horse",
  appaloosa: "Appaloosa",
};
const trayKinds = ["head", "body", "tail", "leg"];
const animalNames = collections.flatMap(([, animals]) => animals);
const animalAsset = (animal, part) => "assets/animals/" + animal + "-" + part + ".png";
const worlds = {
  jungle: {label: "Jungle", outline: "monkey"},
  ocean: {label: "Ocean", outline: "dolphin", fittedOutline: "orca", glide: true},
  clouds: {label: "Sky", outline: "macaw", fittedOutline: "bald-eagle", glide: true},
  arctic: {label: "Arctic", outline: "polar-bear"},
  farm: {label: "Farmyard", outline: "cow"},
  insects: {label: "Insect pond", outline: "ladybug"},
  dinosaur: {label: "Dinosaur", outline: "velociraptor"},
  rainbow: {label: "Rainbow", outline: "unicorn"},
  stable: {label: "Stable", outline: "shire-horse", matchCollectionOutline: true},
};
const scenes = Object.keys(worlds);
const worldAnimals = scene => collections.find(([, animals]) =>
  animals.includes(worlds[scene].outline))[1];
const firstWorldAnimal = scene => worldAnimals(scene)[0];
const sceneImage = scene => "assets/" + scene + ".webp";
const sceneIcon = scene => "assets/scene-" + scene + ".webp";
