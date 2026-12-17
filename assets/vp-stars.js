// vp-stars.js — per-town victory-point plaque, inside the bottom of the hex.
//
// A wide rounded plaque whose BACKGROUND is the owning player's colour, with a
// cream frame, a star on the left and the VP number on the right. It sits across
// the bottom of the town's hex and scales with the tile's on-screen size.
//
// Framework-agnostic: DOM diffing + positioning only. Feed it, once per frame,
// the badges to show. Building the list is a few lines — see README.
//
// Usage:
//   const vp = new VpStarLayer(boardContainerEl);
//   vp.update(badges);   // [{ key, x, y, value, color, scale, visible }]
//   vp.dispose();
//
//   x, y    page coords for the plaque centre. Bottom of the hex:
//           x = tileScreenBox.x, y = tileScreenBox.y + tileScreenBox.r * 0.55
//   value   victory points the town produces
//   color   CSS colour of the owning player (plaque background)
//   scale   size relative to the tile (use tileScreenBox.r / 30); optional, def 1
//   visible whether the tile is on-screen

export class VpStarLayer {
  constructor(container) {
    const layer = document.createElement("div");
    layer.className = "vp-star-layer";
    Object.assign(layer.style, {
      position: "fixed",
      inset: "0",
      pointerEvents: "none",
      overflow: "hidden",
      zIndex: "5",
    });
    (container || document.body).appendChild(layer);
    this.layer = layer;
    this.badges = new Map();
  }

  update(badges) {
    const seen = new Set();
    for (const b of badges) {
      if (!b.visible || !(b.value > 0)) continue;
      seen.add(b.key);
      let rec = this.badges.get(b.key);
      if (!rec) rec = this._make(b.key);
      if (rec.color !== b.color) {
        rec.el.style.setProperty("--vp", b.color);
        rec.color = b.color;
      }
      if (rec.value !== b.value) {
        rec.numEl.textContent = String(b.value);
        rec.value = b.value;
      }
      const s = b.scale || 1;
      rec.el.style.transform =
        `translate(${b.x}px, ${b.y}px) translate(-50%, -50%) scale(${s})`;
    }
    for (const [key, rec] of this.badges) {
      if (!seen.has(key)) {
        rec.el.remove();
        this.badges.delete(key);
      }
    }
  }

  _make(key) {
    const el = document.createElement("div");
    el.className = "vp-star";
    el.innerHTML =
      '<svg class="vp-star-ic" viewBox="-13 -13 26 26" aria-hidden="true">' +
      '<path d="M0,-12 L3.5,-3.7 12.4,-3.7 5.2,2.1 7.6,10.8 0,5.6 -7.6,10.8 -5.2,2.1 -12.4,-3.7 -3.5,-3.7 Z" ' +
      'fill="#ffe9b0" stroke="#2a1708" stroke-width="2" stroke-linejoin="round"/>' +
      "</svg>" +
      '<span class="vp-num">0</span>';
    const rec = { el, numEl: el.querySelector(".vp-num"), value: null, color: null };
    this.layer.appendChild(el);
    this.badges.set(key, rec);
    return rec;
  }

  clear() {
    for (const [, rec] of this.badges) rec.el.remove();
    this.badges.clear();
  }
  dispose() {
    this.clear();
    this.layer.remove();
  }
}
