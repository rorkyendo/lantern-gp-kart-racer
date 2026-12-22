// Boot, input, screen flow (menu / help / race / results), the four-track
// Festival Cup, procedural audio wiring and deterministic screenshot poses.
import { TRACKS, buildTrack, findSegment } from "./tracks.js";
import { Race } from "./race.js";
import { Renderer, menuLayout, resultsLayout } from "./render.js";
import { GameAudio } from "./audio.js";
import { clamp } from "./rng.js";

const canvas = document.getElementById("game");
const renderer = new Renderer(canvas);
const audio = new GameAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

const ui = {
  screen: "menu",
  selectedTrack: 0,
  paused: false,
  muted: false,
  mapPreviews: TRACKS.map((t, i) => buildTrack(t, i + 3).mapPoints),
  cup: { active: false, raceIndex: 0, points: 0, scored: false },
};
let race = new Race(TRACKS[0], 42);
race.setupShot("cover"); // lively backdrop behind the menu
const input = { up: false, down: false, left: false, right: false, drift: false };
const autopilot = params.get("auto") === "1";

function startRace(trackIndex, cupRace = null) {
  ui.selectedTrack = trackIndex;
  race = new Race(TRACKS[trackIndex], 100 + trackIndex * 17 + Math.floor(Math.random() * 500));
  ui.screen = "race";
  ui.paused = false;
  if (cupRace !== null) {
    ui.cup.raceIndex = cupRace;
    ui.cup.scored = false;
  }
  audio.ensure();
}
function startCup() {
  ui.cup = { active: true, raceIndex: 0, points: 0, scored: false };
  startRace(0, 0);
}
function toMenu() {
  ui.screen = "menu";
  ui.paused = false;
  ui.cup.active = false;
  race = new Race(TRACKS[ui.selectedTrack], 42);
  race.setupShot("cover");
}
function nextAfterResults() {
  if (!ui.cup.scored) {
    const mine = race.results.find((r) => r.isPlayer);
    if (ui.cup.active) ui.cup.points += mine.points;
    ui.cup.scored = true;
  }
  if (ui.cup.active && ui.cup.raceIndex < 3) startRace(ui.cup.raceIndex + 1, ui.cup.raceIndex + 1);
  else if (ui.cup.active) startCup();
  else startRace(ui.selectedTrack);
}

// Screenshot poses: ?shot=cover|grid|drift|finish|menu
if (shot && shot !== "menu") {
  const trackForShot = { cover: 0, grid: 0, drift: 1, finish: 3 }[shot] ?? 0;
  ui.selectedTrack = trackForShot;
  race = new Race(TRACKS[trackForShot], 42);
  race.setupShot(shot);
  ui.screen = "race";
  if (shot === "finish") ui.cup = { active: true, raceIndex: 3, points: 31, scored: false };
} else if (params.get("track")) {
  ui.selectedTrack = clamp(parseInt(params.get("track"), 10) || 0, 0, 3);
  race = new Race(TRACKS[ui.selectedTrack], 42);
  race.setupShot("cover");
}

