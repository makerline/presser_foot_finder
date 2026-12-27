// ---------- 1. TEXT ON THE CARDS (edit this part yourself) ----------
// hem: hem width in mm, round: true for a round hem, false for a flat hem.
// video: a tutorial link between the quotes, or leave it empty.
const STEPS = [
  "Fold the first 2 cm of the edge over twice and sew a few stitches.",
  "Stop with the needle down. Lift the foot and slide the fold into the curl.",
  "Lower the foot. Sew slowly and feed the edge in evenly."
];

const SETTINGS_3MM = {
  "Stitch": "Straight",
  "Stitch length": "2",
  "Needle position": "Centre",
  "Needle size": "70/10 or 75/11"
};

const SETTINGS_6MM = {
  "Stitch": "Straight",
  "Stitch length": "2.5",
  "Needle position": "Centre",
  "Needle size": "90/14"
};

const TIP_3MM = "Hem bunches up? Feed in a little less fabric. Always test on a scrap first.";
const TIP_6MM = "Crossing a seam? Trim it first so it fits through the curl. Always test on a scrap first.";

const VIDEO_3MM = "https://madamsew.com/blogs/sewing-blog/get-the-perfect-rolled-hems-with-the-narrow-hemmer-feet";
const VIDEO_6MM = "https://nationalsewingcircle.com/video/using-a-rolled-hem-foot-031154";

const FEET = {
  "3-edge": {
    name: "3 mm narrow edge",
    purpose: "Folds the fabric edge into a narrow, flat hem. For thin fabric like chiffon or silk.",
    settings: SETTINGS_3MM,
    steps: STEPS,
    tip: TIP_3MM,
    hem: 3,
    round: false,
    video: VIDEO_3MM
  },
  "6-edge": {
    name: "6 mm wide edge",
    purpose: "Folds the fabric edge into a wider, flat hem. For medium fabric like cotton.",
    settings: SETTINGS_6MM,
    steps: STEPS,
    tip: TIP_6MM,
    hem: 6,
    round: false,
    video: VIDEO_6MM
  },
  "3-lace": {
    name: "3 mm roll of lace",
    purpose: "Rolls the fabric edge into a narrow, round hem. For thin fabric like chiffon or silk.",
    settings: SETTINGS_3MM,
    steps: STEPS,
    tip: TIP_3MM,
    hem: 3,
    round: true,
    video: VIDEO_3MM
  },
  "6-lace": {
    name: "6 mm roll of lace",
    purpose: "Rolls the fabric edge into a wider, round hem. For medium fabric like cotton.",
    settings: SETTINGS_6MM,
    steps: STEPS,
    tip: TIP_6MM,
    hem: 6,
    round: true,
    video: VIDEO_6MM
  }
};

// Links a class name from the model to a card. Teachable Machine
// shortens the names, e.g. "3 mm roll of..." becomes "3-lace".
function findFoot(className) {
  const text = className.toLowerCase();
  const size = text.includes("6") ? "6" : "3";
  const type = text.includes("roll") ? "lace" : "edge";
  return FEET[size + "-" + type];
}

// ---------- 2. SCREENS ----------
const el = id => document.getElementById(id);
const screens = ["start-screen", "frame-screen", "result-screen"];

function show(screenId) {
  screens.forEach(id => { el(id).hidden = id !== screenId; });
  el("message").textContent = "";
  window.scrollTo(0, 0);
}

// Makes a new element with a class and text
function make(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

// ---------- 3. LOAD THE MODEL ----------
const MODEL_URL = "./model/";
let modelPromise = null;

function loadModel() {
  if (!modelPromise) {
    modelPromise = tmImage.load(MODEL_URL + "model.json", MODEL_URL + "metadata.json");
    modelPromise.catch(error => {
      console.error("Model could not be loaded:", error);
      modelPromise = null; // so the next click tries again
    });
  }
  return modelPromise;
}

// ---------- 4. CHOOSE A PHOTO ----------
const photoInput = el("photo-input");
const canvas = el("photo-canvas");
const ctx = canvas.getContext("2d");
let photo = null;
let view = { x: 0, y: 0, zoom: 1 };

function choosePhoto() {
  photoInput.value = ""; // makes it possible to pick the same photo twice
  photoInput.click();
}

// The scale at which the photo exactly fills the rectangle
function fillScale() {
  return Math.max(canvas.width / photo.width, canvas.height / photo.height);
}

photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;
  const image = new Image();
  image.onload = () => {
    photo = image;
    const scale = fillScale();
    view = {
      x: (canvas.width - photo.width * scale) / 2,
      y: (canvas.height - photo.height * scale) / 2,
      zoom: 1
    };
    el("zoom").value = 1;
    show("frame-screen");
    drawPhoto();
  };
  image.onerror = () => {
    el("message").textContent = "This photo cannot be opened. Try a JPG or PNG.";
  };
  image.src = URL.createObjectURL(file);
});

