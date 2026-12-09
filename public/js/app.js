/* ============================================================
   VALMORÉ — app logic
   - Watches are drawn as SVG (no image files needed)
   - Live ticking hands on hero / feature / quick-view watches
   - Filterable catalogue, quick view, cart drawer (localStorage)
   ============================================================ */

/* ---------- Metal palettes ---------- */
const METALS = {
  gold:  ["#fbeab8", "#d4ad62", "#7d5f27"],
  rose:  ["#f8d3be", "#c98e72", "#6f4130"],
  steel: ["#ffffff", "#aeb2b8", "#4d5157"],
  onyx:  ["#5a5a5a", "#202020", "#050505"],
  plat:  ["#ffffff", "#d8dde3", "#8b939c"],
};

/* Catalogue lives in js/products.js (shared with the server) */

/* ---------- SVG watch generator ---------- */
let uid = 0;
function watchSVG(look, { live = false } = {}) {
  const id = "w" + uid++;
  const [m1, m2, m3] = METALS[look.metal];
  const ink = look.ink || "#f3ead8";
  const acc = look.accent;
  const cx = 100, cy = 160;

  // minute ticks + hour markers
  let ticks = "";
  for (let i = 0; i < 60; i++) {
    const a = (i * 6 * Math.PI) / 180;
    const isHour = i % 5 === 0;
    if (!isHour) {
      const r1 = 63, r2 = 60;
      ticks += `<line x1="${cx + r1 * Math.sin(a)}" y1="${cy - r1 * Math.cos(a)}" x2="${cx + r2 * Math.sin(a)}" y2="${cy - r2 * Math.cos(a)}" stroke="${ink}" stroke-opacity=".45" stroke-width=".6"/>`;
    }
  }
  const romans = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  let hours = "";
  for (let h = 0; h < 12; h++) {
    const a = (h * 30 * Math.PI) / 180;
    if (look.markers === "roman") {
      const r = 50;
      const big = h % 3 === 0;
      hours += `<text x="${cx + r * Math.sin(a)}" y="${cy - r * Math.cos(a) + 3.5}" text-anchor="middle" font-family="Cinzel, serif" font-size="${big ? 10 : 8}" fill="${ink}" transform="rotate(${h * 30} ${cx + r * Math.sin(a)} ${cy - r * Math.cos(a)})">${romans[h]}</text>`;
    } else if (look.markers === "dot") {
      const r = 54;
      hours += `<circle cx="${cx + r * Math.sin(a)}" cy="${cy - r * Math.cos(a)}" r="${h === 0 ? 4 : 3}" fill="#f3ead8" stroke="url(#${id}m)" stroke-width="1.2"/>`;
    } else if (look.markers === "diamond") {
      const r = 55;
      hours += `<rect x="${cx + r * Math.sin(a) - 2.4}" y="${cy - r * Math.cos(a) - 2.4}" width="4.8" height="4.8" fill="#fff" stroke="url(#${id}m)" stroke-width=".8" transform="rotate(45 ${cx + r * Math.sin(a)} ${cy - r * Math.cos(a)})"/>`;
    } else {
      const r1 = 61, r2 = h % 3 === 0 ? 46 : 50;
      hours += `<line x1="${cx + r1 * Math.sin(a)}" y1="${cy - r1 * Math.cos(a)}" x2="${cx + r2 * Math.sin(a)}" y2="${cy - r2 * Math.cos(a)}" stroke="url(#${id}m)" stroke-width="${h % 3 === 0 ? 4 : 2.6}" stroke-linecap="round"/>`;
    }
  }

  // diamond bezel
  let diamonds = "";
  if (look.diamonds) {
    for (let i = 0; i < 48; i++) {
      const a = (i * 7.5 * Math.PI) / 180;
      diamonds += `<circle cx="${cx + 76 * Math.sin(a)}" cy="${cy - 76 * Math.cos(a)}" r="3.3" fill="url(#${id}d)" stroke="#fff" stroke-opacity=".6" stroke-width=".3"/>`;
    }
  }

  // coloured bezel (diver / GMT)
  let bezel = "";
  if (look.bezel) {
    bezel = `<circle cx="${cx}" cy="${cy}" r="75" fill="none" stroke="${look.bezel[0]}" stroke-width="12"/>
      <path d="M ${cx} ${cy + 75} A 75 75 0 0 1 ${cx} ${cy - 75}" fill="none" stroke="${look.bezel[1]}" stroke-width="12"/>`;
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 * Math.PI) / 180;
      bezel += i === 0
        ? `<path d="M ${cx - 4} ${cy - 79} L ${cx + 4} ${cy - 79} L ${cx} ${cy - 72} Z" fill="${acc}"/>`
        : `<circle cx="${cx + 75 * Math.sin(a)}" cy="${cy - 75 * Math.cos(a)}" r="1.4" fill="${acc}"/>`;
    }
  }

  // guilloché pattern
  let guilloche = "";
  if (look.guilloche || look.skeleton) {
    for (let r = 8; r < 64; r += 4) guilloche += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${acc}" stroke-opacity=".08" stroke-width=".6"/>`;
    for (let i = 0; i < 36; i++) guilloche += `<line x1="${cx}" y1="${cy}" x2="${cx + 64 * Math.sin(i * 10 * Math.PI / 180)}" y2="${cy - 64 * Math.cos(i * 10 * Math.PI / 180)}" stroke="${acc}" stroke-opacity=".05" stroke-width=".5"/>`;
  }

  // complications
  let comp = "";
  if (look.tourbillon) {
    comp = `<g transform="translate(${cx} ${cy + 30})">
      <circle r="15" fill="#0a0908" stroke="url(#${id}m)" stroke-width="1.5"/>
      <g class="tb"><path d="M0 -12 L0 12 M-12 0 L12 0 M-8.5 -8.5 L8.5 8.5 M8.5 -8.5 L-8.5 8.5" stroke="url(#${id}m)" stroke-width="1.2"/>
      <circle r="5" fill="none" stroke="${acc}" stroke-width="1"/><circle r="1.6" fill="#b8243c"/></g></g>`;
  }
  if (look.chrono) {
    comp = [-26, 26].map(dx => `<g transform="translate(${cx + dx} ${cy + 18})">
      <circle r="14" fill="#0a1228" stroke="${acc}" stroke-opacity=".5" stroke-width=".8"/>
      ${[0, 90, 180, 270].map(d => `<line x1="0" y1="-12" x2="0" y2="-9" stroke="${acc}" transform="rotate(${d})"/>`).join("")}
      <line x1="0" y1="0" x2="0" y2="-11" stroke="${acc}" stroke-width="1.2" transform="rotate(${dx > 0 ? 60 : -40})"/>
      <circle r="1.5" fill="${acc}"/></g>`).join("");
  }
  if (look.moon) {
    comp = `<g transform="translate(${cx} ${cy + 26})">
      <path d="M-20 6 A 20 20 0 0 1 20 6 Z" fill="#1d3170" stroke="url(#${id}m)" stroke-width="1.2"/>
      <circle cx="-4" cy="-4" r="7" fill="url(#${id}m)"/>
      <circle cx="10" cy="-10" r=".9" fill="#fff"/><circle cx="-14" cy="-2" r=".7" fill="#fff"/><circle cx="6" cy="0" r=".6" fill="#fff"/></g>`;
  }
  if (look.skeleton) {
    comp = `<g stroke="url(#${id}m)" fill="none" stroke-width="1.1" opacity=".9">
      <circle cx="${cx - 22}" cy="${cy + 20}" r="16"/><circle cx="${cx - 22}" cy="${cy + 20}" r="11" stroke-dasharray="2 2"/>
      <circle cx="${cx + 24}" cy="${cy - 18}" r="13"/><circle cx="${cx + 24}" cy="${cy - 18}" r="8" stroke-dasharray="1.5 1.5"/>
      <circle cx="${cx + 18}" cy="${cy + 28}" r="9"/>
      <path d="M${cx - 50} ${cy - 30} Q ${cx} ${cy - 10} ${cx + 48} ${cy + 40}"/>
      <path d="M${cx - 45} ${cy + 40} Q ${cx - 10} ${cy - 5} ${cx + 10} ${cy - 50}"/></g>
      <circle cx="${cx - 22}" cy="${cy + 20}" r="2" fill="#b8243c"/><circle cx="${cx + 24}" cy="${cy - 18}" r="2" fill="#b8243c"/>`;
  }

  // strap / bracelet
  let strap;
  if (look.bracelet) {
    let links = "";
    for (let y = 2; y < 84; y += 11) links += `<rect x="70" y="${y}" width="60" height="9.5" rx="2" fill="url(#${id}mh)"/><rect x="88" y="${y}" width="24" height="9.5" rx="1.5" fill="url(#${id}m)"/>`;
    for (let y = 238; y < 320; y += 11) links += `<rect x="70" y="${y}" width="60" height="9.5" rx="2" fill="url(#${id}mh)"/><rect x="88" y="${y}" width="24" height="9.5" rx="1.5" fill="url(#${id}m)"/>`;
    strap = links;
  } else {
    strap = `<path d="M70 0 H130 L134 92 H66 Z" fill="${look.strap}"/><path d="M66 228 H134 L130 320 H70 Z" fill="${look.strap}"/>
      <path d="M73 0 L70 90 M127 0 L130 90 M70 230 L73 320 M130 230 L127 320" stroke="${acc}" stroke-opacity=".5" stroke-width=".8" stroke-dasharray="3 3"/>
      <path d="M70 0 H130 L134 92 H66 Z M66 228 H134 L130 320 H70 Z" fill="url(#${id}sh)"/>`;
  }

  const handInk = look.ink ? (look.accent === "#2b4a9a" ? "#2b4a9a" : "url(#" + id + "m)") : `url(#${id}m)`;

  return `<svg class="watch" viewBox="0 0 200 320" xmlns="http://www.w3.org/2000/svg" ${live ? "data-live" : ""} aria-hidden="true">
  <defs>
    <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m1}"/><stop offset=".5" stop-color="${m2}"/><stop offset="1" stop-color="${m3}"/></linearGradient>
    <linearGradient id="${id}mh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${m3}"/><stop offset=".5" stop-color="${m1}"/><stop offset="1" stop-color="${m3}"/></linearGradient>
    <radialGradient id="${id}dial" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${look.dial[0]}"/><stop offset="1" stop-color="${look.dial[1]}"/></radialGradient>
    <radialGradient id="${id}d" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dfe8f2"/><stop offset="1" stop-color="#9fb0c4"/></radialGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
  </defs>
  ${strap}
  <rect x="62" y="74" width="76" height="26" rx="6" fill="url(#${id}m)"/>
  <rect x="62" y="220" width="76" height="26" rx="6" fill="url(#${id}m)"/>
  <rect x="176" y="148" width="14" height="24" rx="3" fill="url(#${id}mh)"/>
  <rect x="186" y="150" width="2" height="20" fill="${m3}" opacity=".5"/>
  <circle cx="${cx}" cy="${cy}" r="84" fill="url(#${id}m)"/>
  <circle cx="${cx}" cy="${cy}" r="80" fill="none" stroke="${m3}" stroke-opacity=".6" stroke-width="1"/>
  ${bezel}${diamonds}
  <circle cx="${cx}" cy="${cy}" r="68" fill="${m3}"/>
  <circle cx="${cx}" cy="${cy}" r="66" fill="url(#${id}dial)"/>
  ${guilloche}${ticks}${hours}
  <text x="${cx}" y="${cy - 26}" text-anchor="middle" font-family="Cinzel, serif" font-size="7.5" letter-spacing="2" fill="${look.ink ? look.accent : "url(#" + id + "m)"}">VALMORÉ</text>
  <path d="M${cx - 6} ${cy - 40} l2 -6 2 3 2 -5 2 5 2 -3 2 6 z" fill="${look.ink ? look.accent : "url(#" + id + "m)"}"/>
  ${look.chrono || look.moon || look.tourbillon || look.skeleton ? "" : `<text x="${cx}" y="${cy + 30}" text-anchor="middle" font-family="Cormorant Garamond, serif" font-style="italic" font-size="7" fill="${ink}" opacity=".7">Genève</text>`}
  ${comp}
  <g class="h-hour" transform="rotate(305 ${cx} ${cy})"><path d="M${cx - 3} ${cy + 8} L${cx} ${cy - 36} L${cx + 3} ${cy + 8} Z" fill="${handInk}"/></g>
  <g class="h-min" transform="rotate(60 ${cx} ${cy})"><path d="M${cx - 2.2} ${cy + 10} L${cx} ${cy - 54} L${cx + 2.2} ${cy + 10} Z" fill="${handInk}"/></g>
  <g class="h-sec" transform="rotate(200 ${cx} ${cy})"><line x1="${cx}" y1="${cy + 14}" x2="${cx}" y2="${cy - 60}" stroke="#b8243c" stroke-width="1"/><circle cx="${cx}" cy="${cy + 12}" r="2.5" fill="#b8243c"/></g>
  <circle cx="${cx}" cy="${cy}" r="3.6" fill="url(#${id}m)"/><circle cx="${cx}" cy="${cy}" r="1.3" fill="#b8243c"/>
  <path d="M${cx - 58} ${cy - 30} A 66 66 0 0 1 ${cx + 30} ${cy - 59} A 90 90 0 0 0 ${cx - 58} ${cy - 30} Z" fill="url(#${id}g)"/>
  <circle cx="${cx}" cy="${cy}" r="66" fill="url(#${id}g)" opacity=".5"/>
</svg>`;
}

