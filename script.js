// ---------- 1. TEXT ON THE CARDS (edit this part yourself) ----------
// hem: hem width in mm for the small drawing, or null for no drawing.
// video: paste a tutorial link between the quotes, or leave it empty.
const HEM_STEPS = [
  "Fold the start of the edge over twice and sew a few stitches.",
  "Lift the foot and slide the folded edge into the curl.",
  "Lower the foot and sew slowly, feeding the edge in evenly."
];

const FEET = {
  "3-edge": {
    name: "3 mm narrow edge",
    purpose: "Rolls the fabric edge into a very narrow 3 mm hem, for thin fabric.",
    steps: HEM_STEPS,
    tip: "Not sure? Sew a test on a scrap first.",
    hem: 3,
    video: ""
  },
  "6-edge": {
    name: "6 mm wide edge",
    purpose: "Rolls the fabric edge into a wider 6 mm hem, for fabric like cotton.",
    steps: HEM_STEPS,
    tip: "Not sure? Sew a test on a scrap first.",
    hem: 6,
    video: ""
  },
  "3-lace": {
    name: "3 mm roll of lace",
    purpose: "[TO WRITE: what does this foot do?]",
    steps: ["[TO WRITE: step 1]", "[TO WRITE: step 2]", "[TO WRITE: step 3]"],
    tip: "Not sure? Sew a test on a scrap first.",
    hem: null,
    video: ""
  },
  "6-lace": {
    name: "6 mm roll of lace",
    purpose: "[TO WRITE: what does this foot do?]",
    steps: ["[TO WRITE: step 1]", "[TO WRITE: step 2]", "[TO WRITE: step 3]"],
    tip: "Not sure? Sew a test on a scrap first.",
    hem: null,
    video: ""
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

photoInput.addEventListener("change", () => {
  const file = photoInput.files[0];
  if (!file) return;
  const image = new Image();
  image.onload = () => {
    photo = image;
    const scale = canvas.width / Math.min(photo.width, photo.height);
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
  const size = canvas.width;
  const scale = (size / Math.min(photo.width, photo.height)) * view.zoom;
  const w = photo.width * scale;
  const h = photo.height * scale;
  // Never show an empty border around the photo
  view.x = Math.min(0, Math.max(size - w, view.x));
  view.y = Math.min(0, Math.max(size - h, view.y));
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(photo, view.x, view.y, w, h);
}

el("zoom").addEventListener("input", event => {
  const newZoom = Number(event.target.value);
  const ratio = newZoom / view.zoom;
  const middle = canvas.width / 2;
  view.x = middle - (middle - view.x) * ratio;
  view.y = middle - (middle - view.y) * ratio;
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
async function recognise() {
  const button = el("recognise-btn");
  button.disabled = true;
  button.textContent = "Looking...";
  el("message").textContent = "";
  try {
    const model = await loadModel();
    const predictions = await model.predict(canvas);
    predictions.sort((a, b) => b.probability - a.probability);
    showResult(predictions[0], predictions[1]);
  } catch (error) {
    console.error(error);
    el("message").textContent = "The model did not work. Check your connection and try again.";
  }
  button.disabled = false;
  button.textContent = "Recognise this foot";
}

const percent = p => (p.probability * 100).toFixed(0) + "%";

function showResult(first, second) {
  const foot = findFoot(first.className);
  el("foot-name").textContent = foot.name;
  el("match").textContent =
    `Match: ${percent(first)}. Second: ${findFoot(second.className).name}, ${percent(second)}.`;
  el("result-photo").src = canvas.toDataURL("image/jpeg");
  el("hem-drawing").innerHTML = foot.hem ? drawHem(foot.hem) : "";
  el("foot-purpose").textContent = foot.purpose;
  el("foot-steps").replaceChildren(...foot.steps.map(step => {
    const item = document.createElement("li");
    item.textContent = step;
    return item;
  }));
  el("foot-tip").textContent = foot.tip;
  el("foot-video").hidden = !foot.video;
  if (foot.video) el("foot-video").href = foot.video;
  show("result-screen");
}

// Small drawing of the hem: 6 mm is drawn twice as wide as 3 mm
function drawHem(mm) {
  const height = mm * 6;
  const top = 100 - height;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="Hem of ${mm} mm">
    <rect width="120" height="100" fill="#8fa9bd"/>
    <rect y="${top}" width="120" height="${height}" fill="#6c8aa1"/>
    <line x1="0" x2="120" y1="${top + 4}" y2="${top + 4}"
      stroke="#b3202c" stroke-width="2.5" stroke-dasharray="8 4"/>
    <text x="60" y="116" text-anchor="middle" font-size="14" fill="#2b2523">${mm} mm hem</text>
  </svg>`;
}

// ---------- 7. BUTTONS ----------
el("photo-btn").addEventListener("click", choosePhoto);
el("other-photo-btn").addEventListener("click", choosePhoto);
el("again-btn").addEventListener("click", choosePhoto);
el("recognise-btn").addEventListener("click", recognise);
loadModel(); // start loading in the background
