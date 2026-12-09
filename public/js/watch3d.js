/* ============================================================
   VALMORÉ — realistic 3D watch engine (three.js)
   - Studio HDR environment made of soft-box light panels, so
     polished metal shows real reflections like product photography
   - Lathe-turned case, fluted / diver / GMT / gem-set bezels
   - Dial textures with colour + roughness/metalness maps
     (sunburst, guilloché, enamel, mother-of-pearl, skeleton)
   - Applied 3D indices, faceted hands, 3-link bracelets,
     textured leather / rubber straps with stitching
   Exports: buildWatch, createViewer, renderSnapshots, studioEnvironment
   ============================================================ */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const DR = 1.3;         // dial radius (world units)
const DIAL_Z = 0.16;           // dial height inside the case
const TAU = Math.PI * 2;

/* ---------- Metals ---------- */
const METALS = {
  gold:  { color: "#f4cf89", paint: "#d4aa60" },
  rose:  { color: "#f2bda4", paint: "#d4967b" },
  steel: { color: "#dcdee1", paint: "#c9cdd2" },
  plat:  { color: "#d2d4d6", paint: "#e2e5e9" },
  onyx:  { color: "#38393c", paint: "#5a5c60" },
};
function metalMat(kind, finish = "polished") {
  const m = METALS[kind] || METALS.steel, onyx = kind === "onyx";
  const polished = finish === "polished";
  return new THREE.MeshPhysicalMaterial({
    color: m.color,
    metalness: onyx ? 0.7 : 1,
    roughness: polished ? (onyx ? 0.2 : 0.06) : (onyx ? 0.42 : 0.24),
    clearcoat: polished ? 0.3 : 0.05,
    clearcoatRoughness: 0.08,
  });
}
const paintOf = k => (METALS[k] ? METALS[k].paint : k);
const isMetalName = k => !!METALS[k];

/* ---------- Studio environment (soft boxes → reflections) ---------- */
export function studioEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: 0x1d1a17, side: THREE.BackSide })));
  const panel = (w, h, power, pos, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(18, 8, 4.2, [0, 11, 3]);              // top soft box
  panel(3.4, 18, 3.4, [-10, 1, 5]);           // left strip
  panel(3.4, 18, 2.8, [10, 0, 4]);            // right strip
  panel(14, 5, 1.5, [0, -4, 11]);            // low front fill
  panel(6, 9, 2.6, [5, 4, -10], 0xffd9a8);    // warm back rim
  panel(6, 9, 1.2, [-7, -3, -9], 0xbfd3ff);   // cool back rim
  panel(3, 3, 6.0, [-4, 6, 9]);               // key highlight
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.03).texture;
  pmrem.dispose();
  env.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

