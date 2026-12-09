/* ============================================================
   VALMORÉ — 3D intro
   The realistic Sovereign Tourbillon (js/watch3d.js) showing the
   real Kathmandu time, inside armillary rings and gold dust.
   Drag to rotate. "Enter Now" flies into the dial and opens the shop.
   ============================================================ */
import * as THREE from "three";
import { buildWatch, studioEnvironment, fontsReady } from "./watch3d.js";

const $ = id => document.getElementById(id);
const reveal = () => { $("loader").classList.add("is-done"); document.body.classList.add("ready"); };

/* ---------- Kathmandu clock + Enter button (work even without WebGL) ---------- */
const ktmFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const ktmParts = () => Object.fromEntries(ktmFmt.formatToParts(new Date()).map(p => [p.type, p.value]));
const updateClock = () => { const p = ktmParts(); $("clock").textContent = `${p.hour}:${p.minute}:${p.second}`; };
updateClock(); setInterval(updateClock, 1000);

let leaving = false, leaveStart = 0;
$("enterBtn").addEventListener("click", () => {
  if (leaving) return;
  leaving = true; leaveStart = performance.now();
  document.body.classList.add("leaving");
  setTimeout(() => { location.href = "shop.html"; }, 1700);
});

/* ---------- Renderer ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $("scene"), antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (e) {
  console.warn("WebGL unavailable, showing intro without 3D.", e);
  reveal();
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.environment = studioEnvironment(renderer);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

/* ---------- Armillary rings ---------- */
const orbit = new THREE.Group(); scene.add(orbit);
const ringMat = new THREE.MeshPhysicalMaterial({ color: "#e8c887", metalness: 1, roughness: 0.18, clearcoat: 0.4 });
const pearlMat = new THREE.MeshPhysicalMaterial({ color: "#f4d79a", metalness: 1, roughness: 0.08 });
const rings = [3.0, 3.45, 3.9].map((r, i) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 10, 320), ringMat);
  ring.rotation.set(Math.PI / 2 + (i - 1) * 0.45, i * 0.6, 0);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), pearlMat);
  pearl.position.x = r; ring.add(pearl);
  orbit.add(ring);
  return ring;
});

/* ---------- Gold dust ---------- */
function dotTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,240,200,1)"); gr.addColorStop(0.3, "rgba(232,207,148,.6)"); gr.addColorStop(1, "rgba(232,207,148,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const DUST = 1100, dustPos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) {
  const r = 3.5 + Math.random() * 11, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
  dustPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
  dustPos[i * 3 + 1] = r * Math.cos(ph);
  dustPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 2;
}
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
  size: 0.07, map: dotTexture(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
}));
scene.add(dust);

/* ---------- Layout: watch right of the text on desktop, above it on mobile ---------- */
let baseZ = 15;
function layout() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (w > 860) { camera.setViewOffset(w, h, -w * 0.2, 0, w, h); baseZ = 15; }
  else { camera.setViewOffset(w, h, 0, h * 0.27, w, h); baseZ = 23; }
  if (!leaving) camera.position.z = baseZ;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", layout);
layout();

/* ---------- Interaction ---------- */
let dragging = false, lastX = 0, lastY = 0, dragY = 0, dragX = 0, mouseX = 0, mouseY = 0;
const canvas = renderer.domElement;
canvas.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointerup", e => { dragging = false; canvas.releasePointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", e => {
  mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  if (!dragging) return;
  dragY += (e.clientX - lastX) * 0.01;
  dragX = THREE.MathUtils.clamp(dragX + (e.clientY - lastY) * 0.006, -0.9, 0.9);
  lastX = e.clientX; lastY = e.clientY;
});

/* ---------- Animate ---------- */
const ease = t => 1 - Math.pow(1 - t, 3);
let watch = null, start = 0;

function frame(now) {
  const t = now / 1000, intro = ease(Math.min((now - start) / 2600, 1));
  const p = ktmParts(), ms = (Date.now() % 1000) / 1000;
  watch.setTime(+p.hour, +p.minute, +p.second + ms);
  watch.update(t);

  if (!dragging) { dragY *= 0.96; dragX *= 0.96; }
  const swayY = Math.sin(t * 0.35) * 0.38 + mouseX * 0.18 - 0.25;
  const swayX = Math.sin(t * 0.27) * 0.08 + mouseY * 0.1 + 0.08;
  const settle = leaving ? Math.max(0, 1 - (now - leaveStart) / 900) : 1;
  const g = watch.group;
  g.rotation.y = ((1 - intro) * -1.6 + swayY + dragY) * settle;
  g.rotation.x = (swayX + dragX) * settle;
  g.rotation.z = (1 - intro) * 0.4;
  g.scale.setScalar(0.6 + 0.4 * intro);
  g.position.y = Math.sin(t * 0.8) * 0.07;

  rings.forEach((r, i) => { r.rotation.z += 0.0012 * (i % 2 ? -1 : 1) * (i + 1); });
  orbit.rotation.y = Math.sin(t * 0.1) * 0.3;
  orbit.scale.setScalar(0.85 + 0.15 * intro);
  dust.rotation.y = t * 0.02;
  dust.position.y = Math.sin(t * 0.2) * 0.2;

  if (leaving) camera.position.z = baseZ - (baseZ - 2.6) * ease(Math.min((now - leaveStart) / 1600, 1));

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ---------- Start once fonts are ready (crisp dial printing) ---------- */
fontsReady().then(() => {
  watch = buildWatch(PRODUCTS[0].r3d, { renderer, strapLength: 3.4 }); // Sovereign Tourbillon (js/products.js)
  scene.add(watch.group);
  start = performance.now();
  requestAnimationFrame(t => { frame(t); setTimeout(reveal, 300); });
});
