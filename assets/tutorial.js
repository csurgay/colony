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
    text: "Claim land, grow your economy, and out-build your rivals. This quick tour plays out on the board. Use Next / Back, or Skip anytime.",
    mode: "intro",
  },
  {
    title: "Claim your first land",
    text: "At the start you choose your starting territories. Tap one of the glowing hexes to claim it \u2014 go ahead, I'll wait.",
    hint: "Tip: favour a spot that mixes grassland, a forest and a mountain nearby.",
    practice: { targets: "goodStart" },
  },
  {
    title: "Grassland → Food",
    text: "Every hex you own produces from its terrain. Grassland yields Food, which keeps your colony growing.",
    hint: "Tip: grab food-rich land early — it fuels everything else.",
    target: { terrain: 0 }, focus: true,
    callouts: [{ icon: "food", label: "Food" }],
  },
  {
    title: "Forest → Wood",
    text: "Forests give Wood — your main early building material for towns and walls.",
    hint: "Tip: a couple of forest hexes early lets you build before rivals do.",
    target: { terrain: 1 }, focus: true,
    callouts: [{ icon: "wood", label: "Wood" }],
  },
  {
    title: "Mountains → Stone",
    text: "Mountains produce Stone — needed for strong defenses and advanced buildings.",
    hint: "Tip: hold a mountain or two so you can raise stone walls when threatened.",
    target: { terrain: 2 }, focus: true,
    callouts: [{ icon: "stone", label: "Stone" }],
  },
  {
    title: "Towns → Victory stars",
    text: "Build towns and they earn Victory stars each turn — shown on the plaque under the town, in your colour. Stars win the game.",
    hint: "Tip: steady stars beat flashy expansion. Build towns and defend them.",
    target: { town: true }, focus: true,
    callouts: [{ icon: "star", label: "+Victory" }, { icon: "star", label: "" }],
  },
  {
    title: "Watch your income",
    text: "The bar at the bottom tracks Food, Wood, Stone and Gold with your per-turn income beneath each.",
    hint: "Tip: keep every income positive — a resource at zero stalls your turn.",
    target: { sel: ".resource-bar, .bottom-centre" },
  },
  {
    title: "Build & defend",
    text: "Tap a hex to settle it or raise a building: granary / sawmill / mine boost income, forts and walls defend. Wood walls add 5, stone walls 15.",
    hint: "Tip: wall a border town before a neighbour builds a fort to invade it.",
    target: { town: true }, focus: true,
    callouts: [{ icon: "stone", label: "Wall" }],
  },
  {
    title: "Track the race",
    text: "The scoreboard shows every player's star total. Watch who is pulling ahead and where their towns cluster.",
    hint: "Tip: press the leader's weak border; defend your own star-makers first.",
    target: { sel: ".scoreboard" },
  },
  {
    title: "Your move",
    text: "That's the loop: settle strong land, build towns for stars, defend, and out-score your rivals. Start your colony — good luck!",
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
    this.practiceBase = null;
    this.practiceDone = false;
    if (mode === "board" && s.focus) {
      const terr = this._find(s.target);
      const b = this.ctx.board;
      if (terr && b && b.focusOn) try { b.focusOn(terr); } catch (e) {}
    }
    if (mode === "practice") {
      this.practiceBase = this._ownedCount();
      const tg = this._practiceTargets(s.practice);
      this._makeRings(tg.length || 1);
      const first = tg[0];
      const b = this.ctx.board;
      if (first && b && b.focusOn) try { b.focusOn(first); } catch (e) {}
    }
    this.root.querySelector(".tut-next").textContent =
      mode === "practice" ? "Skip step"
      : this.i >= this.steps.length - 1 ? "Finish" : "Next";
  }

  _ownedCount() {
    const g = this.ctx.board && this.ctx.board.game;
    const mine = this.ctx.ui && this.ctx.ui.local && this.ctx.ui.local.playerNum;
    if (!g || !g.territories || mine == null) return 0;
    return g.territories.filter((t) => t.owningPlayerNum === mine).length;
  }

  _practiceTargets(p) {
    const g = this.ctx.board && this.ctx.board.game;
    if (!g || !g.territories) return [];
    const mine = this.ctx.ui && this.ctx.ui.local && this.ctx.ui.local.playerNum;
    if (p.targets === "actionable" && g.actionableTerritoriesFor && mine != null) {
      try { return g.actionableTerritoriesFor(mine) || []; } catch (e) {}
    }
    // goodStart: unowned hexes flagged as good starting points
    let t = g.territories.filter((x) => x.isGoodStartingPoint && x.owningPlayerNum === 0);
    if (!t.length) t = g.territories.filter((x) => x.owningPlayerNum === 0 && x.terrainType !== 3);
    return t.slice(0, 8);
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
    const mode = this._mode(s);
    if (mode === "practice") { this._framePractice(s, t); return; }
    const box = this._box();
    if (mode === "ui") {
      if (box) {
        const pad = 8;
        this.spot.style.opacity = "1";
        this.spot.style.left = box.x - box.w / 2 - pad + "px";
        this.spot.style.top = box.y - box.h / 2 - pad + "px";
        this.spot.style.width = box.w + pad * 2 + "px";
        this.spot.style.height = box.h + pad * 2 + "px";
        this.coach.classList.toggle("tut-coach-top", box.y > innerHeight / 2);
      }
    } else if (mode === "intro") {
      this.spot.style.left = "-60px";
      this.spot.style.top = "-60px";
      this.spot.style.width = "0px";
      this.spot.style.height = "0px";
      this.coach.classList.remove("tut-coach-top");
    } else if (mode === "board" && box) {
      const d = box.r * 2.1;
      this.ring.style.left = box.x - d / 2 + "px";
      this.ring.style.top = box.y - d / 2 + "px";
      this.ring.style.width = d + "px";
      this.ring.style.height = d + "px";
      this.coach.classList.toggle("tut-coach-top", box.y > innerHeight / 2);
      // spawn rising icon callouts periodically
      if (s.callouts && t - this.lastCallout > 1300) {
        this.lastCallout = t;
        s.callouts.forEach((c, k) => setTimeout(() => this._callout(box, c), k * 260));
      }
    }
  }

  _framePractice(s, t) {
    const tg = this._practiceTargets(s.practice);
    const b = this.ctx.board;
    // position a ring over each target tile
    (this.rings || []).forEach((ring, k) => {
      const terr = tg[k];
      const sb = terr && b && b.tileScreenBox && b.tileScreenBox(terr);
      if (sb && sb.visible) {
        const d = sb.r * 2.1;
        ring.style.display = "";
        ring.style.left = sb.x - d / 2 + "px";
        ring.style.top = sb.y - d / 2 + "px";
        ring.style.width = d + "px";
        ring.style.height = d + "px";
      } else {
        ring.style.display = "none";
      }
    });
    // a "tap here" cue bouncing on the first visible target
    const first = tg[0];
    const fb = first && b && b.tileScreenBox && b.tileScreenBox(first);
    if (fb && fb.visible) {
      this.coach.classList.toggle("tut-coach-top", fb.y > innerHeight / 2);
      if (t - this.lastCallout > 1500) {
        this.lastCallout = t;
        this._tapCue(fb);
      }
    }
    // detect: the player claimed/added a territory
    if (!this.practiceDone && this.practiceBase != null &&
        this._ownedCount() > this.practiceBase) {
      this.practiceDone = true;
      this._flashDone(() => {
        if (this.i >= this.steps.length - 1) this.end();
        else this._go(this.i + 1);
      });
    }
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

  _flashDone(then) {
    const el = document.createElement("div");
    el.className = "tut-done";
    el.textContent = "\u2713 Nice!";
    this.fx.appendChild(el);
    setTimeout(() => { el.remove(); then && then(); }, 900);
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
export function initTutorial(ctx) {
  let tut = null;
  const run = () => {
    if (tut && tut.active) return;
    tut = new Tutorial(ctx, STEPS);
    tut.start();
  };
  const btn = document.createElement("button");
  btn.className = "tut-launch";
  btn.type = "button";
  btn.textContent = "Tutorial";
  btn.title = "How to play";
  btn.onclick = run;
  document.body.appendChild(btn);

  let seen = false;
  try { seen = !!localStorage.getItem(SEEN_KEY); } catch (e) {}
  if (!seen) {
    const timer = setInterval(() => {
      const b = ctx.board, ui = ctx.ui;
      if (ui && ui.local && b && b.game && b.tiles && b.tiles.length > 0) {
        clearInterval(timer);
        run();
      }
    }, 1500);
    setTimeout(() => clearInterval(timer), 120000);
  }
  window.ColonyTutorial = { start: run };
}
