// Race simulation: player kart physics with drift-boost, seven AI rivals,
// item boxes, coins, boost pads, ink slicks, laps, positions and results.
import { buildTrack, findSegment, SEGMENT_LENGTH } from "./tracks.js";
import { rollItem } from "./items.js";
import { makeRng, clamp, overlap } from "./rng.js";

export const MAX_SPEED = 6200;
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 150;
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export const RACERS = [
  { name: "You",  number: 7, color: "#e84f4f", dark: "#9e2b2b", suit: "#2b3a67", helmet: "#f4f6ff" },
  { name: "Mina", number: 3, color: "#2e9be6", dark: "#1c6394", suit: "#173a5e", helmet: "#ffd166" },
  { name: "Kiko", number: 5, color: "#39b56a", dark: "#237a45", suit: "#274e2e", helmet: "#ffffff" },
  { name: "Rafi", number: 9, color: "#f2a71b", dark: "#b87708", suit: "#5e3a17", helmet: "#2b3a67" },
  { name: "Sora", number: 2, color: "#9b5de5", dark: "#67349e", suit: "#3a245e", helmet: "#ffe95e" },
  { name: "Bimo", number: 8, color: "#00b8a9", dark: "#00796e", suit: "#173f3a", helmet: "#ff8a5c" },
  { name: "Lila", number: 4, color: "#ef6fb0", dark: "#b03d78", suit: "#5e2445", helmet: "#bfe6ff" },
  { name: "Taro", number: 6, color: "#8a93a6", dark: "#565e70", suit: "#33333f", helmet: "#e84f4f" },
];

export class Race {
  constructor(trackDef, seed = 42) {
    this.track = buildTrack(trackDef, seed);
    this.def = trackDef;
    this.rng = makeRng(seed * 7919 + 13);
    this.mode = "countdown"; // countdown | race | results
    this.countdown = 3.6;
    this.countBeep = 4;
    this.time = 0;
    this.raceTime = 0;
    this.events = [];
    this.particles = [];
    this.toasts = [];
    this.shake = 0;
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.player = {
      racer: RACERS[0], dist: -2700, x: -0.35, speed: 0, steerVis: 0,
      drifting: false, driftDir: 0, driftCharge: 0, boostTime: 0, starTime: 0,
      shield: false, magnetTime: 0, spinTime: 0, invulnTime: 0, coins: 0,
      item: null, rolling: 0, rollIcon: null, lap: 1, lapStart: 0, lapTimes: [],
      bestLap: null, finished: false, finishTime: null, offroad: false, bumpCooldown: 0,
    };
    // Starting grid: two columns, player in slot 6 of 8.
    const gridOrder = [1, 2, 3, 4, 5, 0, 6, 7];
    this.karts = gridOrder.map((racerIdx, slot) => {
      if (racerIdx === 0) return this.player;
      const row = Math.floor(slot / 2);
      return {
        racer: RACERS[racerIdx], isAI: true,
        dist: -900 - row * 900, x: slot % 2 === 0 ? -0.38 : 0.38,
        speed: 0, skill: this.rng.range(0.92, 1.0), wander: this.rng.range(0, 9),
        spinTime: 0, shield: false, starTime: 0, boostTime: 0, itemTimer: this.rng.range(8, 16),
        useTimer: 0, heldItem: null, finished: false, finishTime: null, lap: 1,
      };
    });
    this.player.dist = -900 - 2 * 900;
    this.player.x = 0.38;
    this.results = null;
    this.finalLapAnnounced = false;
  }