/* ---------- Live clock hands ---------- */
function tick() {
  const now = new Date();
  const ms = now.getMilliseconds();
  const s = now.getSeconds() + ms / 1000;
  const m = now.getMinutes() + s / 60;
  const h = (now.getHours() % 12) + m / 60;
  document.querySelectorAll("svg[data-live]").forEach(svg => {
    svg.querySelector(".h-hour").setAttribute("transform", `rotate(${h * 30} 100 160)`);
    svg.querySelector(".h-min").setAttribute("transform", `rotate(${m * 6} 100 160)`);
    svg.querySelector(".h-sec").setAttribute("transform", `rotate(${s * 6} 100 160)`);
    const tb = svg.querySelector(".tb");
    if (tb) tb.setAttribute("transform", `rotate(${(s * 6) % 360})`);
  });
  requestAnimationFrame(tick);
}

/* ---------- Helpers ---------- */
const $ = sel => document.querySelector(sel);
const fmt = formatNPR; // Nepali Rupees, e.g. Rs. 65,50,000
const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(url, options = {}) {
  const res = await fetch(url, {
    method: options.method || "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: "same-origin",
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || "Something went wrong. Is the server running?");
  return data;
}
const byId = id => PRODUCTS.find(p => p.id === id);

let toastTimer;
function toast(html) {
  const t = $("#toast");
  t.innerHTML = html;
  t.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("is-show"), 2600);
}