/* ---------- Canvas helpers (colour map + roughness/metalness map) ---------- */
const ORM = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
function dualCanvas(S) {
  const make = () => { const c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"); x.translate(S / 2, S / 2); return [c, x]; };
  const [ca, c] = make(), [oa, o] = make();
  return { ca, oa, c, o, S, R: S / 2 };
}
/** draw the same shape into colour + ORM canvases */
function paint(D, color, orm, fn) {
  D.c.save(); D.c.fillStyle = D.c.strokeStyle = color; fn(D.c, true); D.c.restore();
  D.o.save(); D.o.fillStyle = D.o.strokeStyle = orm; fn(D.o, false); D.o.restore();
}
function setFont(ctx, size, { serif = false, italic = false, weight = 500, spacing = 0 } = {}) {
  ctx.font = `${italic ? "italic " : ""}${weight} ${size}px ${serif ? '"Cormorant Garamond", Georgia, serif' : 'Cinzel, "Times New Roman", serif'}`;
  ctx.letterSpacing = spacing + "px";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
}
function toTextures(D, renderer) {
  const map = new THREE.CanvasTexture(D.ca); map.colorSpace = THREE.SRGBColorSpace;
  const orm = new THREE.CanvasTexture(D.oa);
  const an = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  map.anisotropy = orm.anisotropy = an;
  return { map, orm };
}

/* ---------- Dial ---------- */
const SKIP = { tourbillon: [6], moon: [6], date: [3], chrono: [3, 9], skeleton: [] };

function dialTextures(L, S, renderer) {
  const D = dualCanvas(S), { c, o, R } = D;
  const style = L.dialStyle;
  const printColor = paintOf(L.print), printORM = L.printMetal ? ORM(0.16, 1) : ORM(0.5, 0);
  const all = fn => paint(D, "#000", ORM(0, 0), fn); // helper not used for colour

  /* base */
  const base = {
    sunburst: [0.3, 0.55], guilloche: [0.36, 0.45], lacquer: [0.1, 0], mop: [0.22, 0.05], skeleton: [0.9, 0],
  }[style] || [0.35, 0.3];
  c.fillStyle = L.dial; c.fillRect(-R, -R, S, S);
  o.fillStyle = ORM(base[0], base[1]); o.fillRect(-R, -R, S, S);

  if (style === "sunburst") {
    const cg = c.createConicGradient(-0.6, 0, 0);
    [[0, .2], [.25, -.28], [.5, .2], [.75, -.28], [1, .2]].forEach(([s, a]) => cg.addColorStop(s, a > 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${-a})`));
    c.fillStyle = cg; c.fillRect(-R, -R, S, S);
    c.lineWidth = 1;
    for (let i = 0; i < 900; i++) {
      const a = (i / 900) * TAU;
      c.strokeStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.06)";
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); c.stroke();
    }
  } else if (style === "guilloche") {
    c.lineWidth = Math.max(1, S / 1400);
    for (let r = S * 0.012; r < R * 0.86; r += S * 0.0075) {
      c.strokeStyle = `rgba(232,207,148,${0.05 + 0.04 * Math.sin(r / (S * 0.02))})`;
      c.beginPath();
      for (let a = 0; a <= TAU + 0.01; a += 0.01) {
        const rr = r + S * 0.0025 * Math.sin(a * 28);
        a === 0 ? c.moveTo(rr * Math.cos(a), rr * Math.sin(a)) : c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
      }
      c.stroke();
    }
  } else if (style === "mop") {
    c.save(); c.filter = `blur(${S * 0.03}px)`;
    const tints = ["rgba(255,190,210,.28)", "rgba(170,230,215,.25)", "rgba(190,180,255,.25)", "rgba(255,225,170,.3)", "rgba(200,240,255,.25)"];
    for (let i = 0; i < 26; i++) {
      c.fillStyle = tints[i % tints.length];
      c.beginPath();
      c.ellipse((Math.sin(i * 7.3) * 0.8) * R, (Math.cos(i * 3.1) * 0.8) * R, R * (0.15 + (i % 5) * 0.05), R * (0.06 + (i % 3) * 0.04), i, 0, TAU);
      c.fill();
    }
    c.restore();
  } else if (style === "lacquer") {
    const g = c.createRadialGradient(-R * .3, -R * .3, 0, 0, 0, R);
    g.addColorStop(0, "rgba(255,255,255,.18)"); g.addColorStop(1, "rgba(0,0,0,.06)");
    c.fillStyle = g; c.fillRect(-R, -R, S, S);
  } else if (style === "skeleton") {
    // open-worked plates and bridges
    c.fillStyle = "#050505"; c.fillRect(-R, -R, S, S);
    const bridge = METALS[L.metal] ? paintOf(L.metal) : "#ccc";
    paint(D, bridge, ORM(0.32, 1), x => {
      x.lineCap = "round";
      x.beginPath(); x.arc(0, 0, R * 0.92, 0, TAU); x.arc(0, 0, R * 0.8, 0, TAU, true); x.fill();
      x.lineWidth = R * 0.09;
      [[-0.8, -0.2, 0.1, 0.55], [0.75, 0.35, -0.1, -0.6], [-0.3, 0.78, 0.6, -0.1], [-0.6, -0.6, 0.2, 0.1]].forEach(([a, b, cc, d]) => {
        x.beginPath(); x.moveTo(a * R, b * R); x.quadraticCurveTo(0, 0, cc * R, d * R); x.stroke();
      });
      [[-0.35, 0.27, 0.26], [0.35, -0.23, 0.22], [0.08, 0.43, 0.16]].forEach(([a, b, r]) => {
        x.beginPath(); x.arc(a * R, b * R, r * R, 0, TAU); x.lineWidth = R * 0.03; x.stroke();
      });
    });
    // perlage dots on bridges (colour only)
    c.globalAlpha = 0.12;
    for (let i = 0; i < 160; i++) { const a = i * 2.4, r = R * (0.81 + (i % 5) * 0.022); c.strokeStyle = "#fff"; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, R * 0.012, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
    // ruby jewels & blued screws
    paint(D, "#b3203a", ORM(0.08, 0), x => [[-0.35, 0.27], [0.35, -0.23], [0.08, 0.43], [-0.62, -0.18], [0.6, 0.3]].forEach(([a, b]) => { x.beginPath(); x.arc(a * R, b * R, R * 0.022, 0, TAU); x.fill(); }));
    paint(D, "#21418f", ORM(0.25, 0.9), x => [[-0.8, -0.2], [0.75, 0.35], [-0.3, 0.78], [-0.6, -0.6]].forEach(([a, b]) => { x.beginPath(); x.arc(a * R, b * R, R * 0.028, 0, TAU); x.fill(); }));
  }

  // edge vignette (colour only)
  const vg = c.createRadialGradient(0, 0, R * 0.6, 0, 0, R);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, style === "mop" || style === "lacquer" ? "rgba(60,40,20,.14)" : "rgba(0,0,0,.4)");
  c.fillStyle = vg; c.fillRect(-R, -R, S, S);

  /* minute track */
  paint(D, printColor, printORM, x => {
    for (let i = 0; i < 60; i++) {
      x.save(); x.rotate((i / 60) * TAU);
      const big = i % 5 === 0;
      x.fillRect(-R * (big ? 0.006 : 0.0028), -R * 0.975, R * (big ? 0.012 : 0.0056), R * (big ? 0.06 : 0.035));
      x.restore();
    }
    x.lineWidth = R * 0.004; x.beginPath(); x.arc(0, 0, R * 0.905, 0, TAU); x.stroke();
  });

  /* roman numerals (printed, metallic when printMetal) */
  const skip = SKIP[L.complication] || [];
  if (L.indices === "roman") {
    const romans = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    paint(D, printColor, printORM, (x, isColour) => {
      romans.forEach((t, i) => {
        if (skip.includes(i === 0 ? 12 : i)) return;
        x.save(); x.rotate((i / 12) * TAU); x.translate(0, -R * 0.74);
        setFont(x, R * (i % 3 === 0 ? 0.15 : 0.115), { weight: 500 });
        if (isColour) { x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = R * 0.01; x.shadowOffsetY = R * 0.004; }
        x.fillText(t, 0, 0); x.restore();
      });
    });
  }

  /* brand, crest, subtitle, swiss made */
  paint(D, printColor, printORM, x => {
    x.save(); x.translate(0, -R * 0.5); const k = R / 300; x.scale(k, k);
    x.beginPath(); x.moveTo(-14, 8); x.lineTo(-11, -6); x.lineTo(-5, 2); x.lineTo(0, -10); x.lineTo(5, 2); x.lineTo(11, -6); x.lineTo(14, 8); x.closePath(); x.fill();
    x.fillRect(-14, 10, 28, 2.5);
    x.restore();
    setFont(x, R * 0.075, { weight: 600, spacing: R * 0.025 }); x.fillText("VALMORÉ", 0, -R * 0.37);
  });
  paint(D, L.printMetal ? "rgba(243,234,216,.75)" : printColor, ORM(0.5, 0), x => {
    const light = /^#(f|e|d)/i.test(L.dial) || style === "mop" || style === "lacquer";
    if (L.printMetal && light) x.fillStyle = printColor;
    setFont(x, R * 0.058, { serif: true, italic: true, weight: 400 }); x.fillText(L.subtitle || "Automatic", 0, -R * 0.26);
    setFont(x, R * 0.03, { weight: 500, spacing: R * 0.012 }); x.fillText("SWISS MADE", 0, R * 0.86);
  });

  /* complications */
  const comp = L.complication;
  if (comp === "tourbillon") {
    const ty = R * 0.45, tr = R * 0.24;
    const ap = c.createRadialGradient(0, ty, 0, 0, ty, tr); ap.addColorStop(0, "#151515"); ap.addColorStop(1, "#000");
    c.fillStyle = ap; c.beginPath(); c.arc(0, ty, tr, 0, TAU); c.fill();
    o.fillStyle = ORM(0.8, 0); o.beginPath(); o.arc(0, ty, tr, 0, TAU); o.fill();
    paint(D, printColor, ORM(0.12, 1), x => { x.lineWidth = R * 0.016; x.beginPath(); x.arc(0, ty, tr, 0, TAU); x.stroke(); });
  }
  if (comp === "moon") {
    const cy = R * 0.52, r = R * 0.27;
    c.save(); c.beginPath(); c.arc(0, cy, r, Math.PI, TAU); c.closePath(); c.clip();
    const sky = c.createLinearGradient(0, cy - r, 0, cy); sky.addColorStop(0, "#0c1a4a"); sky.addColorStop(1, "#1c3478");
    c.fillStyle = sky; c.fillRect(-r, cy - r, r * 2, r);
    c.restore();
    o.save(); o.beginPath(); o.arc(0, cy, r, Math.PI, TAU); o.closePath(); o.clip(); o.fillStyle = ORM(0.2, 0.3); o.fillRect(-r, cy - r, r * 2, r); o.restore();
    paint(D, paintOf("gold"), ORM(0.15, 1), x => {
      x.beginPath(); x.arc(-r * 0.25, cy - r * 0.5, r * 0.32, 0, TAU); x.fill();
      [[0.4, -0.7], [0.55, -0.35], [-0.7, -0.3], [0.15, -0.85], [-0.45, -0.75]].forEach(([a, b]) => { x.beginPath(); x.arc(a * r, cy + b * r, R * 0.008, 0, TAU); x.fill(); });
    });
    paint(D, L.dial, ORM(base[0], base[1]), x => { [-1, 1].forEach(s => { x.beginPath(); x.arc(s * r * 0.98, cy, r * 0.42, 0, TAU); x.fill(); }); });
    paint(D, printColor, ORM(0.12, 1), x => { x.lineWidth = R * 0.01; x.beginPath(); x.arc(0, cy, r, Math.PI, TAU); x.stroke(); });
  }
  if (comp === "chrono") {
    [-1, 1].forEach(s => {
      const cx = s * R * 0.45, r = R * 0.2;
      paint(D, L.subdial || "#cfd2d8", ORM(0.3, 0.4), x => { x.beginPath(); x.arc(cx, 0, r, 0, TAU); x.fill(); });
      c.lineWidth = 1;
      for (let rr = R * 0.01; rr < r; rr += R * 0.008) { c.strokeStyle = (rr / (R * 0.008)) % 2 < 1 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.08)"; c.beginPath(); c.arc(cx, 0, rr, 0, TAU); c.stroke(); }
      paint(D, "#1a1d24", ORM(0.5, 0), x => {
        for (let i = 0; i < 12; i++) { x.save(); x.translate(cx, 0); x.rotate(i / 12 * TAU); x.fillRect(-R * 0.003, -r * 0.95, R * 0.006, r * 0.18); x.restore(); }
      });
      paint(D, printColor, ORM(0.1, 1), x => { x.lineWidth = R * 0.008; x.beginPath(); x.arc(cx, 0, r, 0, TAU); x.stroke(); });
    });
  }
  if (comp === "date") {
    const w = R * 0.17, h = R * 0.12, cx = R * 0.62;
    paint(D, "#f6f3ec", ORM(0.5, 0), x => x.fillRect(cx - w / 2, -h / 2, w, h));
    c.fillStyle = "#151515"; setFont(c, R * 0.085, { weight: 600 }); c.fillText(String(new Date().getDate()), cx, R * 0.004);
    paint(D, printColor, ORM(0.1, 1), x => { x.lineWidth = R * 0.012; x.strokeRect(cx - w / 2, -h / 2, w, h); });
  }
  return toTextures(D, renderer);
}

/* ---------- Bezel insert texture (diver / GMT) ---------- */
function insertTextures(L, renderer, S = 1024) {
  const D = dualCanvas(S), { c, o, R } = D;
  const [a, b] = L.bezelColors || ["#111", "#111"];
  c.fillStyle = a; c.fillRect(-R, -R, S, S);
  if (L.bezel === "gmt") { c.fillStyle = b; c.fillRect(-R, 0, S, R); }
  o.fillStyle = ORM(0.14, 0); o.fillRect(-R, -R, S, S);
  const rMid = ((1.40 + 1.565) / 2 / 1.565) * R;
  paint(D, "#e9e9e6", ORM(0.18, 1), x => {
    const n = L.bezel === "gmt" ? 24 : 60;
    for (let i = 0; i < n; i++) {
      x.save(); x.rotate((i / n) * TAU);
      if (i === 0) { x.beginPath(); x.moveTo(0, -rMid + R * 0.05); x.lineTo(-R * 0.045, -rMid - R * 0.04); x.lineTo(R * 0.045, -rMid - R * 0.04); x.closePath(); x.fill(); }
      else if (L.bezel === "diver" && i % 10 === 0) { setFont(x, R * 0.07, { weight: 600 }); x.fillText(String(i), 0, -rMid); }
      else if (L.bezel === "gmt" && i % 2 === 0) { setFont(x, R * 0.06, { weight: 600 }); x.fillText(String(i), 0, -rMid); }
      else if (L.bezel === "diver" && (i < 15 || i % 5 === 0)) x.fillRect(-R * 0.004, -rMid - R * 0.035, R * 0.008, R * (i % 5 === 0 ? 0.07 : 0.035));
      else if (L.bezel === "gmt") x.fillRect(-R * 0.004, -rMid - R * 0.03, R * 0.008, R * 0.06);
      x.restore();
    }
  });
  return toTextures(D, renderer);
}

/* ---------- Leather / rubber texture ---------- */
function strapTextures(L, renderer) {
  const W = 256, H = 1024;
  const make = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; return [cv, cv.getContext("2d")]; };
  const [cc, c] = make(), [bc, b] = make();
  c.fillStyle = L.strapColor; c.fillRect(0, 0, W, H);
  b.fillStyle = "#808080"; b.fillRect(0, 0, W, H);
  if (L.strap === "rubber") {
    for (let y = 30; y < H; y += 46) { b.fillStyle = "#3a3a3a"; b.fillRect(20, y, W - 40, 10); c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(20, y, W - 40, 10); }
  } else {
    // alligator-style scales: big centre tiles, smaller towards the edges
    let y = 0, row = 0;
    while (y < H) {
      const h = 34 + (row % 3) * 8; let x = 0, col = 0;
      const widths = [34, 46, 62, 62, 46, 34];
      widths.forEach(w => {
        const ww = w * (W / 284) * (0.9 + 0.2 * Math.abs(Math.sin(row * 2.3 + col * 1.7))), jitter = (Math.sin(row * 7.1 + col * 3.3) * 4);
        b.fillStyle = "#b0b0b0"; b.beginPath(); b.roundRect(x + 3, y + 3 + jitter * 0.3, ww - 6, h - 6, 10); b.fill();
        const shade = 0.08 + 0.08 * Math.abs(Math.sin(row * 1.7 + col));
        c.fillStyle = `rgba(255,255,255,${shade * 0.5})`; c.beginPath(); c.roundRect(x + 3, y + 3 + jitter * 0.3, ww - 6, h - 6, 10); c.fill();
        c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 2; c.stroke();
        x += ww; col++;
      });
      y += h; row++;
    }
  }
  for (let i = 0; i < 9000; i++) { const v = Math.random() * 40 - 20; c.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 400})`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bc);
  map.anisotropy = bump.anisotropy = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  return { map, bump };
}

/* ---------- Geometry helpers ---------- */
function lathe(points, segments, displace) {
  const g = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), segments);
  if (displace) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x);
      const [nr, ny] = displace(r, y, th);
      p.setXYZ(i, nr * Math.cos(th), ny, nr * Math.sin(th));
    }
  }
  g.rotateX(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

function handShape(kind, L, w, tail) {
  const s = new THREE.Shape();
  if (kind === "dauphine") { s.moveTo(0, -tail); s.lineTo(w, 0); s.lineTo(0, L); s.lineTo(-w, 0); }
  else if (kind === "leaf") { s.moveTo(0, -tail); s.quadraticCurveTo(w * 1.7, L * 0.42, 0, L); s.quadraticCurveTo(-w * 1.7, L * 0.42, 0, -tail); }
  else { s.moveTo(-w * 0.55, -tail); s.lineTo(w * 0.55, -tail); s.lineTo(w, L * 0.15); s.lineTo(w * 0.72, L * 0.86); s.lineTo(0, L); s.lineTo(-w * 0.72, L * 0.86); s.lineTo(-w, L * 0.15); }
  s.closePath();
  return s;
}
const extrude = (shape, depth, bevel = 0.006) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 16 });