  get playerSegment() { return findSegment(this.track, this.player.dist); }
  get position() {
    return 1 + this.karts.filter((k) => k !== this.player && k.dist > this.player.dist).length;
  }
  standings() {
    return [...this.karts].sort((a, b) => b.dist - a.dist);
  }
  toast(text, color = "#ffffff") { this.toasts.push({ text, color, t: 2.4 }); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  useItem() {
    const p = this.player;
    if (this.mode !== "race" || !p.item || p.spinTime > 0) return;
    const item = p.item; p.item = null;
    this.applyItem(p, item);
  }

  applyItem(kart, item) {
    if (item === "ember") { kart.boostTime = Math.max(kart.boostTime, 2.0); if (kart === this.player) this.emit("boost"); }
    else if (item === "shield") { kart.shield = true; if (kart === this.player) this.emit("pickup"); }
    else if (item === "star") { kart.starTime = 6; if (kart === this.player) { this.emit("boost"); this.toast("LANTERN STAR!", "#ffe95e"); } }
    else if (item === "magnet" && kart === this.player) { kart.magnetTime = 7; this.emit("pickup"); }
    else if (item === "ink") {
      const seg = findSegment(this.track, kart.dist - SEGMENT_LENGTH * 2);
      seg.slick = { x: kart.x, owner: kart, age: 0 };
      if (kart === this.player) this.emit("pickup");
    } else if (item === "gust") {
      const ahead = this.karts.filter((k) => k !== kart && k.dist > kart.dist && k.dist - kart.dist < SEGMENT_LENGTH * 26)
        .sort((a, b) => a.dist - b.dist)[0];
      if (ahead) this.spinKart(ahead, kart === this.player ? "Gust Horn hit " + ahead.racer.name + "!" : null);
      else if (kart === this.player) this.toast("Gust Horn — nobody in range", "#8dff9a");
      if (kart === this.player) this.emit("gust");
    }
  }

  spinKart(kart, message) {
    if (kart.shield) {
      kart.shield = false;
      if (kart === this.player) { this.toast("Shield blocked it!", "#7fd4ff"); this.emit("pickup"); }
      return;
    }
    if (kart.starTime > 0 || kart.spinTime > 0) return;
    kart.spinTime = 1.15;
    if (kart === this.player) { this.toast("Spun out!", "#ff8a5c"); this.emit("spin"); this.shake = 0.5; }
    else if (message) { this.toast(message, "#8dff9a"); this.emit("spin"); }
  }

  update(dt, input) {
    this.time += dt;
    this.toasts = this.toasts.filter((t) => (t.t -= dt) > 0);
    this.particles = this.particles.filter((p) => {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt;
      return p.life > 0;
    });
    this.shake = Math.max(0, this.shake - dt * 1.6);
    for (const seg of this.track.segments) {
      for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
      if (seg.slick) { seg.slick.age += dt; if (seg.slick.age > 25) seg.slick = null; }
    }
    if (this.mode === "countdown") {
      this.countdown -= dt;
      const beep = Math.ceil(this.countdown);
      if (beep !== this.countBeep && beep >= 0 && beep <= 3) {
        this.countBeep = beep;
        this.emit("beep", { final: beep === 0 });
      }
      if (this.countdown <= 0) { this.mode = "race"; this.toast("GO!", "#8dff9a"); }
      return;
    }
    if (this.mode !== "race") return;
    this.raceTime += dt;
    this.updatePlayer(dt, input);
    for (const kart of this.karts) if (kart.isAI) this.updateAI(dt, kart);
    this.checkKartCollisions(dt);
    // Sky parallax follows curvature.
    const seg = this.playerSegment;
    this.skyOffset += seg.curve * (this.player.speed / MAX_SPEED) * dt * 0.012;
    this.hillOffset += seg.curve * (this.player.speed / MAX_SPEED) * dt * 0.03;
  }

  updatePlayer(dt, input) {
    const p = this.player;
    const seg = this.playerSegment;
    const speedRatio = p.speed / MAX_SPEED;
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 10);
    p.boostTime = Math.max(0, p.boostTime - dt);
    p.starTime = Math.max(0, p.starTime - dt);
    p.magnetTime = Math.max(0, p.magnetTime - dt);
    p.invulnTime = Math.max(0, p.invulnTime - dt);
    p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);

    // Drift: hold SHIFT while steering at speed, release for a tiered boost.
    const wantDrift = input.drift && steer !== 0 && speedRatio > 0.42 && p.spinTime <= 0;
    if (wantDrift && !p.drifting) { p.drifting = true; p.driftDir = steer; p.driftCharge = 0; }
    if (p.drifting) {
      if (!input.drift || speedRatio < 0.3) {
        const tier = p.driftCharge >= 2.1 ? 3 : p.driftCharge >= 1.25 ? 2 : p.driftCharge >= 0.55 ? 1 : 0;
        if (tier > 0) {
          p.boostTime = Math.max(p.boostTime, tier * 0.65);
          this.toast(["", "Drift boost!", "Super drift boost!", "ULTRA drift boost!"][tier],
            ["", "#7fd4ff", "#ffb36b", "#e89bff"][tier]);
          this.emit("boost");
        }
        p.drifting = false; p.driftCharge = 0;
      } else {
        p.driftCharge += dt * (steer === p.driftDir ? 1 : 0.35);
        if (this.rng.chance(0.85)) {
          this.particles.push({
            x: 640 + p.driftDir * -70 + this.rng.range(-24, 24), y: 668,
            vx: -p.driftDir * this.rng.range(60, 240), vy: this.rng.range(-130, -30),
            gravity: 420, life: this.rng.range(0.25, 0.55),
            color: p.driftCharge >= 2.1 ? "#e89bff" : p.driftCharge >= 1.25 ? "#ffb36b" : "#7fd4ff",
            size: this.rng.range(2.5, 5.5),
          });
        }
      }
    }