/* Realistic studio render when 3D is available, SVG drawing otherwise */
const art = p => (window.WatchArt ? window.WatchArt.img(p) : watchSVG(p.look));

/* ---------- Render catalogue ---------- */
const favs = new Set(JSON.parse(localStorage.getItem("valmore-favs") || "[]"));
function renderGrid() {
  $("#productGrid").innerHTML = PRODUCTS.map(p => `
    <article class="card reveal" data-cat="${p.cat.join(" ")}">
      ${p.badge ? `<span class="card__badge">${p.badge}</span>` : ""}
      <button class="card__fav ${favs.has(p.id) ? "is-on" : ""}" data-fav="${p.id}" aria-label="Add to wishlist">${favs.has(p.id) ? "♥" : "♡"}</button>
      <div class="card__media" data-quick="${p.id}">
        <span class="card__pedestal"></span>
        ${art(p)}
        <span class="card__quick">Quick View</span>
      </div>
      <div class="card__body">
        <span class="card__line">${p.line} Collection</span>
        <h3 class="card__name">${p.name}</h3>
        <p class="card__spec">${p.specs.Case}</p>
        <div class="card__row">
          <p class="card__price">${fmt(p.price)}</p>
          <button class="card__add" data-add="${p.id}" aria-label="Add ${p.name} to selection">
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M6 7h12l-1 13H7L6 7Z M9 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>`).join("");
}

