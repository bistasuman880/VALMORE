/* ============================================================
   VALMORÉ — product catalogue (prices in Nepali Rupees)
   Shared by the browser (global PRODUCTS) and the server
   (require), so the server always recalculates order totals.
   ============================================================ */
const PRODUCTS = [
  {
    id: "sovereign", name: "Sovereign Tourbillon", line: "Sovereign", cat: ["men", "limited"], price: 6550000, badge: "Limited · 88 pcs",
    desc: "Our flagship grand complication. A flying tourbillon visible through a hand-guilloché onyx dial, framed in solid 18K yellow gold.",
    specs: { Case: "42mm 18K yellow gold", Movement: "Calibre V-1887 Tourbillon", Reserve: "72 hours", Water: "30m", Strap: "Black alligator" },
    look: { metal: "gold", dial: ["#1d1a14", "#050505"], accent: "#d4ad62", markers: "roman", strap: "#151210", tourbillon: true, guilloche: true },
  },
  {
    id: "regent", name: "Regent Chronograph", line: "Regent", cat: ["men"], price: 2550000,
    desc: "A column-wheel chronograph with a deep royal-blue sunburst dial and twin sub-registers, built for the modern sovereign.",
    specs: { Case: "41mm polished steel", Movement: "Calibre V-24 Chronograph", Reserve: "60 hours", Water: "100m", Strap: "Steel bracelet" },
    look: { metal: "steel", dial: ["#1f3a78", "#0a1530"], accent: "#e8cf94", markers: "baton", bracelet: true, chrono: true },
  },
  {
    id: "empress", name: "Empress Moonphase", line: "Empress", cat: ["women"], price: 3565000, badge: "New",
    desc: "A celestial moonphase in lapis and gold, encircled by 48 brilliant-cut diamonds set by hand on a rose gold bezel.",
    specs: { Case: "36mm 18K rose gold", Movement: "Calibre V-12 Moonphase", Diamonds: "48 · 1.2 ct", Water: "30m", Strap: "Burgundy satin" },
    look: { metal: "rose", dial: ["#f6efe6", "#d8c8b4"], accent: "#8a5a44", markers: "roman", strap: "#4a1420", diamonds: true, moon: true, ink: "#3a2a20" },
  },
  {
    id: "duke", name: "Duke GMT", line: "Duke", cat: ["men"], price: 1915000,
    desc: "Two time zones at a glance. A burgundy and onyx ceramic bezel crowns a slate dial with luminous gold-framed indices.",
    specs: { Case: "40mm steel & gold", Movement: "Calibre V-30 GMT", Reserve: "70 hours", Water: "100m", Strap: "Two-tone bracelet" },
    look: { metal: "gold", dial: ["#2b2b2b", "#0d0d0d"], accent: "#c9a45c", markers: "dot", bracelet: true, bezel: ["#4a1420", "#111"] },
  },
  {
    id: "monarch", name: "Monarch Skeleton", line: "Monarch", cat: ["men", "limited"], price: 5375000, badge: "Limited · 50 pcs",
    desc: "Every bridge open to the eye. A fully skeletonised hand-engraved movement suspended within a platinum case.",
    specs: { Case: "43mm 950 platinum", Movement: "Calibre V-9 Skeleton", Reserve: "80 hours", Water: "30m", Strap: "Midnight alligator" },
    look: { metal: "plat", dial: ["#2a2620", "#0b0a08"], accent: "#e8cf94", markers: "roman", strap: "#10141c", skeleton: true },
  },
  {
    id: "baroness", name: "Baroness Diamond", line: "Baroness", cat: ["women"], price: 2900000,
    desc: "Mother-of-pearl dial, a diamond-paved bezel and a slender gold bracelet — evening elegance, reimagined.",
    specs: { Case: "34mm 18K yellow gold", Movement: "Calibre V-7 Automatic", Diamonds: "60 · 1.6 ct", Water: "30m", Strap: "Gold bracelet" },
    look: { metal: "gold", dial: ["#fffdf8", "#e9e1f0"], accent: "#b38b45", markers: "diamond", bracelet: true, diamonds: true, ink: "#5a4a2a" },
  },
  {
    id: "admiral", name: "Admiral Diver", line: "Admiral", cat: ["men"], price: 1595000,
    desc: "Forged for the deep. A unidirectional emerald ceramic bezel, 300m water resistance and a luminous onyx dial.",
    specs: { Case: "42mm black DLC titanium", Movement: "Calibre V-40 Automatic", Reserve: "70 hours", Water: "300m", Strap: "Black rubber" },
    look: { metal: "onyx", dial: ["#0f2a22", "#04100c"], accent: "#c9a45c", markers: "baton", strap: "#0c0c0c", bezel: ["#0f3a2c", "#0f3a2c"] },
  },
  {
    id: "heiress", name: "Heiress Classic", line: "Heiress", cat: ["women", "limited"], price: 2280000, badge: "Limited · 120 pcs",
    desc: "A tribute to our founder's daughter: an ivory enamel dial with blued-steel hands, on soft ivory leather.",
    specs: { Case: "35mm 18K rose gold", Movement: "Calibre V-7 Automatic", Dial: "Grand feu enamel", Water: "30m", Strap: "Ivory calfskin" },
    look: { metal: "rose", dial: ["#fbf6ea", "#efe4cc"], accent: "#2b4a9a", markers: "roman", strap: "#e9dcc2", ink: "#2b2418" },
  },
];

