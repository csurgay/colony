// tutorial.js — animated on-board tutorial for New World Colony.
//
// Guides new players by ANIMATING on the live board: pans the camera to real
// tiles, draws a pulsing ring on the highlighted hex, and floats the game's own
// resource / star icons rising off the tile — paired with a rule and a strategy
// hint in a coach panel. UI steps (resource bar, scoreboard) use a spotlight.
//
// Wiring (see README): index.readable.js imports { initTutorial } and calls
//   initTutorial({ get board(){return boardView}, get ui(){return gameUI} });
// plus <link rel="stylesheet" href="./assets/tutorial.css"> in index.html.

const SEEN_KEY = "nwc.tutorialSeen";
const ICON = {
  food: "art/ios/Food.png",
  wood: "art/ios/Wood.png",
  stone: "art/ios/Stone.png",
  gold: "art/ios/Gold.png",
  star: "art/ios/Capital.png",
};
// TerrainType: Field=0, Forest=1, Mountain=2, Water=3

// ---- lesson content -------------------------------------------------------
const STEPS = [
  {
    title: "Welcome to New World Colony",
    text: "Let's learn by playing. I'll guide every move — only the glowing hex is active, so you can't go wrong.",
    mode: "intro",
  },
  {
    title: "Claim your first territory",
    text: "Each player claims one starting hex. When it's your turn, tap the glowing hex — only that one is active.",
    hint: "Tip: a strong start has grassland (food), a forest (wood) and a mountain (stone) nearby.",
    practice: { targets: "goodStart" },
  },
  {
    title: "Settle next to your land",
    text: "On your turn you expand by settling a hex next to your territory. Tap the glowing hex to settle it (tap once to select, again to confirm).",
    hint: "Tip: grow toward the resources you're short on — food, wood, stone or gold.",
    practice: { targets: "actionable" },
  },
  {
    title: "Expand your borders",
    text: "Keep growing — settle another hex next to your land. Tap the glowing hex.",
    hint: "Tip: take the terrain you lack, and deny good land to your rivals.",
    practice: { targets: "actionable" },
  },
  {
    title: "Resources & victory stars",
    text: "The bar shows Food, Wood, Stone and Gold with your per-turn income. Towns earn victory stars — the plaque under each town, in your colour. Reach the star target to win.",
    target: { sel: ".resource-bar, .bottom-centre" },
  },
  {
    title: "Build a town",
    text: "Tap the glowing hex, then choose Town from the build menu. (Short on resources? Use Skip step.)",
    hint: "Tip: place towns where they're easy to defend — behind your lines or walls.",
    practice: { targets: "ownForBuild", detect: "struct", lock: false },
  },
  {
    title: "Conquer a neighbour",
    text: "With a fort beside an enemy, tap their hex twice to invade and capture it. (Not possible yet? Skip step — you'll do it in a real match.)",
    hint: "Tip: soften a border first — stone walls (15) are far tougher than wood (5).",
    practice: { targets: "invadable", detect: "enemy", lock: false },
  },
  {
    title: "You're ready",
    text: "Settle strong land, expand, build towns for stars, and conquer when you can. Out-score your rivals — good luck!",
    mode: "intro",
  },
];