/* ---------- Cart ---------- */
let cart = JSON.parse(localStorage.getItem("valmore-cart") || "{}");
function saveCart() { localStorage.setItem("valmore-cart", JSON.stringify(cart)); }

function renderCart() {
  const ids = Object.keys(cart).filter(id => byId(id));
  const count = ids.reduce((n, id) => n + cart[id], 0);
  const total = ids.reduce((n, id) => n + cart[id] * byId(id).price, 0);
  const countEl = $("#cartCount");
  countEl.textContent = count;
  countEl.classList.remove("bump"); void countEl.offsetWidth; countEl.classList.add("bump");
  $("#cartTotal").textContent = fmt(total);
  $("#cartItems").innerHTML = ids.length
    ? ids.map(id => {
        const p = byId(id);
        return `<div class="citem">
          <div class="citem__img">${art(p)}</div>
          <div>
            <div class="citem__name">${p.name}</div>
            <div class="citem__price">${fmt(p.price)}</div>
            <div class="qty"><button data-dec="${id}" aria-label="Decrease">−</button><span>${cart[id]}</span><button data-inc="${id}" aria-label="Increase">+</button></div>
          </div>
          <button class="citem__remove" data-remove="${id}">Remove</button>
        </div>`;
      }).join("")
    : `<div class="drawer__empty"><em>Your selection awaits</em>Discover a timepiece worthy of your legacy.</div>`;
}