    const dx = dt * 2.35 * Math.max(0.25, speedRatio);
    if (p.spinTime > 0) {
      p.spinTime -= dt;
      p.speed = Math.max(MAX_SPEED * 0.16, p.speed - MAX_SPEED * 1.4 * dt);
    } else {
      p.x += dx * steer * (p.drifting ? 1.45 : 1);
      p.x -= dx * speedRatio * seg.curve * 0.30;
      const coinBonus = Math.min(10, p.coins) * 14;
      let top = MAX_SPEED + coinBonus;
      if (p.boostTime > 0) top = MAX_SPEED * 1.34;
      else if (p.starTime > 0) top = MAX_SPEED * 1.24;
      else if (p.magnetTime > 0) top = MAX_SPEED * 1.09;
      if (input.up) p.speed += (p.boostTime > 0 ? 4600 : 2700) * dt;
      else if (input.down) p.speed -= 5600 * dt;
      else p.speed -= 1250 * dt;
      // Off-road drag, waived on the marked shortcut alley.
      const onShortcut = seg.shortcut !== 0 && Math.sign(p.x) === seg.shortcut && Math.abs(p.x) < 1.95;
      p.offroad = Math.abs(p.x) > 1 && !onShortcut;
      if (p.offroad && p.speed > MAX_SPEED * 0.38) {
        p.speed -= 5200 * dt;
        this.shake = Math.max(this.shake, 0.22);
        if (this.rng.chance(0.6)) {
          this.particles.push({ x: 640 + this.rng.range(-90, 90), y: 675, vx: this.rng.range(-90, 90),
            vy: this.rng.range(-160, -40), gravity: 520, life: 0.4, color: "#c9b18a", size: this.rng.range(2, 5) });
        }
      }
      if (p.drifting) p.speed -= 260 * dt;
      p.speed = clamp(p.speed, 0, top);
      if (!input.up && p.boostTime > 0) p.speed = Math.min(top, p.speed + 3200 * dt);
    }
    p.x = clamp(p.x, -2.6, 2.6);

    const prevDist = p.dist;
    p.dist += p.speed * dt;
    this.crossedPickups(prevDist, p.dist, p);

