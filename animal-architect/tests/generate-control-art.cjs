// Run with Node, Playwright, Edge and sharp after changing world or animal art.
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const asset = name => path.join(root, "assets", name);

async function renderAnimal(page, scene, species) {
  await page.evaluate(async ({scene, species}) => {
    stage.dataset.scene = scene;
    parts.clear();
    if (species) for (const key of slots.keys()) parts.set(key, species);
    drawBoard();
    await Promise.all([...slots.values()].map(slot =>
      (species ? slot.image : slot.outlineImage).decode()));
  }, {scene, species});
  const image = await page.locator("#board").screenshot({omitBackground: true});
  return sharp(image).trim({threshold: 2}).png().toBuffer();
}

async function modeIcons(page) {
  const outline = await renderAnimal(page, "jungle");
  await sharp(outline).resize(256).webp({lossless: true}).toFile(asset("build-outline.webp"));

  const layers = [];
  // Perch the macaw above the tiger.
  for (const [scene, species, width, left, top, flip] of [
    ["clouds", "macaw", 153, 43, 0, true],
    ["jungle", "tiger", 245, 0, 53, false],
  ]) {
    const image = await renderAnimal(page, scene, species);
    const input = await sharp(image).resize(width).flop(flip).png().toBuffer();
    layers.push({input, left, top});
  }
  const group = await sharp({create: {width: 280, height: 280, channels: 4, background: "#0000"}})
    .composite(layers).png().toBuffer();
  await sharp(group).trim().webp({quality: 96}).toFile(asset("play-animals.webp"));
}

async function worldIcons(page) {
  // Keep landmarks visible in the circular crop.
  const focus = {farm: "left", dinosaur: "left", rainbow: "left", jungle: "left"};
  for (const scene of await page.evaluate(() => scenes)) {
    const silhouette = await renderAnimal(page, scene);
    const {data, info} = await sharp(silhouette).resize(188, 158, {fit: "inside"})
      .ensureAlpha().raw().toBuffer({resolveWithObject: true});
    const edge = Buffer.from(data);
    for (let i = 0; i < data.length; i += 4) {
      edge.fill(255, i, i + 3);
      data[i + 3] *= .52;
    }
    const shadow = await sharp(data, {raw: info}).png().toBuffer();
    const padded = await sharp(edge, {raw: info}).extend({top: 12, bottom: 12, left: 12, right: 12,
      background: "#fff0"}).png().toBuffer();
    // Keep the light edge outside the silhouette so scenery shows through it.
    const halo = await sharp(padded).blur(4)
      .composite([{input: padded, blend: "dest-out"}]).png().toBuffer();
    const left = Math.round((256 - info.width) / 2);
    const top = Math.round((256 - info.height) / 2) + 8;
    await sharp(asset(scene + ".webp")).resize(256, 256, {position: focus[scene] || "centre"})
      .composite([{input: halo, left: left - 12, top: top - 12}, {input: shadow, left, top}])
      .webp({quality: 92}).toFile(asset("scene-" + scene + ".webp"));
  }
}

async function generate() {
  const browser = await chromium.launch({channel: "msedge"});
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}, reducedMotion: "reduce"});
    await page.goto(pathToFileURL(path.join(root, "index.html")).href);
    await page.evaluate(() => welcome.close());
    await page.addStyleTag({content: `
      html, body, #stage { background: transparent !important; }
      #stage > :not(#board) { display: none !important; }
      #board { width: 792px; height: 600px; left: 50%; }
      #animal-outline { opacity: 1; }
    `});

    await modeIcons(page);
    if (!process.argv.includes("--modes-only")) await worldIcons(page);
  } finally {
    await browser.close();
  }
}

generate().catch(error => { console.error(error); process.exitCode = 1; });