function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  saveCart(); renderCart();
  toast(`<b>${byId(id).name}</b> added to your selection`);
}

function openCart() { $("#drawer").classList.add("is-open"); $("#overlay").classList.add("is-open"); document.body.classList.add("locked"); }
function closeCart() { $("#drawer").classList.remove("is-open"); $("#overlay").classList.remove("is-open"); document.body.classList.remove("locked"); }

/* ---------- Quick view ---------- */
let modalId = null;
function openModal(id) {
  const p = byId(id);
  modalId = id;
  clearTimeout(modalTimer);
  if (window.WatchArt) window.WatchArt.mountLive($("#modalVisual"), p, { halfHeight: 3.1, halfWidth: 2.3 });
  else $("#modalVisual").innerHTML = watchSVG(p.look, { live: true });
  $("#modalTag").textContent = p.line + " Collection" + (p.badge ? " · " + p.badge : "");
  $("#modalName").textContent = p.name;
  $("#modalPrice").textContent = fmt(p.price);
  $("#modalDesc").textContent = p.desc;
  $("#modalSpecs").innerHTML = Object.entries(p.specs).map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join("");
  $("#modal").classList.add("is-open");
  $("#modal").setAttribute("aria-hidden", "false");
  document.body.classList.add("locked");
}
let modalTimer;
function closeModal() {
  if (!$("#modal").classList.contains("is-open")) return;
  clearTimeout(modalTimer);
  modalTimer = setTimeout(() => window.WatchArt && window.WatchArt.unmountLive($("#modalVisual")), 450);
  $("#modal").classList.remove("is-open");
  $("#modal").setAttribute("aria-hidden", "true");
  document.body.classList.remove("locked");
}