const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  ShiftLeft: "drift", ShiftRight: "drift", KeyZ: "drift",
};
window.addEventListener("keydown", (e) => {
  audio.ensure();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === "Space") {
    e.preventDefault();
    if (ui.screen === "race" && !e.repeat) race.useItem();
  }
  if (e.repeat) return;
  if (e.code === "KeyM") { ui.muted = !ui.muted; audio.setMuted(ui.muted); }
  if (ui.screen === "menu") {
    if (e.code === "Enter") startRace(ui.selectedTrack);
    if (e.code === "KeyC") startCup();
    if (e.code === "KeyH") ui.screen = "help";
    if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) {
      ui.selectedTrack = Number(e.code.slice(-1)) - 1;
      race = new Race(TRACKS[ui.selectedTrack], 42);
      race.setupShot("cover");
    }
  } else if (ui.screen === "help") {
    if (e.code === "Escape" || e.code === "KeyH") ui.screen = "menu";
  } else if (ui.screen === "race") {
    if (e.code === "KeyP") ui.paused = !ui.paused;
    if (e.code === "KeyR") startRace(ui.selectedTrack, ui.cup.active ? ui.cup.raceIndex : null);
    if (e.code === "Escape") toMenu();
    if (e.code === "Enter" && race.mode === "results") nextAfterResults();
  }
});
window.addEventListener("keyup", (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * 1280,
    y: (e.clientY - rect.top) / rect.height * 720,
  };
}
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
canvas.addEventListener("pointerdown", (e) => {
  audio.ensure();
  const p = canvasPoint(e);
  if (ui.screen === "help") { ui.screen = "menu"; return; }
  if (ui.screen === "menu") {
    const layout = menuLayout();
    if (inside(p, layout.cup)) return startCup();
    if (inside(p, layout.single)) return startRace(ui.selectedTrack);
    if (inside(p, layout.help)) { ui.screen = "help"; return; }
    for (const card of layout.cards) {
      if (inside(p, card)) {
        if (ui.selectedTrack === card.track) return startRace(card.track);
        ui.selectedTrack = card.track;
        race = new Race(TRACKS[card.track], 42);
        race.setupShot("cover");
        return;
      }
    }
    return;
  }
  if (ui.screen === "race" && race.mode === "results") {
    const layout = resultsLayout();
    if (inside(p, layout.next)) return nextAfterResults();
    if (inside(p, layout.menu)) return toMenu();
  }
  if (ui.screen === "race") race.useItem();
});

// Touch: left/right halves steer, top item, bottom drift — basic but playable.
canvas.addEventListener("touchstart", (e) => { audio.ensure(); }, { passive: true });

function autopilotInput() {
  const seg = findSegment(race.track, race.player.dist + 1200);
  const targetX = clamp(-seg.curve * 0.11, -0.6, 0.6);
  const err = targetX - race.player.x;
  return {
    up: true, down: false,
    left: err < -0.08, right: err > 0.08,
    drift: Math.abs(seg.curve) > 3.4 && race.player.speed > 3800,
  };
}

function drainEvents() {
  for (const ev of race.events) {
    if (ev.type === "beep") audio.beep(ev.final);
    else if (ev.type === "pickup") audio.pickup();
    else if (ev.type === "coin") audio.coin();
    else if (ev.type === "boost" || ev.type === "gust") audio.boost();
    else if (ev.type === "spin") audio.spin();
    else if (ev.type === "bump") audio.bump();
    else if (ev.type === "fanfare") audio.fanfare();
  }
  race.events.length = 0;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && ui.screen === "race" && !ui.paused) {
    // Fixed-step the simulation for stable physics at any refresh rate.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 60);
      race.update(step, autopilot ? autopilotInput() : input);
      remaining -= step;
    }
    drainEvents();
  } else if (!shot && ui.screen === "menu") {
    race.time += dt; // lanterns sway behind the menu
  }
  audio.update(dt, race.player.speed / 6200, race.player.drifting,
    ui.screen === "race" && race.mode === "race" && !ui.paused);
  renderer.draw(race, ui);
}
requestAnimationFrame(frame);

// Hooks for automated play-testing (headless finish, state inspection).
window.__game = {
  get race() { return race; },
  get ui() { return ui; },
  startRace, startCup,
  step(seconds) {
    const steps = Math.floor(seconds * 60);
    for (let i = 0; i < steps; i++) {
      race.update(1 / 60, autopilotInput());
      if (race.player.item && i % 90 === 0) race.useItem();
    }
    drainEvents();
    return this.state();
  },
  state() {
    return {
      screen: ui.screen, mode: race.mode, track: race.def.id,
      position: race.position, lap: race.player.lap,
      speed: Math.round(race.player.speed), coins: race.player.coins,
      item: race.player.item, raceTime: +race.raceTime.toFixed(1),
      results: race.results ? race.results.map((r) => `${r.place}:${r.racer.name}`) : null,
    };
  },
};