// ---------- 5. MOVE AND ZOOM ----------
function drawPhoto() {
  const scale = fillScale() * view.zoom;
  const w = photo.width * scale;
  const h = photo.height * scale;
  // Never show an empty border around the photo
  view.x = Math.min(0, Math.max(canvas.width - w, view.x));
  view.y = Math.min(0, Math.max(canvas.height - h, view.y));
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, view.x, view.y, w, h);
}

el("zoom").addEventListener("input", event => {
  const newZoom = Number(event.target.value);
  const ratio = newZoom / view.zoom;
  const middleX = canvas.width / 2;
  const middleY = canvas.height / 2;
  view.x = middleX - (middleX - view.x) * ratio;
  view.y = middleY - (middleY - view.y) * ratio;
  view.zoom = newZoom;
  drawPhoto();
});

let last = null;
canvas.addEventListener("pointerdown", event => {
  last = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (!last) return;
  const factor = canvas.width / canvas.clientWidth;
  view.x += (event.clientX - last.x) * factor;
  view.y += (event.clientY - last.y) * factor;
  last = { x: event.clientX, y: event.clientY };
  drawPhoto();
});
["pointerup", "pointercancel"].forEach(name =>
  canvas.addEventListener(name, () => { last = null; })
);

// ---------- 6. RECOGNISE ----------
// The model only accepts squares, so we cut out the square
// in the middle of the photo, around the stitched frame.
function cutSquare() {
  const size = canvas.width;
  const square = document.createElement("canvas");
  square.width = 640;
  square.height = 640;
  const squareCtx = square.getContext("2d");
  squareCtx.imageSmoothingQuality = "high";
  squareCtx.drawImage(canvas, 0, (canvas.height - size) / 2, size, size, 0, 0, 640, 640);
  return square;
}

async function recognise() {
  const button = el("recognise-btn");
  button.disabled = true;
  button.textContent = "Looking...";
  el("message").textContent = "";
  try {
    const model = await loadModel();
    const square = cutSquare();
    const predictions = await model.predict(square);
    predictions.sort((a, b) => b.probability - a.probability);
    showResult(predictions, square);
  } catch (error) {
    console.error(error);
    el("message").textContent = "The model did not work. Check your connection and try again.";
  }
  button.disabled = false;
  button.textContent = "Recognise this foot";
}

// One row per foot: name, bar and percentage
function scoreRow(prediction, index) {
  const percent = (prediction.probability * 100).toFixed(0) + "%";
  const row = make("div", index === 0 ? "score best" : "score");
  const track = make("div", "track");
  const bar = make("div", "bar");
  bar.style.width = percent;
  track.append(bar);
  row.append(
    make("span", "", findFoot(prediction.className).name),
    track,
    make("span", "number", percent)
  );
  return row;
}

function showResult(predictions, square) {
  const foot = findFoot(predictions[0].className);
  el("foot-name").textContent = foot.name;
  el("scores").replaceChildren(...predictions.map(scoreRow));
  el("result-photo").src = square.toDataURL("image/jpeg");
  el("hem-drawing").innerHTML = drawHem(foot.hem, foot.round);
  el("foot-purpose").textContent = foot.purpose;
  el("foot-settings").replaceChildren(
    ...Object.entries(foot.settings).flatMap(([label, value]) =>
      [make("dt", "", label), make("dd", "", value)])
  );
  el("foot-steps").replaceChildren(...foot.steps.map(step => make("li", "", step)));
  el("foot-tip").textContent = foot.tip;
  el("foot-video").hidden = !foot.video;
  if (foot.video) el("foot-video").href = foot.video;
  show("result-screen");
}

// Small drawing of the hem: 6 mm is twice as wide as 3 mm,
// and a round hem gets a highlight so it looks like a tube.
function drawHem(mm, round) {
  const height = mm * 6;
  const top = 100 - height;
  const shape = round ? "round" : "flat";
  const stitchY = round ? top + 1 : top + 4;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${mm} mm ${shape} hem">
    <defs>
      <linearGradient id="tube" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#4f6c82"/>
        <stop offset="0.45" stop-color="#c3d3df"/>
        <stop offset="1" stop-color="#4f6c82"/>
      </linearGradient>
    </defs>
    <rect width="120" height="${round ? top + 2 : 100}" fill="#8fa9bd"/>
    <rect y="${top}" width="120" height="${height}" fill="${round ? "url(#tube)" : "#6c8aa1"}"/>
    <line x1="0" x2="120" y1="${stitchY}" y2="${stitchY}"
      stroke="#b3202c" stroke-width="2.5" stroke-dasharray="8 4"/>
    <text x="60" y="116" text-anchor="middle" font-size="14" fill="#2b2523">${mm} mm ${shape} hem</text>
  </svg>`;
}

// ---------- 7. BUTTONS ----------
el("photo-btn").addEventListener("click", choosePhoto);
el("other-photo-btn").addEventListener("click", choosePhoto);
el("again-btn").addEventListener("click", choosePhoto);
el("recognise-btn").addEventListener("click", recognise);
loadModel(); // start loading in the background
