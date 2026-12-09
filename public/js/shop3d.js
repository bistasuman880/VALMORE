/* ============================================================
   VALMORÉ — connects the 3D watch engine to the shop
   window.WatchArt.img(product)        → <img> HTML (studio render)
   window.WatchArt.mountLive(el, prod) → interactive 3D viewer
   Falls back to the SVG drawings if WebGL is unavailable.
   ============================================================ */
import { renderSnapshots, createViewer, webglAvailable, fontsReady } from "./watch3d.js";

const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const cache = new Map();
const live = new Map();

function fallbackToSVG() {
  window.WatchArt = undefined;
  document.querySelectorAll("img[data-watch]").forEach(img => {
    const p = PRODUCTS.find(x => x.id === img.dataset.watch);
    if (p) img.outerHTML = watchSVG(p.look);
  });
}

if (webglAvailable()) {
  window.WatchArt = {
    img(p) {
      const src = cache.get(p.id);
      return `<img class="watch watch--img${src ? "" : " is-loading"}" data-watch="${p.id}" src="${src || BLANK}" alt="${p.name}" draggable="false" />`;
    },
    mountLive(el, p, opts = {}) {
      this.unmountLive(el);
      el.innerHTML = "";
      el.classList.add("watch3d");
      try { live.set(el, createViewer(el, p.r3d, opts)); }
      catch (e) { console.warn(e); el.innerHTML = watchSVG(p.look); }
    },
    unmountLive(el) {
      const v = live.get(el);
      if (v) { v.dispose(); live.delete(el); }
    },
  };

  // Hero: live, rotatable flagship watch
  const hero = document.getElementById("heroWatch");
  const flagship = PRODUCTS[0];

  fontsReady().then(() => {
    if (hero) window.WatchArt.mountLive(hero, flagship, { halfHeight: 3.0, halfWidth: 2.3 });
    renderSnapshots(PRODUCTS.map(p => ({ id: p.id, look: p.r3d })), {
      onImage(id, url) {
        cache.set(id, url);
        document.querySelectorAll(`img[data-watch="${id}"]`).forEach(img => { img.src = url; img.classList.remove("is-loading"); });
      },
    }).catch(e => { console.warn("3D render failed, using drawings", e); fallbackToSVG(); });
  });
}