// ---- engine ---------------------------------------------------------------
class Tutorial {
  constructor(ctx, steps) {
    this.ctx = ctx;
    this.steps = steps;
    this.i = 0;
    this.active = false;
    this.raf = null;
    this.lastCallout = 0;
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.i = 0;
    this._build();
    this._go(0);
    const tick = (t) => {
      if (!this.active) return;
      this._frame(t);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  _build() {
    const root = document.createElement("div");
    root.className = "tut-root";
    root.innerHTML =
      '<div class="tut-spot"></div>' +
      '<div class="tut-ring"></div>' +
      '<div class="tut-fx"></div>' +
      '<div class="tut-lock"><div class="tut-block"></div><div class="tut-block"></div>' +
      '<div class="tut-block"></div><div class="tut-block"></div></div>' +
      '<div class="tut-coach">' +
      '  <div class="tut-step"></div>' +
      '  <div class="tut-title"></div>' +
      '  <div class="tut-text"></div>' +
      '  <div class="tut-hint"></div>' +
      '  <div class="tut-buttons">' +
      '    <button class="tut-skip">Skip</button><span class="tut-spacer"></span>' +
      '    <button class="tut-back">Back</button>' +
      '    <button class="tut-next primary">Next</button>' +
      "  </div>" +
      "</div>";
    document.body.appendChild(root);
    this.root = root;
    this.spot = root.querySelector(".tut-spot");
    this.ring = root.querySelector(".tut-ring");
    this.fx = root.querySelector(".tut-fx");
    this.blocks = Array.from(root.querySelectorAll(".tut-block"));
    this.coach = root.querySelector(".tut-coach");
    this.elStep = root.querySelector(".tut-step");
    this.elTitle = root.querySelector(".tut-title");
    this.elText = root.querySelector(".tut-text");
    this.elHint = root.querySelector(".tut-hint");
    root.querySelector(".tut-skip").onclick = () => this.end();
    root.querySelector(".tut-back").onclick = () => this._go(this.i - 1);
    root.querySelector(".tut-next").onclick = () =>
      this.i >= this.steps.length - 1 ? this.end() : this._go(this.i + 1);
  }

  _mode(s) {
    if (s.practice) return "practice";
    if (s.mode) return s.mode;
    if (s.target && s.target.sel) return "ui";
    if (s.target && (s.target.town || s.target.terrain != null)) return "board";
    return "intro";
  }

  _go(i) {
    this.i = Math.max(0, Math.min(this.steps.length - 1, i));
    const s = this.steps[this.i];
    this.elStep.textContent = `${this.i + 1} / ${this.steps.length}`;
    this.elTitle.textContent = s.title;
    this.elText.textContent = s.text;
    this.elHint.textContent = s.hint || "";
    this.elHint.style.display = s.hint ? "" : "none";
    this.root.querySelector(".tut-back").disabled = this.i === 0;
    this.root.querySelector(".tut-next").textContent =
      this.i >= this.steps.length - 1 ? "Finish" : "Next";
    this.fx.innerHTML = "";
    this.lastCallout = 0;
    const mode = this._mode(s);
    this.ring.style.display = mode === "board" ? "" : "none";
    this.spot.style.display = mode === "ui" || mode === "intro" ? "" : "none";
    this._clearRings();
    this._releaseLock();
    this.practiceBase = null;
    this.practiceDone = false;
    this.practiceTarget = null;
    if (mode === "board" && s.focus) {
      const terr = this._find(s.target);
      const b = this.ctx.board;
      if (terr && b && b.focusOn) try { b.focusOn(terr); } catch (e) {}
    }
    if (mode === "practice") {
      const g0 = this.ctx.board && this.ctx.board.game;
      this.practiceWasChoosing = !!(g0 && g0.isChoosingInitialTerritories);
      this.practiceDetect = s.practice.detect || "owned";
      this.practiceBase = this._metric(this.practiceDetect);
      this.practiceSoft = s.practice.lock === false;
      this.practicePicked = false;
    }
    this.root.querySelector(".tut-next").textContent =
      mode === "practice" ? "Skip step"
      : this.i >= this.steps.length - 1 ? "Finish" : "Next";
  }

  _mineNum() {
    return this.ctx.ui && this.ctx.ui.local && this.ctx.ui.local.playerNum;
  }
  _terr() {
    const g = this.ctx.board && this.ctx.board.game;
    return (g && g.territories) || [];
  }
  _ownedCount() {
    const mine = this._mineNum();
    if (mine == null) return 0;
    return this._terr().filter((t) => t.owningPlayerNum === mine).length;
  }
  _structCount() {
    const mine = this._mineNum();
    if (mine == null) return 0;
    return this._terr().filter((t) => t.owningPlayerNum === mine && t.structure != null).length;
  }
  _enemyCount() {
    const mine = this._mineNum();
    return this._terr().filter((t) => t.owningPlayerNum > 0 && t.owningPlayerNum !== mine).length;
  }
  _metric(kind) {
    return kind === "struct" ? this._structCount() : kind === "enemy" ? this._enemyCount() : this._ownedCount();
  }
  _metricDone(kind, base) {
    if (base == null) return false;
    return kind === "enemy" ? this._enemyCount() < base : this._metric(kind) > base;
  }

  _practiceTargets(p) {
    const g = this.ctx.board && this.ctx.board.game;
    if (!g || !g.territories) return [];
    const mine = this._mineNum();
    if (p.targets === "goodStart") {
      if (g.isChoosingInitialTerritories && mine != null &&
          g.playerNumChoosingInitialTerritory !== mine) return [];
      if (typeof g.logicForInitialTerritory === "function") {
        const valid = g.territories.filter((t) => {
          try { return g.logicForInitialTerritory(t) === 0; } catch (e) { return false; }
        });
        if (valid.length) return valid.slice(0, 14);
      }
      return g.territories.filter((x) => x.owningPlayerNum === 0 && x.terrainType !== 3).slice(0, 14);
    }
    if (p.targets === "ownForBuild") {
      return g.territories.filter((t) => t.owningPlayerNum === mine && t.structure == null).slice(0, 14);
    }
    if (p.targets === "invadable") {
      let a = [];
      try { a = g.actionableTerritoriesFor(mine) || []; } catch (e) {}
      return a.filter((t) => t.owningPlayerNum > 0 && t.owningPlayerNum !== mine).slice(0, 14);
    }
    if (p.targets === "actionable" && g.actionableTerritoriesFor && mine != null) {
      try {
        return (g.actionableTerritoriesFor(mine) || []).filter((t) => t.owningPlayerNum !== mine).slice(0, 14);
      } catch (e) {}
    }
    return [];
  }

  _clearRings() {
    if (this.rings) this.rings.forEach((r) => r.remove());
    this.rings = [];
  }

  _makeRings(n) {
    this._clearRings();
    for (let k = 0; k < n; k++) {
      const r = document.createElement("div");
      r.className = "tut-ring tut-ring-multi";
      this.fx.appendChild(r);
      this.rings.push(r);
    }
  }

  _find(tgt) {
    const game = this.ctx.board && this.ctx.board.game;
    if (!game || !game.territories || !tgt) return null;
    const terr = game.territories;
    const mine = this.ctx.ui && this.ctx.ui.local && this.ctx.ui.local.playerNum;
    const byOwner = (pred) =>
      (mine != null && terr.find((t) => pred(t) && t.owningPlayerNum === mine)) ||
      terr.find(pred);
    if (tgt.town) return byOwner((t) => t.capitalProduction > 0);
    if (tgt.terrain != null)
      return byOwner((t) => t.terrainType === tgt.terrain && t.structure == null) ||
        terr.find((t) => t.terrainType === tgt.terrain);
    return null;
  }

  _box() {
    const s = this.steps[this.i];
    const tgt = s && s.target;
    if (!tgt) return null;
    if (tgt.sel) {
      for (const sel of tgt.sel.split(",")) {
        const el = document.querySelector(sel.trim());
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width && r.height)
            return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: Math.max(r.width, r.height) / 2 };
        }
      }
      return null;
    }
    const terr = this._find(tgt);
    const b = this.ctx.board;
    if (terr && b && b.tileScreenBox) {
      const sb = b.tileScreenBox(terr);
      if (sb && sb.visible) return { x: sb.x, y: sb.y, w: sb.r * 2, h: sb.r * 2, r: sb.r };
    }
    return null;
  }

  _frame(t) {
    const s = this.steps[this.i];
    if (this._mode(s) === "practice") { this._framePractice(s, t); return; }
    // non-practice: board stays locked; open a hole over the step's target (if any)
    this.ring.style.display = "none";
    this.spot.style.display = "none";
    const box = this._box();
    if (box) {
      this._setLock({ x: box.x - box.w / 2 - 8, y: box.y - box.h / 2 - 8, w: box.w + 16, h: box.h + 16 });
      this.coach.classList.toggle("tut-coach-top", box.y > innerHeight / 2);
    } else {
      this._setLock(null);
      this.coach.classList.remove("tut-coach-top");
    }
  }

  _framePractice(s, t) {
    const b = this.ctx.board;
    const g = b && b.game;
    const mine = this.ctx.ui && this.ctx.ui.local && this.ctx.ui.local.playerNum;
    const choosing = !!(g && g.isChoosingInitialTerritories);
    const humanTurn = choosing
      ? (g && g.playerNumChoosingInitialTerritory === mine)
      : (g && g.playerTurn === mine);

    if (!this.practicePicked && this._metricDone(this.practiceDetect, this.practiceBase)) {
      this.practicePicked = true;
      this._flash("\u2713 Nice!");
      this.ring.style.display = "none";
      this._releaseLock();
      if (this.practiceWasChoosing)
        this.elText.textContent =
          "Nice! The other players are choosing their start \u2014 one moment\u2026";
    }
    if (!this.practiceDone) {
      const ready = this.practiceWasChoosing ? !!(g && !g.isChoosingInitialTerritories) : this.practicePicked;
      if (ready) {
        this.practiceDone = true;
        this._releaseLock();
        const adv = () => { if (this.i >= this.steps.length - 1) this.end(); else this._go(this.i + 1); };
        setTimeout(adv, this.practiceWasChoosing ? 500 : 900);
      }
    }
    if (this.practicePicked) {
      this.ring.style.display = "none";
      this._releaseLock();
      return;
    }

    if (humanTurn) {
      if (!this.practiceTarget || !this._stillValid(this.practiceTarget, s.practice)) {
        this.practiceTarget = this._pickStart(s.practice);
        if (this.practiceTarget && b && b.focusOn) try { b.focusOn(this.practiceTarget); } catch (e) {}
      }
    }
    const terr = humanTurn ? this.practiceTarget : null;
    const box = terr && b && b.tileScreenBox && b.tileScreenBox(terr);
    if (box && box.visible) {
      const d = box.r * 2.1;
      this.ring.style.display = "";
      this.ring.style.left = box.x - d / 2 + "px";
      this.ring.style.top = box.y - d / 2 + "px";
      this.ring.style.width = d + "px";
      this.ring.style.height = d + "px";
      this.coach.classList.toggle("tut-coach-top", box.y > innerHeight / 2);
      if (t - this.lastCallout > 1500) { this.lastCallout = t; this._tapCue(box); }
      if (this.practiceSoft) this._releaseLock();
      else this._setLock({ x: box.x - box.r, y: box.y - box.r, w: box.r * 2, h: box.r * 2 });
    } else {
      this.ring.style.display = "none";
      if (this.practiceSoft) this._releaseLock();
      else this._setLock(null);
    }
  }

  _maybeAdvance(g) {
    if (this.practiceDone) return;
    const ready = this.practiceWasChoosing
      ? !!(g && !g.isChoosingInitialTerritories)
      : this.practicePicked;
    if (!ready) return;
    this.practiceDone = true;
    const adv = () => { if (this.i >= this.steps.length - 1) this.end(); else this._go(this.i + 1); };
    setTimeout(adv, this.practiceWasChoosing ? 500 : 900);
  }

  _stillValid(terr, p) {
    const g = this.ctx.board && this.ctx.board.game;
    if (!g) return false;
    const mine = this._mineNum();
    if (p.targets === "ownForBuild") return terr.owningPlayerNum === mine && terr.structure == null;
    if (p.targets === "actionable" || p.targets === "invadable") {
      try { return (g.actionableTerritoriesFor(mine) || []).indexOf(terr) >= 0; } catch (e) { return false; }
    }
    try { return g.logicForInitialTerritory(terr) === 0; } catch (e) { return false; }
  }

  _pickStart(p) {
    const cands = this._practiceTargets(p);
    if (!cands.length) return null;
    let best = cands[0], bestScore = -1;
    for (const c of cands) {
      const sur = c.surrounding || [];
      let score = sur.filter((n) => n && n.terrainType !== 3).length;
      if (c.terrainType === 0) score += 0.5;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  _setLock(hole) {
    const bl = this.blocks;
    if (!bl || bl.length < 4) return;
    const W = innerWidth, H = innerHeight;
    const put = (el, x, y, w, h) => {
      if (w > 0 && h > 0) {
        el.style.display = "block";
        el.style.left = x + "px"; el.style.top = y + "px";
        el.style.width = w + "px"; el.style.height = h + "px";
      } else el.style.display = "none";
    };
    if (!hole) { put(bl[0], 0, 0, W, H); put(bl[1], 0, 0, 0, 0); put(bl[2], 0, 0, 0, 0); put(bl[3], 0, 0, 0, 0); return; }
    const { x, y, w, h } = hole;
    put(bl[0], 0, 0, W, y);
    put(bl[1], 0, y + h, W, H - (y + h));
    put(bl[2], 0, y, x, h);
    put(bl[3], x + w, y, W - (x + w), h);
  }

  _releaseLock() {
    (this.blocks || []).forEach((b) => (b.style.display = "none"));
  }

  _tapCue(box) {
    if (!this.active) return;
    const el = document.createElement("div");
    el.className = "tut-tap";
    el.style.left = box.x + "px";
    el.style.top = box.y + "px";
    this.fx.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  _flash(text) {
    const el = document.createElement("div");
    el.className = "tut-done";
    el.textContent = text;
    this.fx.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  _callout(box, c) {
    if (!this.active) return;
    const el = document.createElement("div");
    el.className = "tut-callout";
    const jitter = (Math.random() * 2 - 1) * box.r * 0.4;
    el.style.left = box.x + jitter + "px";
    el.style.top = box.y - box.r * 0.3 + "px";
    el.innerHTML =
      `<img src="${ICON[c.icon] || ""}" alt="">` + (c.label ? `<span>${c.label}</span>` : "");
    this.fx.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }

  end() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.root) this.root.remove();
    try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) {}
  }
}

// ---- public entry ---------------------------------------------------------
// No floating overlay: the launch lives in the main menu (a "Tutorial"
// launch-button). The menu handler calls window.ColonyTutorial.arm() and then
// the normal Start-Game flow; arm() runs the tutorial once the game is live.
export function initTutorial(ctx) {
  let tut = null;
  const run = () => {
    if (tut && tut.active) return;
    tut = new Tutorial(ctx, STEPS);
    tut.start();
  };
  const arm = () => {
    if (tut && tut.active) return;
    const t0 = Date.now();
    const timer = setInterval(() => {
      const b = ctx.board, ui = ctx.ui;
      if (ui && ui.local && b && b.game && b.tiles && b.tiles.length > 0) {
        clearInterval(timer);
        run();
      } else if (Date.now() - t0 > 120000) {
        clearInterval(timer);
      }
    }, 500);
  };
  window.ColonyTutorial = { start: run, arm };
}