function gearGeometry(r, teeth, depth) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, rr = (i % 4 === 1 || i % 4 === 2) ? r : r * 0.88;
    i === 0 ? s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * TAU + 0.4, h = new THREE.Path();
    h.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.22, 0, TAU, true); s.holes.push(h);
  }
  return extrude(s, depth, 0.004);
}

/* ---------- Strap path (bends back around the wrist) ---------- */
const STRAP = { y0: 1.7, z0: -0.06, R: 2.6 };
function bendAt(t, zoff) {
  const a = t / STRAP.R, r = STRAP.R + zoff;
  return { y: STRAP.y0 + r * Math.sin(a), z: STRAP.z0 - STRAP.R + r * Math.cos(a), a };
}
function strapGeometry(len, w0, w1, thick) {
  const g = new THREE.BoxGeometry(1, len, thick, 6, 80, 1);
  g.translate(0, len / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i), t = p.getY(i), z = p.getZ(i);
    const w = w0 + (w1 - w0) * (t / len);
    const zz = z * (1 - 0.45 * (2 * nx) ** 2);
    const b = bendAt(t, zz);
    p.setXYZ(i, nx * w, b.y - STRAP.y0, b.z - STRAP.z0);
  }
  g.computeVertexNormals();
  return g;
}

/* ============================================================
   buildWatch(look, options) → { group, setTime(h,m,s), update(t), dispose() }
   ============================================================ */