/* ---------- Generic modals (auth / account / checkout) ---------- */
function openDialog(id) {
  const m = document.getElementById(id);
  m.classList.add("is-open"); m.setAttribute("aria-hidden", "false");
  document.body.classList.add("locked");
}
function closeDialog(m) {
  m.classList.remove("is-open"); m.setAttribute("aria-hidden", "true");
  if (!document.querySelector(".modal.is-open, .drawer.is-open")) document.body.classList.remove("locked");
}
function setError(form, msg) { const e = form.querySelector("[data-error]"); if (e) e.textContent = msg || ""; }
function setBusy(btn, busy, label) {
  btn.disabled = busy;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || "Please wait…"; }
  else if (btn.dataset.label) btn.textContent = btn.dataset.label;
}

/* ---------- Accounts ---------- */
let user = null;
let afterLogin = null; // e.g. continue to checkout once logged in

function renderUser() {
  const btn = $("#accountBtn");
  $("#accountLabel").textContent = user ? user.name.split(" ")[0] : "Login / Sign Up";
  btn.classList.toggle("is-in", !!user);
  btn.setAttribute("aria-label", user ? "My account" : "Login or sign up");
}

function showAuthTab(tab) {
  document.querySelectorAll(".auth__tab").forEach(t => t.classList.toggle("is-active", t.dataset.tab === tab));
  $("#loginForm").hidden = tab !== "login";
  $("#signupForm").hidden = tab !== "signup";
}

function openAuth(tab = "login", eyebrow = "Welcome to the Maison") {
  $("#authEyebrow").textContent = eyebrow;
  showAuthTab(tab);
  openDialog("authModal");
}

const STATUS_CLASS = { "Pending Verification": "pending", "Payment Confirmed": "confirmed", Shipped: "shipped", Delivered: "delivered", Cancelled: "cancelled" };
async function openAccount() {
  $("#accName").textContent = user.name;
  $("#accEmail").textContent = user.email;
  $("#accOrders").innerHTML = `<p class="acc__empty">Loading your orders…</p>`;
  openDialog("accountModal");
  try {
    const { orders } = await api("/api/orders/mine");
    $("#accOrders").innerHTML = orders.length ? orders.map(o => `
      <div class="acc__order">
        <div class="acc__order-top"><strong>${escapeHTML(o.order_no)}</strong><span class="status status--${STATUS_CLASS[o.status] || "pending"}">${escapeHTML(o.status)}</span></div>
        <small>${o.items.map(i => escapeHTML(i.product_name) + " × " + i.quantity).join(", ")}</small>
        <div class="acc__order-top"><small>${escapeHTML(o.created_at)}</small><span class="gold">${fmt(o.total_npr)}</span></div>
      </div>`).join("") : `<p class="acc__empty">No orders yet — your first heirloom awaits.</p>`;
  } catch (e) { $("#accOrders").innerHTML = `<p class="acc__empty">${escapeHTML(e.message)}</p>`; }
}

async function submitAuth(form, url) {
  const btn = form.querySelector("[type=submit]");
  setError(form, ""); setBusy(btn, true);
  try {
    const data = await api(url, { method: "POST", body: Object.fromEntries(new FormData(form)) });
    user = data.user; renderUser(); form.reset();
    closeDialog($("#authModal"));
    toast(`Welcome, <b>${escapeHTML(user.name.split(" ")[0])}</b>`);
    if (afterLogin) { const fn = afterLogin; afterLogin = null; setTimeout(fn, 350); }
  } catch (e) { setError(form, e.message); }
  finally { setBusy(btn, false); }
}

