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
let cornerColour = "#cccccc"; // fills the empty corners of a rotated photo

// x and y: the point of the photo that is in the middle of the frame
// turns: number of quarter turns, tilt: degrees from the slider
let view = { x: 0, y: 0, zoom: 1, turns: 0, tilt: 0 };

function choosePhoto() {
  photoInput.value = ""; // makes it possible to pick the same photo twice
  photoInput.click();
}

// Puts the photo back in the middle, straight and without zoom
function resetView(turns) {
  view = { x: photo.width / 2, y: photo.height / 2, zoom: 1, turns: turns, tilt: 0 };
  el("zoom").value = 1;
  el("tilt").value = 0;
}

// The average colour along the edge of the photo
function edgeColour() {
  const small = document.createElement("canvas");
  small.width = 16;
  small.height = 16;
  const smallCtx = small.getContext("2d");
  smallCtx.drawImage(photo, 0, 0, 16, 16);
  const data = smallCtx.getImageData(0, 0, 16, 16).data;
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (x > 0 && x < 15 && y > 0 && y < 15) continue; // only the edge
      const i = (y * 16 + x) * 4;
      sum[0] += data[i];
      sum[1] += data[i + 1];
      sum[2] += data[i + 2];
      count++;
    }
  }
  return `rgb(${sum.map(value => Math.round(value / count)).join(",")})`;
}

photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;
  const image = new Image();
  image.onload = () => {
    photo = image;
    cornerColour = edgeColour();
    resetView(0);
    show("frame-screen");
    drawPhoto();
  };
  image.onerror = () => {
    el("message").textContent = "This photo cannot be opened. Try a JPG or PNG.";
  };
  image.src = URL.createObjectURL(file);
});

// ---------- 5. MOVE, ZOOM AND ROTATE ----------
// The size of the frame, seen from the photo: after a quarter turn
// width and height change places
function frameSize() {
  return view.turns % 2 === 0
    ? { width: canvas.width, height: canvas.height }
    : { width: canvas.height, height: canvas.width };
}

function currentScale() {
  const frame = frameSize();
  return Math.max(frame.width / photo.width, frame.height / photo.height) * view.zoom;
}

function currentAngle() {
  return (view.turns * 90 + view.tilt) * Math.PI / 180;
}

const between = (value, low, high) => Math.min(Math.max(value, low), high);

// Draws the photo on a canvas, with the chosen point in the middle
function paint(target, width, height, scale) {
  target.imageSmoothingQuality = "high";
  target.fillStyle = cornerColour;
  target.fillRect(0, 0, width, height);
  target.save();
  target.translate(width / 2, height / 2);
  target.rotate(currentAngle());
  target.scale(scale, scale);
  target.drawImage(photo, -view.x, -view.y);
  target.restore();
}

function drawPhoto() {
  const scale = currentScale();
  const frame = frameSize();
  // Don't drag the photo out of the frame
  const roomX = Math.max(0, (photo.width - frame.width / scale) / 2);
  const roomY = Math.max(0, (photo.height - frame.height / scale) / 2);
  view.x = between(view.x, photo.width / 2 - roomX, photo.width / 2 + roomX);
  view.y = between(view.y, photo.height / 2 - roomY, photo.height / 2 + roomY);
  paint(ctx, canvas.width, canvas.height, scale);
}

el("zoom").addEventListener("input", event => {
  view.zoom = Number(event.target.value);
  drawPhoto();
});

el("tilt").addEventListener("input", event => {
  view.tilt = Number(event.target.value);
  drawPhoto();
});

// Turn the photo a quarter to the right
el("rotate-btn").addEventListener("click", () => {
  resetView((view.turns + 1) % 4);
  drawPhoto();
});

let last = null;
canvas.addEventListener("pointerdown", event => {
  last = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (!last) return;
  const factor = canvas.width / canvas.clientWidth / currentScale();
  const dx = (event.clientX - last.x) * factor;
  const dy = (event.clientY - last.y) * factor;
  // Translate the movement of your finger to the rotated photo
  const angle = currentAngle();
  view.x -= dx * Math.cos(angle) + dy * Math.sin(angle);
  view.y -= dy * Math.cos(angle) - dx * Math.sin(angle);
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
  const scale = currentScale();
  const side = Math.min(canvas.height * 0.885, photo.width * scale, photo.height * scale);
  const square = document.createElement("canvas");
  square.width = 640;
  square.height = 640;
  paint(square.getContext("2d"), 640, 640, scale * 640 / side);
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
el("other-side-btn").addEventListener("click", choosePhoto);
el("again-btn").addEventListener("click", choosePhoto);
el("recognise-btn").addEventListener("click", recognise);
el("back-btn").addEventListener("click", () => show("start-screen"));
loadModel(); // start loading in the background