export function buildWatch(L, { renderer, strapLength = 2.9, dialSize = 2048 } = {}) {
  const group = new THREE.Group();
  const disposables = [];
  const track = x => (disposables.push(x), x);

  const caseMetal = L.metal;
  const bezelMetal = L.bezelMetal || caseMetal;
  const polished = track(metalMat(caseMetal, "polished"));
  const satin = track(metalMat(caseMetal, "satin"));
  const bezelPolished = track(metalMat(bezelMetal, "polished"));
  const printMetalMat = track(metalMat(isMetalName(L.print) ? L.print : caseMetal, "polished"));
  const handMat = L.handBlued
    ? track(new THREE.MeshPhysicalMaterial({ color: "#1f3d9c", metalness: 0.85, roughness: 0.18, clearcoat: 1 }))
    : printMetalMat;
  const lume = track(new THREE.MeshStandardMaterial({ color: "#eef2e2", roughness: 0.55, metalness: 0, emissive: "#a9f0b8", emissiveIntensity: 0.06 }));
  const secondsMat = track(isMetalName(L.seconds)
    ? metalMat(L.seconds, "polished")
    : new THREE.MeshPhysicalMaterial({ color: L.seconds || "#b8243c", metalness: 0.3, roughness: 0.3, clearcoat: 1 }));
  const gemMat = track(new THREE.MeshPhysicalMaterial({
    color: "#f4f8ff", metalness: 0.15, roughness: 0, ior: 2.4, specularIntensity: 1, envMapIntensity: 2.2,
    clearcoat: 1, iridescence: 0.35, iridescenceIOR: 1.8, flatShading: true,
  }));

  /* --- case --- */
  const casePts = [[0, -0.3], [1.15, -0.3], [1.36, -0.28], [1.5, -0.21], [1.6, -0.1], [1.645, 0.02], [1.655, 0.14], [1.645, 0.23], [1.62, 0.27], [1.4, 0.27], [1.34, 0.19], [1.3, DIAL_Z - 0.004]];
  group.add(new THREE.Mesh(track(lathe(casePts, 160)), satin));

  /* --- lugs --- */
  const lugGeo = track(new RoundedBoxGeometry(0.32, 0.72, 0.32, 6, 0.12));
  [[-0.7, 1], [0.7, 1], [-0.7, -1], [0.7, -1]].forEach(([x, s]) => {
    const lug = new THREE.Mesh(lugGeo, satin);
    lug.position.set(x * 1.03, s * 1.5, -0.03); lug.rotation.x = -s * 0.16; group.add(lug);
  });

  /* --- bezel --- */
  const B = L.bezel;
  if (B === "polished" || B === "fluted") {
    const pts = [[1.395, 0.27], [1.4, 0.33], [1.43, 0.37], [1.49, 0.39], [1.555, 0.382], [1.605, 0.352], [1.635, 0.305], [1.645, 0.25]];
    const flute = B === "fluted"
      ? (r, y, th) => { const f = 0.5 + 0.5 * Math.cos(48 * th), k = smooth(1.42, 1.56, r); return [r - 0.026 * f * k, y - 0.024 * f * k]; }
      : null;
    group.add(new THREE.Mesh(track(lathe(pts, B === "fluted" ? 576 : 160, flute)), bezelPolished));
  } else if (B === "diver" || B === "gmt") {
    const edge = [[1.56, 0.27], [1.56, 0.355], [1.575, 0.372], [1.625, 0.366], [1.645, 0.33], [1.645, 0.27]];
    group.add(new THREE.Mesh(track(lathe(edge, 720, (r, y, th) => [r > 1.6 ? r - 0.012 * (0.5 + 0.5 * Math.cos(120 * th)) : r, y])), bezelPolished));
    group.add(new THREE.Mesh(track(lathe([[1.39, 0.27], [1.4, 0.36], [1.405, 0.364]], 160)), bezelPolished));
    const it = insertTextures(L, renderer); track(it.map); track(it.orm);
    const insert = new THREE.Mesh(track(new THREE.RingGeometry(1.4, 1.565, 200, 1)),
      track(new THREE.MeshPhysicalMaterial({ map: it.map, roughnessMap: it.orm, metalnessMap: it.orm, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.05 })));
    insert.position.z = 0.366; group.add(insert);
  } else if (B === "diamond") {
    const pts = [[1.395, 0.27], [1.4, 0.352], [1.41, 0.362], [1.625, 0.362], [1.645, 0.33], [1.645, 0.25]];
    group.add(new THREE.Mesh(track(lathe(pts, 160)), bezelPolished));
    const pav = new THREE.CylinderGeometry(0.05, 0.0, 0.05, 12); pav.translate(0, -0.025, 0);
    const crown = new THREE.CylinderGeometry(0.027, 0.05, 0.022, 12); crown.translate(0, 0.011, 0);
    const gem = track(mergeGeometries([pav.toNonIndexed(), crown.toNonIndexed()])); gem.rotateX(Math.PI / 2);
    const n = 58, inst = new THREE.InstancedMesh(gem, gemMat, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const a = i / n * TAU; m.makeRotationZ(a * 3); m.setPosition(Math.cos(a) * 1.515, Math.sin(a) * 1.515, 0.366); inst.setMatrixAt(i, m); }
    group.add(inst);
  }

  /* --- dial --- */
  const dt = dialTextures(L, dialSize, renderer); track(dt.map); track(dt.orm);
  const dialMat = track(new THREE.MeshPhysicalMaterial({
    map: dt.map, roughnessMap: dt.orm, metalnessMap: dt.orm, roughness: 1, metalness: 1,
    clearcoat: L.dialStyle === "lacquer" ? 1 : L.dialStyle === "mop" ? 0.7 : 0.3, clearcoatRoughness: 0.06,
    iridescence: L.dialStyle === "mop" ? 0.6 : 0, iridescenceIOR: 1.5,
  }));
  const dial = new THREE.Mesh(track(new THREE.CircleGeometry(DR, 160)), dialMat);
  dial.position.z = DIAL_Z; group.add(dial);

  /* --- applied indices --- */
  const skip = SKIP[L.complication] || [];
  if (L.indices !== "roman") {
    const batonGeo = track(new RoundedBoxGeometry(0.058, 0.2, 0.04, 2, 0.012));
    const lumeGeo = track(new THREE.BoxGeometry(0.026, 0.15, 0.012));
    const dotGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 40)); dotGeo.rotateX(Math.PI / 2);
    const dotLume = track(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 40)); dotLume.rotateX(Math.PI / 2);
    const cupGeo = track(new THREE.CylinderGeometry(0.05, 0.045, 0.03, 24)); cupGeo.rotateX(Math.PI / 2);
    const sp = new THREE.CylinderGeometry(0.042, 0.0, 0.04, 12); sp.translate(0, -0.02, 0); const sc = new THREE.CylinderGeometry(0.024, 0.042, 0.018, 12); sc.translate(0, 0.009, 0); const smallGem = track(mergeGeometries([sp.toNonIndexed(), sc.toNonIndexed()])); smallGem.rotateX(Math.PI / 2);
    for (let h = 0; h < 12; h++) {
      if (skip.includes(h === 0 ? 12 : h)) continue;
      const th = h / 12 * TAU, r = DR * 0.8, idx = new THREE.Group();
      idx.position.set(Math.sin(th) * r, Math.cos(th) * r, DIAL_Z + 0.02); idx.rotation.z = -th;
      const kind = L.indices === "dot" && h % 3 !== 0 ? "dot" : L.indices === "diamond" ? "diamond" : "baton";
      if (kind === "baton") {
        const pair = h === 0 ? [-0.045, 0.045] : [0];
        pair.forEach(dx => {
          const bar = new THREE.Mesh(batonGeo, printMetalMat); bar.position.x = dx; idx.add(bar);
          if (L.lume) { const lm = new THREE.Mesh(lumeGeo, lume); lm.position.set(dx, 0, 0.018); idx.add(lm); }
        });
      } else if (kind === "dot") {
        idx.add(new THREE.Mesh(dotGeo, printMetalMat));
        const lm = new THREE.Mesh(dotLume, lume); lm.position.z = 0.016; idx.add(lm);
      } else {
        idx.add(new THREE.Mesh(cupGeo, printMetalMat));
        const g = new THREE.Mesh(smallGem, gemMat); g.position.z = 0.03; idx.add(g);
      }
      group.add(idx);
    }
  }

  /* --- complications in 3D --- */
  const anim = {};
  if (L.complication === "tourbillon") {
    const tb = new THREE.Group(); tb.position.set(0, -DR * 0.45, DIAL_Z + 0.01); group.add(tb);
    const cage = new THREE.Group(); tb.add(cage); anim.cage = cage;
    cage.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.27, 0.014, 12, 90)), polished));
    const spokeGeo = track(new THREE.BoxGeometry(0.018, 0.54, 0.016));
    for (let i = 0; i < 3; i++) { const sp = new THREE.Mesh(spokeGeo, polished); sp.rotation.z = i / 3 * Math.PI; sp.position.z = 0.02; cage.add(sp); }
    const bal = new THREE.Group(); bal.position.z = 0.045; cage.add(bal); anim.balance = bal;
    bal.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.012, 10, 60)), polished));
    bal.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.014, 0.01)), polished));
    const jewel = new THREE.Mesh(track(new THREE.SphereGeometry(0.03, 16, 12)), secondsMat.color ? track(new THREE.MeshPhysicalMaterial({ color: "#b3203a", roughness: 0.05, clearcoat: 1 })) : polished);
    jewel.position.z = 0.07; tb.add(jewel);
  }
  if (L.complication === "skeleton") {
    anim.gears = [];
    [[-0.35 * DR, -0.27 * DR, 0.3, 22, 0.4], [0.35 * DR, 0.23 * DR, 0.25, 18, -0.55], [0.08 * DR, -0.43 * DR, 0.17, 14, 0.9]].forEach(([x, y, r, t, sp]) => {
      const g = new THREE.Mesh(track(gearGeometry(r, t, 0.02)), polished); g.position.set(x, y, DIAL_Z + 0.008); group.add(g); anim.gears.push([g, sp]);
    });
  }
  if (L.complication === "chrono") {
    anim.sub = [-1, 1].map(s => {
      const sh = new THREE.Group(); sh.position.set(s * DR * 0.45, 0, DIAL_Z + 0.03);
      const needle = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.2, 0.008)), secondsMat); needle.position.y = 0.09; sh.add(needle);
      const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 20)), printMetalMat); cap.rotation.x = Math.PI / 2; sh.add(cap);
      group.add(sh); return sh;
    });
  }

  /* --- hands --- */
  const hk = L.hands || "dauphine";
  const hourHand = new THREE.Group(), minHand = new THREE.Group(), secHand = new THREE.Group();
  hourHand.add(new THREE.Mesh(track(extrude(handShape(hk, 0.66, 0.07, 0.12), 0.012)), handMat));
  minHand.add(new THREE.Mesh(track(extrude(handShape(hk, 1.06, 0.055, 0.15), 0.012)), handMat));
  if (hk === "sword" && L.lume) {
    [[hourHand, 0.66, 0.07], [minHand, 1.06, 0.055]].forEach(([g, len, w]) => {
      const s = new THREE.Shape(); s.moveTo(-w * 0.42, len * 0.2); s.lineTo(w * 0.42, len * 0.2); s.lineTo(w * 0.36, len * 0.82); s.lineTo(0, len * 0.92); s.lineTo(-w * 0.36, len * 0.82); s.closePath();
      const lm = new THREE.Mesh(track(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false })), lume); lm.position.z = 0.02; g.add(lm);
    });
  }
  const sec = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 1.42, 0.008)), secondsMat); sec.position.y = 0.46; secHand.add(sec);
  const cw = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 24)), secondsMat); cw.rotation.x = Math.PI / 2; cw.position.y = -0.18; secHand.add(cw);
  hourHand.position.z = DIAL_Z + 0.05; minHand.position.z = DIAL_Z + 0.08; secHand.position.z = DIAL_Z + 0.11;
  group.add(hourHand, minHand, secHand);
  const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.055, 0.13, 32)), handMat); hub.rotation.x = Math.PI / 2; hub.position.z = DIAL_Z + 0.07; group.add(hub);

  /* --- crystal --- */
  const glass = new THREE.Mesh(track(new THREE.CircleGeometry(1.42, 96)),
    track(new THREE.MeshPhysicalMaterial({ color: "#eef4ff", metalness: 0, roughness: 0, transparent: true, opacity: 0.06, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false })));
  glass.position.z = 0.36; group.add(glass);

  /* --- crown --- */
  const crownGeo = track(new THREE.CylinderGeometry(0.2, 0.2, 0.24, 96, 1));
  { const p = crownGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > 0.15) { const th = Math.atan2(z, x), k = 1 - 0.06 * (0.5 + 0.5 * Math.cos(40 * th)); p.setX(i, x * k); p.setZ(i, z * k); } } crownGeo.computeVertexNormals(); }
  const crownMesh = new THREE.Mesh(crownGeo, polished); crownMesh.rotation.z = Math.PI / 2; crownMesh.position.set(1.82, 0, -0.02); group.add(crownMesh);
  const tube = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 24)), polished); tube.rotation.z = Math.PI / 2; tube.position.set(1.66, 0, -0.02); group.add(tube);

  /* --- strap / bracelet (built for the top, mirrored for the bottom) --- */
  const side = new THREE.Group();
  if (L.strap === "bracelet") {
    const outerMat = satin, centerMat = L.braceletCenter ? track(metalMat(L.braceletCenter, "polished")) : polished;
    const endLink = track(new RoundedBoxGeometry(1.1, 0.34, 0.2, 4, 0.08));
    const outer = track(new RoundedBoxGeometry(0.33, 0.27, 0.15, 5, 0.072));
    const center = track(new RoundedBoxGeometry(0.39, 0.27, 0.17, 5, 0.08));
    const rows = Math.round(strapLength / 0.28);
    for (let i = 0; i < rows; i++) {
      const t = i === 0 ? 0.1 : 0.17 + i * 0.28, b = bendAt(t, 0), row = new THREE.Group();
      row.position.set(0, b.y, b.z); row.rotation.x = -b.a;
      const taper = 1 - i * 0.012;
      if (i === 0) row.add(new THREE.Mesh(endLink, outerMat));
      else {
        [-1, 1].forEach(s => { const m = new THREE.Mesh(outer, outerMat); m.position.x = s * 0.365 * taper; m.scale.x = taper; row.add(m); });
        const cm = new THREE.Mesh(center, centerMat); cm.scale.x = taper; cm.position.z = 0.01; row.add(cm);
      }
      side.add(row);
    }
  } else {
    const st = strapTextures(L, renderer); track(st.map); track(st.bump);
    const leatherMat = track(new THREE.MeshPhysicalMaterial({
      map: st.map, bumpMap: st.bump, bumpScale: L.strap === "rubber" ? 1.5 : 1.4,
      roughness: L.strap === "rubber" ? 0.75 : 0.5, metalness: 0, sheen: L.strap === "rubber" ? 0 : 0.6, sheenRoughness: 0.5, sheenColor: "#ffffff", clearcoat: L.strap === "rubber" ? 0 : 0.15,
    }));
    const strap = new THREE.Mesh(track(strapGeometry(strapLength, 1.08, 0.9, 0.14)), leatherMat);
    strap.position.set(0, STRAP.y0, STRAP.z0); side.add(strap);
    if (L.stitch) {
      const stitchMat = track(new THREE.MeshStandardMaterial({ color: L.stitch, roughness: 0.7 }));
      const sg = track(new THREE.BoxGeometry(0.014, 0.05, 0.014));
      const count = Math.floor((strapLength - 0.3) / 0.085) * 2;
      const inst = new THREE.InstancedMesh(sg, stitchMat, count), o = new THREE.Object3D();
      let k = 0;
      for (let t = 0.2; t < strapLength - 0.1 && k < count; t += 0.085) {
        const w = 1.08 + (0.9 - 1.08) * (t / strapLength);
        [-1, 1].forEach(s => {
          if (k >= count) return;
          const b = bendAt(t, 0.062); o.position.set(s * (w / 2 - 0.07), b.y, b.z); o.rotation.set(-b.a, 0, 0); o.updateMatrix(); inst.setMatrixAt(k++, o.matrix);
        });
      }
      inst.count = k; side.add(inst);
    }
    // keeper loop
    const kb = bendAt(0.95, 0);
    const keeper = new THREE.Mesh(track(new RoundedBoxGeometry(1.12, 0.14, 0.22, 3, 0.05)), leatherMat);
    keeper.position.set(0, kb.y, kb.z); keeper.rotation.x = -kb.a; side.add(keeper);
  }
  group.add(side);
  const other = side.clone(); other.rotation.z = Math.PI; group.add(other);

  /* --- API --- */
  function setTime(h, m, s) {
    hourHand.rotation.z = -(((h % 12) + m / 60 + s / 3600) / 12) * TAU;
    minHand.rotation.z = -((m + s / 60) / 60) * TAU;
    secHand.rotation.z = -(s / 60) * TAU;
    if (anim.cage) anim.cage.rotation.z = -(s / 60) * TAU;
    if (anim.sub) { anim.sub[0].rotation.z = -(s / 60) * TAU; anim.sub[1].rotation.z = -(m % 30) / 30 * TAU; }
  }
  function update(t) {
    if (anim.balance) anim.balance.rotation.z = Math.sin(t * Math.PI * 8) * 1.5;
    if (anim.gears) anim.gears.forEach(([g, sp]) => { g.rotation.z = t * sp; });
  }
  function dispose() { disposables.forEach(d => d.dispose && d.dispose()); }
  setTime(10, 9, 36);
  return { group, setTime, update, dispose };
}