    // Lap counting on start-line crossings.
    const lapNow = Math.floor(p.dist / this.track.length) + 1;
    if (lapNow > p.lap && p.dist > 0) {
      const lapTime = this.raceTime - p.lapStart;
      if (p.lap >= 1 && this.raceTime > 3) {
        p.lapTimes.push(lapTime);
        if (!p.bestLap || lapTime < p.bestLap) p.bestLap = lapTime;
      }
      p.lapStart = this.raceTime;
      p.lap = lapNow;
      if (lapNow === this.def.laps) { this.toast("FINAL LAP!", "#ffd94d"); this.emit("fanfare"); }
      else if (lapNow <= this.def.laps) this.toast(`LAP ${lapNow}/${this.def.laps}`, "#ffffff");
    }
    if (!p.finished && p.dist >= this.def.laps * this.track.length) this.finishRace();
  }

  crossedPickups(prevDist, newDist, kart) {
    const from = Math.floor(prevDist / SEGMENT_LENGTH);
    const to = Math.floor(newDist / SEGMENT_LENGTH);
    for (let i = from + 1; i <= to; i++) {
      const seg = this.track.segments[((i % this.track.segments.length) + this.track.segments.length) % this.track.segments.length];
      if (kart === this.player) {
        for (const pad of seg.pads) {
          if (Math.abs(kart.x - pad.x) < 0.45 && kart.boostTime < 0.5) {
            kart.boostTime = 0.95; this.emit("boost"); this.toast("Boost pad!", "#7fd4ff");
          }
        }
        for (const coin of seg.coins) {
          if (!coin.taken && Math.abs(kart.x - coin.x) < 0.34) {
            coin.taken = true; kart.coins++; this.emit("coin");
          }
        }
        if (kart.magnetTime > 0) {
          for (let j = 0; j < 4; j++) {
            const ahead = this.track.segments[(seg.index + j) % this.track.segments.length];
            for (const coin of ahead.coins) {
              if (!coin.taken) { coin.taken = true; kart.coins++; this.emit("coin"); }
            }
          }
        }
      }
      for (const box of seg.boxes) {
        if (box.taken <= 0 && Math.abs(kart.x - box.x) < 0.40) {
          if (kart === this.player && !kart.item && kart.rolling <= 0) {
            box.taken = 6;
            kart.rolling = 0.9;
            this.emit("pickup");
          } else if (kart.isAI && !kart.heldItem) {
            box.taken = 6;
            kart.heldItem = rollItem(this.rng, this.standings().indexOf(kart) + 1, 8);
            kart.useTimer = this.rng.range(1, 3.5);
          }
        }
      }
      if (seg.slick && seg.slick.age > 0.4 && Math.abs(kart.x - seg.slick.x) < 0.36) {
        if (seg.slick.owner !== kart || seg.slick.age > 3) {
          this.spinKart(kart, kart.isAI ? kart.racer.name + " hit the ink!" : null);
          seg.slick = null;
        }
      }
    }
    // Item roulette resolves for the player.
    if (kart === this.player && kart.rolling > 0) {
      kart.rolling -= (newDist - prevDist) / Math.max(1, kart.speed) || 0;
      kart.rollIcon = ["ember", "shield", "ink", "magnet", "gust", "star"][Math.floor(this.time * 14) % 6];
      if (kart.rolling <= 0) {
        kart.item = rollItem(this.rng, this.position, 8);
        kart.rollIcon = null;
        this.emit("pickup");
      }
    }
  }

  updateAI(dt, kart) {
    const seg = findSegment(this.track, kart.dist + SEGMENT_LENGTH * 6);
    kart.boostTime = Math.max(0, kart.boostTime - dt);
    kart.starTime = Math.max(0, kart.starTime - dt);
    let top = MAX_SPEED * this.def.aiPace * kart.skill;
    top *= 1 - Math.min(0.26, Math.abs(seg.curve) * 0.032);
    const gap = kart.dist - this.player.dist;
    if (gap < -SEGMENT_LENGTH * 55) top *= 1.045;       // gentle comeback
    else if (gap > SEGMENT_LENGTH * 55) top *= 0.965;   // leader eases off
    if (kart.boostTime > 0) top = MAX_SPEED * 1.3;
    if (kart.starTime > 0) top = MAX_SPEED * 1.2;
    if (kart.spinTime > 0) {
      kart.spinTime -= dt;
      kart.speed = Math.max(MAX_SPEED * 0.14, kart.speed - MAX_SPEED * 1.5 * dt);
    } else {
      const accel = kart.speed < top ? 2400 : 4200;
      kart.speed += clamp(top - kart.speed, -accel * dt, accel * dt);
      // Racing line: lean into the bend, wander a little, dodge ink.
      let targetX = clamp(-seg.curve * 0.11, -0.62, 0.62) + Math.sin(this.time * 0.45 + kart.wander) * 0.22;
      const here = findSegment(this.track, kart.dist + SEGMENT_LENGTH * 3);
      if (here.slick && Math.abs(here.slick.x - kart.x) < 0.5) targetX = here.slick.x + (kart.x >= here.slick.x ? 0.75 : -0.75);
      kart.x += clamp(targetX - kart.x, -dt * 1.5, dt * 1.5);
      kart.x = clamp(kart.x, -0.92, 0.92);
    }
    const prevDist = kart.dist;
    kart.dist += kart.speed * dt;
    this.crossedPickups(prevDist, kart.dist, kart);
    kart.lap = clamp(Math.floor(kart.dist / this.track.length) + 1, 1, this.def.laps);
    // AI item economy: occasional held item, used with intent.
    if (kart.heldItem) {
      kart.useTimer -= dt;
      if (kart.useTimer <= 0) { const it = kart.heldItem; kart.heldItem = null; this.applyItem(kart, it); }
    }
  }

  checkKartCollisions(dt) {
    const p = this.player;
    for (const kart of this.karts) {
      if (!kart.isAI) continue;
      const dz = kart.dist - p.dist;
      if (Math.abs(dz) < 300 && overlap(p.x, 0.55, kart.x, 0.55, 0.8)) {
        if (p.starTime > 0) { this.spinKart(kart, "Star power! " + kart.racer.name + " spun!"); continue; }
        if (kart.starTime > 0) { this.spinKart(p); continue; }
        if (p.bumpCooldown <= 0 && p.spinTime <= 0) {
          p.bumpCooldown = 0.6;
          p.speed *= 0.84;
          kart.speed = Math.min(MAX_SPEED, kart.speed * 1.04);
          p.x += (p.x < kart.x ? -0.16 : 0.16);
          this.shake = Math.max(this.shake, 0.35);
          this.emit("bump");
          this.toast("Bump with " + kart.racer.name, "#ffffff");
        }
      }
    }
  }

  finishRace() {
    const p = this.player;
    p.finished = true;
    p.finishTime = this.raceTime;
    this.mode = "results";
    this.emit("fanfare");
    const finishDist = this.def.laps * this.track.length;
    this.results = this.standings().map((kart, i) => {
      let time;
      if (kart === p) time = p.finishTime;
      else if (kart.dist >= finishDist) time = this.raceTime - (kart.dist - finishDist) / Math.max(1, kart.speed);
      else time = this.raceTime + (finishDist - kart.dist) / Math.max(MAX_SPEED * 0.55, kart.speed);
      return { racer: kart.racer, place: i + 1, time, points: CUP_POINTS[i], isPlayer: kart === p };
    }).sort((a, b) => a.time - b.time).map((r, i) => ({ ...r, place: i + 1, points: CUP_POINTS[i] }));
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: 640 + this.rng.range(-420, 420), y: this.rng.range(-40, 180),
        vx: this.rng.range(-60, 60), vy: this.rng.range(40, 170), gravity: 130,
        life: this.rng.range(1.2, 2.6),
        color: ["#ffd94d", "#e84f7a", "#7fd4ff", "#8dff9a", "#ffb36b"][i % 5],
        size: this.rng.range(3, 7),
      });
    }
  }

  // Deterministic staged states for the entry screenshots.
  setupShot(kind) {
    const p = this.player;
    const place = (kart, dist, x, speed = MAX_SPEED * 0.86) => { kart.dist = dist; kart.x = x; kart.speed = speed; };
    if (kind === "grid") {
      this.mode = "countdown"; this.countdown = 2.4;
      return;
    }
    this.mode = "race";
    this.raceTime = 47.3;
    if (kind === "cover") {
      const base = this.track.length + SEGMENT_LENGTH * 96; // lap 2
      place(p, base, -0.18); p.lap = 2; p.coins = 7; p.item = "star"; p.boostTime = 1.4;
      const spots = [[820, 0.42], [430, -0.55], [150, 0.55], [-520, -0.5], [-980, 0.3], [-1500, -0.25], [1250, -0.1]];
      this.karts.filter((k) => k.isAI).forEach((k, i) => place(k, base + spots[i][0], spots[i][1]));
      this.toast("LAP 2/3 — Ember Boost!", "#ffb36b");
    } else if (kind === "drift") {
      const base = this.track.length * 2 + SEGMENT_LENGTH * 112; // final lap, arch ahead
      place(p, base, 0.30); p.lap = 3; p.coins = 11; p.item = "gust";
      p.drifting = true; p.driftDir = -1; p.driftCharge = 1.6; p.steerVis = -1;
      const spots = [[640, -0.45], [260, 0.5], [-420, 0.55], [-900, -0.4], [-1400, 0.15], [1080, 0.1], [-1900, -0.6]];
      this.karts.filter((k) => k.isAI).forEach((k, i) => place(k, base + spots[i][0], spots[i][1]));
      this.toast("FINAL LAP!", "#ffd94d");
    } else if (kind === "finish") {
      const finishDist = this.def.laps * this.track.length;
      place(p, finishDist + 400, 0.05); p.lap = 3; p.coins = 13; p.bestLap = 38.4;
      p.lapTimes = [41.2, 38.4, 39.1];
      this.raceTime = 118.7;
      const gaps = [-2100, -4500, -7200, -9900, -12900, -16200, -19800];
      this.karts.filter((k) => k.isAI).forEach((k, i) => place(k, finishDist + gaps[i], [-0.4, 0.45, -0.2, 0.3, -0.55, 0.15, -0.35][i]));
      this.finishRace();
    }
  }
}
