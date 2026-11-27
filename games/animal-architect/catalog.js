"use strict";

const collections = [
  [
    "Jungle",
    [
      "monkey",
      "elephant",
      "giraffe",
      "crocodile",
      "tiger"
    ]
  ],
  [
    "Ocean",
    [
      "dolphin",
      "shark",
      "sea-turtle",
      "octopus",
      "clownfish"
    ]
  ],
  [
    "Insects",
    [
      "bumblebee",
      "ladybug",
      "grasshopper",
      "butterfly",
      "stag-beetle"
    ]
  ],
  [
    "Birds",
    [
      "macaw",
      "toucan",
      "peacock",
      "flamingo",
      "barn-owl"
    ]
  ],
  [
    "Dinosaurs",
    [
      "tyrannosaurus",
      "triceratops",
      "stegosaurus",
      "brachiosaurus",
      "velociraptor"
    ]
  ]
];
const trayKinds = ["head", "body", "leg", "tail"];
const animalNames = collections.flatMap(([, animals]) => animals);
const animalAsset = (animal, part) => "assets/animals/" + animal + "-" + part + ".png";