/* Realistic 3D build of each watch (used by js/watch3d.js) */
const WATCH_3D = {
  sovereign: { metal: "gold", bezel: "polished", dial: "#15120e", dialStyle: "guilloche", indices: "roman", print: "gold", printMetal: true,
    hands: "dauphine", seconds: "gold", strap: "leather", strapColor: "#1a120d", stitch: "#cdb68a", complication: "tourbillon", subtitle: "Tourbillon Volant" },
  regent: { metal: "steel", bezel: "fluted", dial: "#163a8e", dialStyle: "sunburst", indices: "baton", print: "steel", printMetal: true, lume: true,
    hands: "sword", seconds: "#d9b26a", subdial: "#d3d6dc", strap: "bracelet", complication: "chrono", subtitle: "Chronographe" },
  empress: { metal: "rose", bezel: "diamond", dial: "#efe4d8", dialStyle: "mop", indices: "roman", print: "rose", printMetal: true,
    hands: "leaf", seconds: "rose", strap: "leather", strapColor: "#5a1626", stitch: "#ecc9b6", complication: "moon", subtitle: "Phases de Lune" },
  duke: { metal: "steel", bezelMetal: "gold", bezel: "gmt", bezelColors: ["#141416", "#5c1828"], dial: "#202329", dialStyle: "sunburst", indices: "dot", print: "gold", printMetal: true, lume: true,
    hands: "sword", seconds: "#c9a45c", strap: "bracelet", braceletCenter: "gold", complication: "date", subtitle: "GMT · Automatic" },
  monarch: { metal: "plat", bezel: "polished", dial: "#1a1916", dialStyle: "skeleton", indices: "roman", print: "plat", printMetal: true,
    hands: "dauphine", seconds: "#b8243c", strap: "leather", strapColor: "#121a2c", stitch: "#9aa7bb", complication: "skeleton", subtitle: "Squelette" },
  baroness: { metal: "gold", bezel: "diamond", dial: "#f8f3ee", dialStyle: "mop", indices: "diamond", print: "gold", printMetal: true,
    hands: "leaf", seconds: "gold", strap: "bracelet", complication: null, subtitle: "Joaillerie" },
  admiral: { metal: "onyx", bezel: "diver", bezelColors: ["#0d3a2b"], dial: "#0b2a20", dialStyle: "sunburst", indices: "baton", print: "steel", printMetal: true, lume: true,
    hands: "sword", seconds: "#c9a45c", strap: "rubber", strapColor: "#141414", complication: "date", subtitle: "300M · Automatic" },
  heiress: { metal: "rose", bezel: "polished", dial: "#f6efdf", dialStyle: "lacquer", indices: "roman", print: "#1e2b55", printMetal: false,
    hands: "leaf", handBlued: true, seconds: "#1e3f9a", strap: "leather", strapColor: "#e4d5bb", stitch: "#f6efdf", complication: null, subtitle: "Émail Grand Feu" },
};
PRODUCTS.forEach(p => { p.r3d = WATCH_3D[p.id]; });

/** Format a number as Nepali Rupees with lakh/crore grouping: Rs. 65,50,000 */
function formatNPR(n) {
  return "Rs. " + Number(n).toLocaleString("en-IN");
}

if (typeof module !== "undefined") module.exports = { PRODUCTS, formatNPR };