/* ---------- Renderer setup ---------- */
function makeRenderer(opts = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...opts });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}
export function frameCamera(cam, aspect, halfH = 3.4, halfW = 2.45) {
  cam.aspect = aspect;
  const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  cam.position.set(0, 0, Math.max(halfH / t, halfW / (t * aspect)));
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}
export const DEFAULT_POSE = { x: 0.12, y: -0.42, z: 0 };

export function webglAvailable() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
export function fontsReady(timeout = 2500) {
  return Promise.race([
    Promise.all([document.fonts.load('600 100px Cinzel'), document.fonts.load('italic 400 60px "Cormorant Garamond"')]).catch(() => {}),
    new Promise(r => setTimeout(r, timeout)),
  ]);
}

/* ---------- Product photos: render each watch once to an image ---------- */
export async function renderSnapshots(items, { width = 640, height = 800, onImage, pose = DEFAULT_POSE } = {}) {
  const renderer = makeRenderer({ preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const cam = new THREE.PerspectiveCamera(24, width / height, 0.1, 100);
  frameCamera(cam, width / height, 3.3, 2.3);
  for (const { id, look } of items) {
    const w = buildWatch(look, { renderer, dialSize: 1536 });
    w.group.rotation.set(pose.x, pose.y, pose.z);
    w.update(0.3);
    scene.add(w.group);
    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL("image/webp", 0.92);
    scene.remove(w.group); w.dispose();
    onImage && onImage(id, url);
    await new Promise(r => requestAnimationFrame(r));
  }
  scene.environment.dispose();
  renderer.dispose(); renderer.forceContextLoss();
}

/* ---------- Live interactive viewer ---------- */
export function createViewer(container, look, { halfHeight = 3.3, halfWidth = 2.4, timeZone, autoSway = true, strapLength } = {}) {
  const renderer = makeRenderer();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.className = "watch3d-canvas";
  container.appendChild(canvas);
  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const w = buildWatch(look, { renderer, strapLength });
  scene.add(w.group);

  const fmt = timeZone ? new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }) : null;
  const now = () => {
    const d = new Date(), ms = d.getMilliseconds() / 1000;
    if (!fmt) return [d.getHours(), d.getMinutes(), d.getSeconds() + ms];
    const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value]));
    return [+p.hour, +p.minute, +p.second + ms];
  };

  const resize = () => {
    const { width, height } = container.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    frameCamera(cam, width / height, halfHeight, halfWidth);
  };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  let dragging = false, lx = 0, ly = 0, dy = 0, dx = 0, visible = true, raf = 0;
  canvas.addEventListener("pointerdown", e => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointerup", e => { dragging = false; canvas.releasePointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", e => {
    if (!dragging) return;
    dy += (e.clientX - lx) * 0.01; dx = THREE.MathUtils.clamp(dx + (e.clientY - ly) * 0.006, -0.8, 0.8);
    lx = e.clientX; ly = e.clientY;
  });
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); });
  io.observe(container);

  const state = { pose: { ...DEFAULT_POSE }, extra: { x: 0, y: 0, scale: 1 } };
  function loop(ms) {
    raf = 0;
    if (!visible) return;
    const t = ms / 1000;
    const [h, m, s] = now(); w.setTime(h, m, s); w.update(t);
    if (!dragging) { dy *= 0.95; dx *= 0.95; }
    const sway = autoSway ? Math.sin(t * 0.4) * 0.28 : 0;
    w.group.rotation.set(state.pose.x + dx + state.extra.x, state.pose.y + sway + dy + state.extra.y, state.pose.z);
    w.group.scale.setScalar(state.extra.scale);
    renderer.render(scene, cam);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  return {
    renderer, scene, camera: cam, watch: w, state,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      w.dispose(); scene.environment.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
