// ---------- 1. TEXT ON THE CARDS (edit this part yourself) ----------
// title: the picture with the stitched name.
// video: a tutorial link between the quotes, or leave it empty.
// \n in a tip starts a new line.
const STEPS = [
  "Fold the first 2 cm of the edge over twice and sew a few stitches.",
  "Stop with the needle down. Lift the foot and slide the fold into the curl.",
  "Lower the foot. Sew slowly and feed the edge in evenly."
];

const TIP_3MM = "Hem bunches up? Feed in a little less fabric.\nAlways test on a scrap first.";
const TIP_6MM = "Crossing a seam? Trim it first so it fits through the curl.\nAlways test on a scrap first.";

const FEET = {
  "3-lace": {
    name: "3 mm roll of lace presser foot",
    title: "assets/name-3-lace.svg",
    settings: {
      "Stitch": "Straight",
      "Stitch length": "1.5 to 2 mm",
      "Needle position": "Centre",
      "Needle size": "60/8 or 70/10"
    },
    steps: STEPS,
    tip: TIP_3MM,
    video: "https://www.youtube.com/watch?v=pxCwwFqzElM"
  },
  "6-lace": {
    name: "6 mm roll of lace presser foot",
    title: "assets/name-6-lace.svg",
    settings: {
      "Stitch": "Straight",
      "Stitch length": "2 to 2.5 mm",
      "Needle position": "Centre",
      "Needle size": "70/10 or 80/12"
    },
    steps: STEPS,
    tip: TIP_6MM,
    video: "https://www.youtube.com/watch?v=M-Ik4SXAYKw"
  },
  "3-edge": {
    name: "3 mm narrow edge presser foot",
    title: "assets/name-3-edge.svg",
    settings: {
      "Stitch": "Straight",
      "Stitch length": "2 to 2.2 mm",
      "Needle position": "On the inner fold",
      "Needle size": "70/10"
    },
    steps: STEPS,
    tip: TIP_3MM,
    video: "https://www.youtube.com/watch?v=4XP-Hd8fkJc"
  },
  "6-edge": {
    name: "6 mm wide edge presser foot",
    title: "assets/name-6-edge.svg",
    settings: {
      "Stitch": "Straight",
      "Stitch length": "2.5 to 3 mm",
      "Needle position": "1 to 2 mm inside the inner fold",
      "Needle size": "80/12 or 90/14"
    },
    steps: STEPS,
    tip: TIP_6MM,
    video: "https://www.youtube.com/watch?v=P271c9sYvco"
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
// The model only accepts squares. We cut a square out of the photo
// around the stitched frame, a bit bigger than the frame itself.
function cutSquare() {
  const scale = fillScale() * view.zoom;
  const w = photo.width * scale;
  const h = photo.height * scale;
  const side = Math.min(canvas.height * 0.885, w, h);
  // Centre of the frame, but never outside the photo
  const x = Math.min(Math.max((canvas.width - side) / 2, view.x), view.x + w - side);
  const y = Math.min(Math.max((canvas.height - side) / 2, view.y), view.y + h - side);

  const square = document.createElement("canvas");
  square.width = 640;
  square.height = 640;
  const squareCtx = square.getContext("2d");
  squareCtx.imageSmoothingQuality = "high";
  squareCtx.drawImage(
    photo,
    (x - view.x) / scale, (y - view.y) / scale, side / scale, side / scale,
    0, 0, 640, 640
  );
  return square;
}

async function recognise() {
  const button = el("recognise-btn");
  button.disabled = true;
  button.textContent = "Looking...";
  el("message").textContent = "";
  try {
    const model = await loadModel();
    const predictions = await model.predict(cutSquare());
    predictions.sort((a, b) => b.probability - a.probability);
    showResult(predictions);
  } catch (error) {
    console.error(error);
    el("message").textContent = "The model did not work. Check your connection and try again.";
  }
  button.disabled = false;
  button.textContent = "Recognise this presser foot";
}

// One row per foot: name, line and percentage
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

function showResult(predictions) {
  const foot = findFoot(predictions[0].className);
  el("foot-name").src = foot.title;
  el("foot-name").alt = foot.name;
  el("scores").replaceChildren(...predictions.map(scoreRow));
  el("result-photo").src = canvas.toDataURL("image/jpeg");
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

// ---------- 7. BUTTONS ----------
el("photo-btn").addEventListener("click", choosePhoto);
el("other-photo-btn").addEventListener("click", choosePhoto);
el("again-btn").addEventListener("click", choosePhoto);
el("recognise-btn").addEventListener("click", recognise);
loadModel(); // start loading in the background

// Wrong guess? Take a photo of the other side
el("other-side-btn").addEventListener("click", choosePhoto);

// Back to the start page
el("back-btn").addEventListener("click", () => show("start-screen"));


// Turn the photo a quarter to the right
el("rotate-btn").addEventListener("click", () => {
  // Very large photos are made a bit smaller, otherwise a phone can't turn them
  const shrink = Math.min(1, 3000 / Math.max(photo.width, photo.height));
  const w = Math.round(photo.width * shrink);
  const h = Math.round(photo.height * shrink);

  const turned = document.createElement("canvas");
  turned.width = h;
  turned.height = w;
  const turnedCtx = turned.getContext("2d");
  turnedCtx.translate(h, 0);
  turnedCtx.rotate(Math.PI / 2);
  turnedCtx.drawImage(photo, 0, 0, w, h);
  photo = turned;

  // Start again in the middle, without zoom
  const scale = fillScale();
  view = {
    x: (canvas.width - photo.width * scale) / 2,
    y: (canvas.height - photo.height * scale) / 2,
    zoom: 1
  };
  el("zoom").value = 1;
  drawPhoto();
});