/* ---------- Checkout (eSewa) ---------- */
function cartLines() {
  return Object.keys(cart).filter(id => byId(id)).map(id => ({ p: byId(id), qty: cart[id] }));
}
function openCheckout() {
  const lines = cartLines();
  if (!lines.length) return toast("Your selection is empty");
  if (!user) {
    afterLogin = openCheckout;
    closeCart();
    return openAuth("login", "Please login to place your order");
  }
  const total = lines.reduce((n, l) => n + l.p.price * l.qty, 0);
  $("#checkoutItems").innerHTML = lines.map(l => `
    <div class="co-item">
      <div class="co-item__img">${art(l.p)}</div>
      <div><div class="co-item__name">${l.p.name}</div><small>Qty ${l.qty}</small></div>
      <div class="co-item__price">${fmt(l.p.price * l.qty)}</div>
    </div>`).join("");
  $("#checkoutTotal").textContent = fmt(total);
  $("#esewaAmount").textContent = fmt(total);
  const f = $("#checkoutForm"), el = f.elements; // note: f.name is the form's own name, so use elements[]
  if (!el["name"].value) el["name"].value = user.name;
  if (!el["phone"].value && user.phone) el["phone"].value = user.phone;
  if (!el["payerEsewa"].value && user.phone) el["payerEsewa"].value = user.phone;
  setError(f, "");
  f.hidden = false; $("#orderSuccess").hidden = true;
  closeCart();
  openDialog("checkoutModal");
}

async function placeOrder(e) {
  e.preventDefault();
  const form = e.target, btn = $("#placeOrderBtn");
  setError(form, ""); setBusy(btn, true, "Placing order…");
  try {
    const body = Object.fromEntries(new FormData(form));
    body.items = cartLines().map(l => ({ id: l.p.id, qty: l.qty }));
    const { order } = await api("/api/orders", { method: "POST", body });
    cart = {}; saveCart(); renderCart();
    form.reset();
    $("#successNo").textContent = order.order_no;
    $("#successTotal").textContent = fmt(order.total_npr);
    form.hidden = true; $("#orderSuccess").hidden = false;
  } catch (err) {
    if (/log in/i.test(err.message)) { user = null; renderUser(); afterLogin = openCheckout; closeDialog($("#checkoutModal")); openAuth("login", "Please login to place your order"); }
    else setError(form, err.message);
  } finally { setBusy(btn, false); }
}

