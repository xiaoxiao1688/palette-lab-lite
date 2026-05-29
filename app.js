const STORAGE_KEY = "palette-lab-state";

const baseColorInput = document.querySelector("#baseColor");
const modeInput = document.querySelector("#mode");
const generateBtn = document.querySelector("#generateBtn");
const themeBtn = document.querySelector("#themeBtn");
const paletteEl = document.querySelector("#palette");
const previewEl = document.querySelector("#preview");

let state = loadState();

baseColorInput.value = state.baseColor;
modeInput.value = state.mode;
document.body.classList.toggle("dark", state.dark);

generateBtn.addEventListener("click", () => {
  state.baseColor = baseColorInput.value;
  state.mode = modeInput.value;
  state.colors = buildPalette(state.baseColor, state.mode, state.colors);
  saveAndRender();
});

themeBtn.addEventListener("click", () => {
  state.dark = !state.dark;
  document.body.classList.toggle("dark", state.dark);
  saveAndRender();
});

function loadState() {
  const fallback = {
    baseColor: "#2f6f73",
    mode: "analogous",
    dark: false,
    colors: [],
  };

  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const merged = { ...fallback, ...stored };
    if (merged.colors.length === 0) merged.colors = buildPalette(merged.baseColor, merged.mode, []);
    return merged;
  } catch {
    fallback.colors = buildPalette(fallback.baseColor, fallback.mode, []);
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function saveAndRender() {
  saveState();
  render();
}

function buildPalette(baseHex, mode, previous) {
  const base = hexToHsl(baseHex);
  const offsets = {
    analogous: [-36, -16, 0, 18, 38],
    triad: [-120, -40, 0, 80, 120],
    mono: [0, 0, 0, 0, 0],
  }[mode];

  return offsets.map((offset, index) => {
    if (previous[index]?.locked) return previous[index];
    const hue = normalizeHue(base.h + offset);
    const saturation = mode === "mono"
      ? clamp(base.s + (index - 2) * 8, 20, 86)
      : clamp(base.s + (index % 2 === 0 ? 4 : -6), 24, 82);
    const lightness = mode === "mono"
      ? clamp(24 + index * 13, 18, 86)
      : clamp(base.l + (index - 2) * 7, 20, 82);
    return { hex: hslToHex(hue, saturation, lightness), locked: false };
  });
}

function render() {
  themeBtn.textContent = state.dark ? "Preview light" : "Preview dark";
  paletteEl.innerHTML = "";

  state.colors.forEach((color, index) => {
    const swatch = document.createElement("article");
    swatch.className = "swatch";
    swatch.style.background = color.hex;
    swatch.innerHTML = `
      <div class="swatch-info">
        <span class="hex">${color.hex.toUpperCase()}</span>
        <div class="swatch-buttons">
          <button data-action="copy">Copy</button>
          <button data-action="lock">${color.locked ? "Unlock" : "Lock"}</button>
        </div>
      </div>
    `;
    swatch.addEventListener("click", async (event) => {
      const action = event.target.dataset.action;
      if (action === "lock") {
        state.colors[index].locked = !state.colors[index].locked;
        saveAndRender();
      }
      if (action === "copy") {
        await navigator.clipboard.writeText(color.hex);
        event.target.textContent = "Copied";
        setTimeout(render, 700);
      }
    });
    paletteEl.appendChild(swatch);
  });

  const [surface, accent, text] = state.colors;
  previewEl.style.background = surface.hex;
  previewEl.style.color = readableText(surface.hex);
  previewEl.querySelector("button").style.background = accent.hex;
  previewEl.querySelector("button").style.borderColor = accent.hex;
  previewEl.querySelector("button").style.color = readableText(accent.hex);
  previewEl.querySelector("p:last-child").style.color = text.hex;
}

function hexToHsl(hex) {
  let r = parseInt(hex.slice(1, 3), 16) / 255;
  let g = parseInt(hex.slice(3, 5), 16) / 255;
  let b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    if (max === g) h = (b - r) / d + 2;
    if (max === b) h = (r - g) / d + 4;
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return `#${[r, g, b]
    .map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function readableText(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 145 ? "#17191c" : "#ffffff";
}

function normalizeHue(hue) {
  return ((hue % 360) + 360) % 360;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

render();
