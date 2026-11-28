"use strict";

const collections = [
  [
    "Jungle",
    [
      "monkey",
      "elephant",
      "giraffe",
      "crocodile",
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
      "octopus",
      "clownfish",
      "seahorse"
    ]
  ],
  [
    "Arctic",
    ["polar-bear"]
  ],
  [
    "Insects",
    [
      "bumblebee",
      "ladybug",
      "grasshopper",
      "butterfly",
      "stag-beetle",
      "praying-mantis"
    ]
  ],
  [
    "Birds",
    [
      "macaw",
      "toucan",
      "peacock",
      "flamingo",
      "barn-owl",
      "kingfisher"
    ]
  ],
  [
    "Dinosaurs",
    [
      "tyrannosaurus",
      "triceratops",
      "stegosaurus",
      "brachiosaurus",
      "velociraptor",
      "ankylosaurus"
    ]
  ]
];
const trayKinds = ["head", "body", "tail", "leg"];
const animalNames = collections.flatMap(([, animals]) => animals);
const omittedParts = {clownfish: ["leg"]};
const animalsForPart = part => animalNames.filter(animal => !omittedParts[animal]?.includes(part));
const animalAsset = (animal, part) => "assets/animals/" + animal + "-" + part + ".png";
const scenes = ["jungle", "ocean", "clouds", "arctic", "farm"];
const sceneImage = scene => "assets/" + scene + ".jpg";
const sceneIcon = scene => "assets/scene-" + scene + ".svg";