/* ---------- Scroll reveal & counters ---------- */
function setupReveal() {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      const num = e.target.querySelector("[data-count]");
      if (num) countUp(num);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach((el, i) => {
    el.style.transitionDelay = (el.classList.contains("card") ? (i % 4) * 0.08 : 0) + "s";
    io.observe(el);
  });
}
function countUp(el) {
  const target = +el.dataset.count, start = performance.now(), dur = 1800;
  const step = now => {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- Testimonials ---------- */
function setupQuotes() {
  const quotes = document.querySelectorAll(".quote");
  const dots = document.querySelectorAll("#quoteDots button");
  let i = 0, timer;
  const show = n => {
    i = n;
    quotes.forEach((q, k) => q.classList.toggle("is-active", k === n));
    dots.forEach((d, k) => d.classList.toggle("is-active", k === n));
  };
  const auto = () => { clearInterval(timer); timer = setInterval(() => show((i + 1) % quotes.length), 6000); };
  dots.forEach((d, k) => d.addEventListener("click", () => { show(k); auto(); }));
  auto();
}

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Hero watch is a live 3D viewer mounted by js/shop3d.js; SVG only as a fallback
  if (!window.WatchArt) $("#heroWatch").innerHTML = watchSVG(PRODUCTS[0].look, { live: true });
  $("#featureWatch").innerHTML = art(PRODUCTS[4]);
  renderGrid();
  renderCart();
  setupReveal();
  setupQuotes();
  requestAnimationFrame(tick);

  // Hero reveals immediately
  setTimeout(() => document.querySelectorAll(".hero .reveal").forEach((el, i) => {
    el.style.transitionDelay = i * 0.12 + "s"; el.classList.add("is-in");
  }), 150);

  // Session + config from the server
  api("/api/auth/me").then(d => { user = d.user; renderUser(); }).catch(() => {});
  api("/api/config").then(c => { $("#esewaId").textContent = c.esewaId; }).catch(() => {});

  // Account / auth
  $("#accountBtn").addEventListener("click", () => user ? openAccount() : openAuth());
  document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => showAuthTab(b.dataset.tab)));
  $("#loginForm").addEventListener("submit", e => { e.preventDefault(); submitAuth(e.target, "/api/auth/login"); });
  $("#signupForm").addEventListener("submit", e => { e.preventDefault(); submitAuth(e.target, "/api/auth/signup"); });
  $("#logoutBtn").addEventListener("click", async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    user = null; renderUser(); closeDialog($("#accountModal")); toast("You have been logged out");
  });
  document.querySelectorAll("#authModal, #accountModal, #checkoutModal").forEach(m => {
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-close]")) closeDialog(m); });
  });

  // Checkout
  $("#checkoutForm").addEventListener("submit", placeOrder);
  $("#copyEsewa").addEventListener("click", () => {
    navigator.clipboard?.writeText($("#esewaId").textContent).then(() => toast("eSewa ID <b>copied</b>"), () => {});
  });

  // Nav
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  $("#burger").addEventListener("click", e => {
    e.currentTarget.classList.toggle("is-open");
    $("#mobileMenu").classList.toggle("is-open");
  });
  document.querySelectorAll("#mobileMenu a").forEach(a => a.addEventListener("click", () => {
    $("#burger").classList.remove("is-open"); $("#mobileMenu").classList.remove("is-open");
  }));

  // Filters
  $("#filters").addEventListener("click", e => {
    const btn = e.target.closest(".filter");
    if (!btn) return;
    document.querySelectorAll(".filter").forEach(b => b.classList.toggle("is-active", b === btn));
    const f = btn.dataset.filter;
    document.querySelectorAll(".card").forEach(c => {
      c.classList.toggle("is-hidden", f !== "all" && !c.dataset.cat.split(" ").includes(f));
    });
  });

  // Delegated clicks
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-add],[data-quick],[data-fav],[data-inc],[data-dec],[data-remove]");
    if (!t) return;
    const d = t.dataset;
    if (d.add) addToCart(d.add);
    else if (d.quick) openModal(d.quick);
    else if (d.fav) {
      favs.has(d.fav) ? favs.delete(d.fav) : favs.add(d.fav);
      localStorage.setItem("valmore-favs", JSON.stringify([...favs]));
      t.classList.toggle("is-on"); t.textContent = favs.has(d.fav) ? "♥" : "♡";
      toast(favs.has(d.fav) ? `<b>${byId(d.fav).name}</b> saved to your wishlist` : "Removed from wishlist");
    }
    else if (d.inc) { cart[d.inc]++; saveCart(); renderCart(); }
    else if (d.dec) { cart[d.dec]--; if (cart[d.dec] <= 0) delete cart[d.dec]; saveCart(); renderCart(); }
    else if (d.remove) { delete cart[d.remove]; saveCart(); renderCart(); }
  });

  // Cart drawer
  $("#cartBtn").addEventListener("click", openCart);
  $("#closeCart").addEventListener("click", closeCart);
  $("#overlay").addEventListener("click", closeCart);
  $("#checkoutBtn").addEventListener("click", openCheckout);

  // Modal
  $("#closeModal").addEventListener("click", closeModal);
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
  $("#modalAdd").addEventListener("click", () => { addToCart(modalId); closeModal(); });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    closeModal(); closeCart();
    document.querySelectorAll(".modal.is-open").forEach(closeDialog);
  });

  // Newsletter
  $("#newsletter").addEventListener("submit", e => {
    e.preventDefault();
    e.target.reset();
    toast("Welcome to the <b>Collector's Circle</b>");
  });
});
