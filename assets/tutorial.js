// tutorial.js — animated on-board tutorial for New World Colony.
//
// A guided walkthrough: dims the board, spotlights the relevant area (a town,
// the resource bar, the build button, ...), and shows a coach panel with the
// rule and a strategy tip. Pans the camera to towns via board.focusOn.
//
// Wiring (see README): index.readable.js imports { initTutorial } and calls
//   initTutorial({ get board(){return boardView}, get ui(){return gameUI} });
// plus <link rel="stylesheet" href="./assets/tutorial.css"> in index.html.

const SEEN_KEY = "nwc.tutorialSeen";

// ---- lesson content -------------------------------------------------------
// target: {sel} CSS selector | {town:true} first owned town | null = centred
const STEPS = [
  {
    title: "Welcome to New World Colony",
    text: "Claim land, grow your economy, and out-build your rivals. This quick tour shows the essentials. Use Next and Back, or Skip anytime.",
    target: null,
  },
  {
    title: "Your territory",
    text: "The board is a grid of hexes. Each hex you own produces resources from its terrain — grass feeds you, forests give wood, mountains give stone.",
    target: { town: true },
    focus: true,
  },
  {
    title: "Resources",
    text: "Food, Wood, Stone and Gold are tracked at the bottom, with your per-turn income beneath each. Keep income positive — you spend these to settle and build.",
    target: { sel: ".resource-bar, .bottom-centre" },
  },
  {
    title: "Victory stars",
    text: "The little plaque under a town shows how many victory stars it produces, in that player's colour. Stars are how you win — reach the target total before your rivals.",
    target: { town: true },
    focus: true,
  },
  {
    title: "Build & settle",
    text: "Spend resources to settle new hexes and raise buildings: towns make stars, granary/sawmill/mine boost income, forts and walls defend. Tap a hex to see its options.",
    target: { sel: ".build-menu, .hud-button, .bottom-right" },
  },
  {
    title: "Action points",
    text: "Each turn gives you a limited number of action points — the markers near your resources. Plan the turn around them; settling and building both cost points.",
    target: { sel: ".ap, .left-costs, .bottom-centre" },
  },
  {
    title: "Defence & invasion",
    text: "A fort lets you invade enemy land. Walls defend: wood walls add 5, stone walls 15 (impenetrable in some modes). Wall your border before a neighbour builds a fort.",
    target: { town: true },
    focus: true,
  },
  {
    title: "Track the race",
    text: "The scoreboard shows every player's star total. Watch who is pulling ahead and where their towns cluster — that is where to press or defend.",
    target: { sel: ".scoreboard" },
  },
  {
    title: "Strategy tips",
    text: "Grab strong terrain early. Build towns for steady stars and protect them. Match granary/sawmill/mine to the terrain under them. Trade your surplus for what you lack.",
    target: null,
  },
  {
    title: "Your move",
    text: "That's the loop: settle, build, defend, out-score. Take your first few hexes and start your colony. Good luck!",
    target: null,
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
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.i = 0;
    this._build();
    this._go(0);
    const tick = () => {
      if (!this.active) return;
      this._position();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  _build() {
    const root = document.createElement("div");
    root.className = "tut-root";
    root.innerHTML =
      '<div class="tut-spot"></div>' +
      '<div class="tut-coach">' +
      '  <div class="tut-step"></div>' +
      '  <div class="tut-title"></div>' +
      '  <div class="tut-text"></div>' +
      '  <div class="tut-buttons">' +
      '    <button class="tut-skip">Skip</button>' +
      '    <span class="tut-spacer"></span>' +
      '    <button class="tut-back">Back</button>' +
      '    <button class="tut-next primary">Next</button>' +
      "  </div>" +
      "</div>";
    document.body.appendChild(root);
    this.root = root;
    this.spot = root.querySelector(".tut-spot");
    this.coach = root.querySelector(".tut-coach");
    this.elStep = root.querySelector(".tut-step");
    this.elTitle = root.querySelector(".tut-title");
    this.elText = root.querySelector(".tut-text");
    root.querySelector(".tut-skip").onclick = () => this.end();
    root.querySelector(".tut-back").onclick = () => this._go(this.i - 1);
    root.querySelector(".tut-next").onclick = () =>
      this.i >= this.steps.length - 1 ? this.end() : this._go(this.i + 1);
  }

  _go(i) {
    this.i = Math.max(0, Math.min(this.steps.length - 1, i));
    const s = this.steps[this.i];
    this.elStep.textContent = `${this.i + 1} / ${this.steps.length}`;
    this.elTitle.textContent = s.title;
    this.elText.textContent = s.text;
    this.root.querySelector(".tut-back").disabled = this.i === 0;
    this.root.querySelector(".tut-next").textContent =
      this.i >= this.steps.length - 1 ? "Finish" : "Next";
    // pan the camera to a town for tile steps
    if (s.focus && s.target && s.target.town) {
      const terr = this._firstTown();
      const board = this.ctx.board;
      if (terr && board && board.focusOn) try { board.focusOn(terr); } catch (e) {}
    }
    this._position();
  }

  _firstTown() {
    const board = this.ctx.board;
    const game = board && board.game;
    if (!game || !game.territories) return null;
    const G = window.GameLogic;
    let best = null;
    for (const t of game.territories) {
      if (t.capitalProduction > 0) return t;
      if (!best && t.structure && G && G.isCapitalBuilding && G.isCapitalBuilding(t.structure)) best = t;
    }
    return best;
  }

  _rect() {
    const s = this.steps[this.i];
    const tgt = s && s.target;
    if (!tgt) return null;
    if (tgt.sel) {
      for (const sel of tgt.sel.split(",")) {
        const el = document.querySelector(sel.trim());
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width && r.height) return r;
        }
      }
      return null;
    }
    if (tgt.town) {
      const terr = this._firstTown();
      const board = this.ctx.board;
      if (terr && board && board.tileScreenBox) {
        const b = board.tileScreenBox(terr);
        if (b && b.visible) {
          const r = b.r * 1.1;
          return { left: b.x - r, top: b.y - r, width: r * 2, height: r * 2 };
        }
      }
      return null;
    }
    return null;
  }

  _position() {
    const r = this._rect();
    if (r) {
      const pad = 8;
      this.spot.style.opacity = "1";
      this.spot.style.left = r.left - pad + "px";
      this.spot.style.top = r.top - pad + "px";
      this.spot.style.width = r.width + pad * 2 + "px";
      this.spot.style.height = r.height + pad * 2 + "px";
      // keep the coach away from the spotlight: top if spot is low, else bottom
      const lowerHalf = r.top + r.height / 2 > window.innerHeight / 2;
      this.coach.classList.toggle("tut-coach-top", lowerHalf);
    } else {
      // no target: dim the whole screen (tiny hole off-screen)
      this.spot.style.opacity = "1";
      this.spot.style.left = "-50px";
      this.spot.style.top = "-50px";
      this.spot.style.width = "0px";
      this.spot.style.height = "0px";
      this.coach.classList.remove("tut-coach-top");
    }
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

  // floating launch button
  const btn = document.createElement("button");
  btn.className = "tut-launch";
  btn.type = "button";
  btn.textContent = "Tutorial";
  btn.title = "How to play";
  btn.onclick = run;
  document.body.appendChild(btn);

  // auto-run once, the first time a game is actually on the board
  let seen = false;
  try { seen = !!localStorage.getItem(SEEN_KEY); } catch (e) {}
  if (!seen) {
    const timer = setInterval(() => {
      const board = ctx.board;
      const ui = ctx.ui;
      const live = ui && ui.local && board && board.game && board.tiles && board.tiles.length > 0;
      if (live) {
        clearInterval(timer);
        run();
      }
    }, 1500);
    setTimeout(() => clearInterval(timer), 120000);
  }

  // expose for manual use / debugging
  window.ColonyTutorial = { start: run };
}
