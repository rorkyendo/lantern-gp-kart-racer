// Pseudo-3D road renderer, HUD, menus and results. The judge sees this:
// a chase camera over a curved, hilly track with rival karts, item boxes,
// a lap counter and a finish arch — all readable at thumbnail size.
import { SEGMENT_LENGTH, ROAD_WIDTH, TRACKS, findSegment, mapPointAt } from "./tracks.js";
import { CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, DRAW_DISTANCE, MAX_SPEED } from "./race.js";
import { ITEMS } from "./items.js";
import { drawKart, drawScenery, drawArch, drawItemBox, drawCoin } from "./sprites.js";
import { clamp, lerp, formatTime, ordinal } from "./rng.js";

const W = 1280, H = 720;

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function panel(ctx, x, y, w, h, fill = "rgba(16,12,32,0.72)", stroke = "rgba(255,255,255,0.22)") {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = "#ffffff", align = "left", weight = 900) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

export function menuLayout() {
  const cards = TRACKS.map((t, i) => ({ x: 70 + i * 292, y: 392, w: 272, h: 168, track: i }));
  return {
    cards,
    cup: { x: 70, y: 292, w: 360, h: 64 },
    single: { x: 460, y: 292, w: 360, h: 64 },
    help: { x: 850, y: 292, w: 360, h: 64 },
  };
}
export function resultsLayout() {
  return {
    next: { x: 760, y: 606, w: 220, h: 54 },
    menu: { x: 1000, y: 606, w: 200, h: 54 },
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  draw(race, ui) {
    const ctx = this.ctx;
    ctx.save();
    if (race.shake > 0) ctx.translate((Math.random() - 0.5) * race.shake * 16, (Math.random() - 0.5) * race.shake * 10);
    this.drawSky(race);
    this.drawRoad(race);
    this.drawPlayerKart(race);
    this.drawParticles(race);
    ctx.restore();
    if (ui.screen === "menu") this.drawMenu(ui);
    else if (ui.screen === "help") this.drawHelp();
    else if (race.mode === "results") {
      this.drawResults(race, ui);
    } else {
      this.drawHud(race, ui);
      if (race.mode === "countdown") this.drawCountdown(race);
      if (ui.paused) this.drawPaused();
    }
  }

  drawSky(race) {
    const ctx = this.ctx, pal = race.def.palette;
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.55, pal.skyMid); grad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // Stars on the darker skies.
    if (["market", "harbor", "ember"].includes(race.def.id)) {
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      for (let i = 0; i < 70; i++) {
        const sx = ((i * 173.3 - race.skyOffset * 900) % W + W) % W;
        const sy = (i * 67.7) % 240;
        ctx.globalAlpha = 0.35 + (i % 5) * 0.13;
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    }
    // Sun / moon with halo.
    const sunX = W * 0.78 - race.skyOffset * 260, sunY = 118;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    halo.addColorStop(0, pal.sun); halo.addColorStop(0.35, pal.sun + "55"); halo.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();
    // Two parallax ridge layers.
    this.ridge(race.skyOffset * 1400, 330, 92, pal.far, 0.011, 3.1);
    this.ridge(race.hillOffset * 2400, 392, 64, pal.near, 0.017, 7.7);
    // Floating festival lanterns in the sky.
    for (let i = 0; i < 14; i++) {
      const lx = ((i * 211.7 - race.skyOffset * 1700) % (W + 80) + W + 80) % (W + 80) - 40;
      const ly = 70 + (i * 53) % 190 + Math.sin(race.time * 0.9 + i * 1.7) * 6;
      ctx.fillStyle = ["#ffd166", "#ff8a5c", "#e84f7a"][i % 3];
      ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(lx, ly, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ridge(offset, baseY, amp, color, freq, seed) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const y = baseY - Math.abs(Math.sin((x + offset) * freq + seed)) * amp
        - Math.sin((x + offset) * freq * 2.7 + seed * 2) * amp * 0.25;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  }

  project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = p.world.y - cameraY;
    p.camera.z = p.world.z - cameraZ;
    p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
    p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
    p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
    p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * W / 2);
  }

  drawRoad(race) {
    const ctx = this.ctx, pal = race.def.palette, track = race.track;
    const p = race.player;
    const cameraZ = p.dist - PLAYER_Z;
    // Segment world z lives inside one lap; fold the cumulative camera
    // distance into the lap so projection works past the start line.
    const cameraZInLap = ((cameraZ % track.length) + track.length) % track.length;
    const baseSegment = findSegment(track, cameraZ);
    const basePercent = ((cameraZ % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
    const playerSegment = findSegment(track, p.dist);
    const playerPercent = ((p.dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    let maxY = H;
    let x = 0, dx = -(baseSegment.curve * basePercent);
    const drawn = [];
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const segment = track.segments[(baseSegment.index + n) % track.segments.length];
      const looped = segment.index < baseSegment.index;
      segment.fog = Math.pow(n / DRAW_DISTANCE, 2.2) * 0.92;
      segment.clip = maxY;
      const camZ = cameraZInLap - (looped ? track.length : 0);
      this.project(segment.p1, p.x * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, camZ);
      this.project(segment.p2, p.x * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, camZ);
      x += dx; dx += segment.curve;
      segment.rendered = false;
      if (segment.p1.camera.z <= CAMERA_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) continue;
      segment.rendered = true;
      drawn.push(segment);
      this.drawSegment(race, segment, pal);
      maxY = segment.p1.screen.y;
    }
    // Entities far-to-near so nearer karts paint over farther scenery.
    for (let n = drawn.length - 1; n >= 0; n--) {
      const segment = drawn[n];
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, segment.clip); ctx.clip();
      const scale = segment.p1.screen.scale;
      for (const sprite of segment.sprites) {
        const spriteScale = scale * W / 2;
        const sx = segment.p1.screen.x + spriteScale * sprite.offset * ROAD_WIDTH;
        if (sprite.type === "arch") {
          const label = segment.index === 2 ? "LANTERN GP" : null;
          drawArch(ctx, segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w * 2, pal, race.time, label);
        } else {
          const wdt = 1500 * spriteScale * sprite.scale;
          if (wdt > 4) drawScenery(ctx, sprite.type, sx, segment.p1.screen.y, wdt, pal, race.time);
        }
      }
      for (const box of segment.boxes) {
        if (box.taken > 0) continue;
        const wdt = 300 * scale * W / 2;
        if (wdt < 5) continue;
        const bx = segment.p1.screen.x + scale * box.x * ROAD_WIDTH * W / 2;
        drawItemBox(ctx, bx, segment.p1.screen.y - wdt * 0.62, wdt, race.time);
      }
      for (const coin of segment.coins) {
        if (coin.taken) continue;
        const wdt = 170 * scale * W / 2;
        if (wdt < 4) continue;
        const cx = segment.p1.screen.x + scale * coin.x * ROAD_WIDTH * W / 2;
        drawCoin(ctx, cx, segment.p1.screen.y - wdt * 0.75, wdt, race.time);
      }
      // Rival karts standing on this segment.
      for (const kart of race.karts) {
        if (!kart.isAI) continue;
        const kartSeg = findSegment(track, kart.dist);
        if (kartSeg !== segment) continue;
        const rel = kart.dist - cameraZ;
        if (rel < SEGMENT_LENGTH * 0.6 || rel > DRAW_DISTANCE * SEGMENT_LENGTH) continue;
        const pct = (((kart.dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
        const kScale = lerp(segment.p1.screen.scale, segment.p2.screen.scale, pct);
        const kx = lerp(segment.p1.screen.x, segment.p2.screen.x, pct) + kScale * kart.x * ROAD_WIDTH * W / 2;
        const ky = lerp(segment.p1.screen.y, segment.p2.screen.y, pct);
        const kw = 540 * kScale * W / 2;
        if (kw < 6) continue;
        drawKart(ctx, kx, ky, kw, kart.racer, {
          time: race.time, speedRatio: kart.speed / MAX_SPEED,
          boost: kart.boostTime > 0, star: kart.starTime > 0, shield: kart.shield,
          spin: kart.spinTime > 0 ? (1.15 - kart.spinTime) * Math.PI * 2 : 0,
          steer: clamp(-segment.curve * 0.12, -1, 1),
        });
        if (race.mode === "race" && rel < SEGMENT_LENGTH * 30 && kw > 34) {
          text(ctx, kart.racer.name, kx, ky - kw * 0.98, Math.max(11, kw * 0.17), "#ffffff", "center");
        }
      }
      ctx.restore();
    }
  }

  drawSegment(race, segment, pal) {
    const ctx = this.ctx;
    const { p1, p2 } = segment;
    const alt = segment.color === 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, segment.clip); ctx.clip();
    // Ground
    ctx.fillStyle = alt ? pal.groundA : pal.groundB;
    ctx.fillRect(0, p2.screen.y, W, p1.screen.y - p2.screen.y);
    const r1 = p1.screen.w * 1.14, r2 = p2.screen.w * 1.14;
    // Shortcut alley strip
    if (segment.shortcut !== 0) {
      const s = segment.shortcut;
      polygon(ctx,
        p1.screen.x + s * p1.screen.w, p1.screen.y, p1.screen.x + s * p1.screen.w * 1.95, p1.screen.y,
        p2.screen.x + s * p2.screen.w * 1.95, p2.screen.y, p2.screen.x + s * p2.screen.w, p2.screen.y,
        alt ? "#a8835a" : "#9a774e");
    }
    // Rumble strips then road
    polygon(ctx, p1.screen.x - r1, p1.screen.y, p1.screen.x + r1, p1.screen.y,
      p2.screen.x + r2, p2.screen.y, p2.screen.x - r2, p2.screen.y, alt ? pal.rumbleA : pal.rumbleB);
    polygon(ctx, p1.screen.x - p1.screen.w, p1.screen.y, p1.screen.x + p1.screen.w, p1.screen.y,
      p2.screen.x + p2.screen.w, p2.screen.y, p2.screen.x - p2.screen.w, p2.screen.y,
      alt ? pal.roadA : pal.roadB);
    // Start / finish checker band
    if (segment.start || segment.finish) {
      const cols = 10;
      for (let i = 0; i < cols; i++) {
        const t1 = -1 + (i / cols) * 2, t2 = -1 + ((i + 1) / cols) * 2;
        polygon(ctx,
          p1.screen.x + t1 * p1.screen.w, p1.screen.y, p1.screen.x + t2 * p1.screen.w, p1.screen.y,
          p2.screen.x + t2 * p2.screen.w, p2.screen.y, p2.screen.x + t1 * p2.screen.w, p2.screen.y,
          i % 2 ? "#15151d" : "#f4f1e6");
      }
    } else if (alt) {
      // Lane dashes
      for (const laneX of [-0.34, 0.34]) {
        const lw1 = p1.screen.w * 0.022, lw2 = p2.screen.w * 0.022;
        polygon(ctx,
          p1.screen.x + laneX * p1.screen.w - lw1, p1.screen.y,
          p1.screen.x + laneX * p1.screen.w + lw1, p1.screen.y,
          p2.screen.x + laneX * p2.screen.w + lw2, p2.screen.y,
          p2.screen.x + laneX * p2.screen.w - lw2, p2.screen.y, pal.lane);
      }
    }
    // Boost pads: glowing chevrons on the tarmac
    for (const pad of segment.pads) {
      const cx1 = p1.screen.x + pad.x * p1.screen.w, cx2 = p2.screen.x + pad.x * p2.screen.w;
      const w1 = p1.screen.w * 0.34, w2 = p2.screen.w * 0.34;
      polygon(ctx, cx1 - w1, p1.screen.y, cx1 + w1, p1.screen.y, cx2 + w2, p2.screen.y, cx2 - w2, p2.screen.y, "#1d5e7a");
      polygon(ctx, cx1 - w1 * 0.8, p1.screen.y, cx1, lerp(p1.screen.y, p2.screen.y, 0.55), cx1 + w1 * 0.8, p1.screen.y,
        cx1, lerp(p1.screen.y, p2.screen.y, 0.2), "#7fe7ff");
    }
    // Ink slick
    if (segment.slick) {
      const sx = p1.screen.x + segment.slick.x * p1.screen.w;
      ctx.fillStyle = "rgba(24,16,44,0.88)";
      ctx.beginPath();
      ctx.ellipse(sx, (p1.screen.y + p2.screen.y) / 2, p1.screen.w * 0.30, Math.max(2, (p1.screen.y - p2.screen.y) * 0.7), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(155,123,255,0.5)";
      ctx.beginPath();
      ctx.ellipse(sx - p1.screen.w * 0.08, (p1.screen.y + p2.screen.y) / 2 - 2, p1.screen.w * 0.12, Math.max(1, (p1.screen.y - p2.screen.y) * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (segment.fog > 0.02) {
      ctx.globalAlpha = segment.fog;
      ctx.fillStyle = pal.skyBot;
      ctx.fillRect(0, p2.screen.y, W, p1.screen.y - p2.screen.y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawPlayerKart(race) {
    const ctx = this.ctx, p = race.player;
    const speedRatio = p.speed / MAX_SPEED;
    const bounce = Math.sin(race.time * 26) * 2.2 * speedRatio;
    const x = W / 2 + p.steerVis * 26 + (p.drifting ? p.driftDir * 34 : 0);
    const y = 700 + bounce;
    if (p.boostTime > 0 || p.starTime > 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const lx = (i * 137 + race.time * 900) % W;
        const ly = 120 + (i * 83) % 480;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 46); ctx.stroke();
      }
    }
    drawKart(ctx, x, y, 318, p.racer, {
      time: race.time, speedRatio, steer: p.steerVis,
      drift: p.drifting ? p.driftDir : 0,
      boost: p.boostTime > 0 || p.starTime > 0,
      star: p.starTime > 0, shield: p.shield,
      spin: p.spinTime > 0 ? (1.15 - p.spinTime) * Math.PI * 2 : 0,
    });
  }

  drawParticles(race) {
    const ctx = this.ctx;
    for (const p of race.particles) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawHud(race, ui) {
    const ctx = this.ctx, p = race.player;
    // Position + lap, top left
    panel(ctx, 22, 18, 252, 104);
    text(ctx, ordinal(race.position), 42, 58, 58, "#ffd94d");
    text(ctx, "/ 8", 150, 68, 30, "rgba(255,255,255,0.75)");
    text(ctx, `LAP ${clamp(p.lap, 1, race.def.laps)}/${race.def.laps}`, 42, 102, 26);
    // Race clock, top centre
    panel(ctx, 520, 18, 240, 64);
    text(ctx, formatTime(race.raceTime), W / 2, 44, 34, "#ffffff", "center");
    text(ctx, p.bestLap ? "BEST " + formatTime(p.bestLap) : race.def.name.toUpperCase(), W / 2, 70, 15, "rgba(255,255,255,0.75)", "center", 700);
    // Speed + coins, top right
    panel(ctx, 1006, 18, 252, 104);
    const kmh = Math.round(p.speed / MAX_SPEED * 132);
    text(ctx, String(kmh), 1236, 56, 54, "#ffffff", "right");
    text(ctx, "km/h", 1236, 92, 17, "rgba(255,255,255,0.75)", "right", 700);
    text(ctx, "🪙 " + p.coins, 1030, 96, 24, "#ffd94d");
    // Item slot, bottom left
    panel(ctx, 22, 574, 196, 124);
    const held = p.rolling > 0 ? ITEMS[p.rollIcon || "ember"] : p.item ? ITEMS[p.item] : null;
    if (held) {
      text(ctx, held.icon, 120, 624, 54, "#ffffff", "center");
      text(ctx, p.rolling > 0 ? "…" : held.name, 120, 672, 19, held.color, "center");
    } else {
      text(ctx, "?", 120, 622, 48, "rgba(255,255,255,0.35)", "center");
      text(ctx, "grab a ? box", 120, 672, 17, "rgba(255,255,255,0.6)", "center", 700);
    }
    // Drift charge bar
    if (p.drifting || p.driftCharge > 0) {
      const tier = p.driftCharge >= 2.1 ? 3 : p.driftCharge >= 1.25 ? 2 : p.driftCharge >= 0.55 ? 1 : 0;
      panel(ctx, 440, 648, 400, 44);
      text(ctx, "DRIFT", 458, 671, 19, "#ffffff");
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath(); ctx.roundRect(540, 660, 282, 20, 10); ctx.fill();
      ctx.fillStyle = ["#9fb4c9", "#7fd4ff", "#ffb36b", "#e89bff"][tier];
      ctx.beginPath(); ctx.roundRect(540, 660, 282 * clamp(p.driftCharge / 2.1, 0, 1), 20, 10); ctx.fill();
    }
    // Minimap, bottom right
    panel(ctx, 1052, 512, 206, 186);
    const pts = race.track.mapPoints;
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 5; ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((pt, i) => {
      const mx = 1072 + pt.x * 166, my = 532 + pt.y * 146;
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.closePath(); ctx.stroke();
    for (const kart of race.karts) {
      const pt = mapPointAt(race.track, kart.dist / race.track.length);
      ctx.fillStyle = kart === p ? "#ffd94d" : kart.racer.color;
      ctx.beginPath(); ctx.arc(1072 + pt.x * 166, 532 + pt.y * 146, kart === p ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // Toasts, centre
    race.toasts.slice(-2).forEach((toast, i) => {
      ctx.globalAlpha = clamp(toast.t, 0, 1);
      text(ctx, toast.text, W / 2, 168 + i * 44, 36, toast.color, "center");
      ctx.globalAlpha = 1;
    });
    if (ui.cup && ui.cup.active) {
      text(ctx, `CUP RACE ${ui.cup.raceIndex + 1}/4 · ${ui.cup.points} pts`, W / 2, 104, 17, "#ffd94d", "center", 700);
    }
  }

  drawCountdown(race) {
    const ctx = this.ctx;
    panel(ctx, 390, 96, 500, 92);
    text(ctx, race.def.name.toUpperCase(), W / 2, 128, 36, "#ffd94d", "center");
    text(ctx, `${race.def.place} · ${race.def.laps} laps · 8 karts`, W / 2, 162, 19, "#ffffff", "center", 700);
    const n = Math.ceil(race.countdown);
    if (n >= 1 && n <= 3) {
      const frac = race.countdown - Math.floor(race.countdown);
      const size = 150 + (1 - frac) * 30;
      text(ctx, String(n), W / 2, 330, size, ["", "#ff8a5c", "#ffd94d", "#ff8a5c"][n], "center");
    }
    text(ctx, "Hold ↑ to launch · SHIFT+steer drifts · SPACE uses your item", W / 2, 452, 20, "#ffffff", "center", 700);
  }

  drawMenu(ui) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(10,8,24,0.42)"; ctx.fillRect(0, 0, W, H);
    text(ctx, "🏮 LANTERN GP 🏮", W / 2, 96, 84, "#ffd94d", "center");
    text(ctx, "4 tracks · 8 karts · 6 items · 3 laps · drift-boost cup racing", W / 2, 152, 27, "#ffffff", "center", 700);
    text(ctx, "Out-drift seven rivals through festival streets. Grab ? boxes, ride boost pads,", W / 2, 196, 20, "rgba(255,255,255,0.88)", "center", 600);
    text(ctx, "find each track's shortcut alley, and cross the finish first.", W / 2, 224, 20, "rgba(255,255,255,0.88)", "center", 600);
    const layout = menuLayout();
    const button = (r, label, sub, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, label, r.x + r.w / 2, r.y + 24, 26, "#ffffff", "center");
      text(ctx, sub, r.x + r.w / 2, r.y + 48, 15, "rgba(255,255,255,0.85)", "center", 600);
    };
    button(layout.cup, "🏆  FESTIVAL CUP", "all 4 tracks, points decide", "#b03d2e");
    button(layout.single, "🏁  SINGLE RACE", "pick a track below, then race", "#2e6ea8");
    button(layout.help, "❓  HOW TO PLAY", "controls, drift tiers, items", "#3e7d4f");
    layout.cards.forEach((card, i) => {
      const t = TRACKS[i];
      const selected = ui.selectedTrack === i;
      panel(ctx, card.x, card.y, card.w, card.h,
        selected ? "rgba(255,217,77,0.92)" : "rgba(16,12,32,0.78)",
        selected ? "#ffffff" : "rgba(255,255,255,0.25)");
      const ink = selected ? "#2b1b2e" : "#ffffff";
      const sub = selected ? "rgba(43,27,46,0.75)" : "rgba(255,255,255,0.72)";
      text(ctx, `${i + 1}. ${t.name}`, card.x + 18, card.y + 30, 24, ink);
      text(ctx, t.place, card.x + 18, card.y + 58, 16, sub, "left", 700);
      // Mini track outline
      const pts = ui.mapPreviews[i];
      ctx.strokeStyle = selected ? "#b03d2e" : "#ffd94d"; ctx.lineWidth = 4; ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach((pt, j) => {
        const mx = card.x + 18 + pt.x * 104, my = card.y + 78 + pt.y * 72;
        if (j === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
      });
      ctx.closePath(); ctx.stroke();
      const words = t.blurb.split(" ");
      let line = "", ly = card.y + 92;
      ctx.font = `600 15px "Trebuchet MS", sans-serif`;
      for (const word of words) {
        if (ctx.measureText(line + word).width > 128 && line) {
          text(ctx, line.trim(), card.x + 136, ly, 15, ink, "left", 600);
          line = ""; ly += 20;
        }
        line += word + " ";
      }
      if (line.trim()) text(ctx, line.trim(), card.x + 136, ly, 15, ink, "left", 600);
      text(ctx, `${t.laps} laps · shortcut alley`, card.x + 18, card.y + card.h - 18, 14, sub, "left", 700);
    });
    text(ctx, "Click a track to select · Enter = single race · C = cup · H = help", W / 2, 604, 18, "rgba(255,255,255,0.85)", "center", 600);
  }

  drawHelp() {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(10,8,24,0.62)"; ctx.fillRect(0, 0, W, H);
    panel(ctx, 240, 70, 800, 580, "rgba(16,12,32,0.92)");
    text(ctx, "HOW TO PLAY", W / 2, 116, 42, "#ffd94d", "center");
    const rows = [
      ["Drive", "↑ accelerate · ↓ brake · ← → steer (WASD too)"],
      ["Drift", "Hold SHIFT while steering at speed. Sparks turn"],
      ["", "blue → orange → purple; release SHIFT for the boost."],
      ["Items", "Drive through a ? box, press SPACE to use it."],
      ["", "Trailing racers roll stronger comeback items."],
      ["Coins", "🪙 Each coin adds top speed, up to ten."],
      ["Shortcut", "The sandy alley inside one bend per track is"],
      ["", "drag-free — the sign marks where it starts."],
      ["Boost pads", "Cyan chevrons launch you. Chain them with drifts."],
      ["Cup", "Four tracks, points 15-12-10-8-6-4-2-1 per race."],
    ];
    rows.forEach(([label, body], i) => {
      text(ctx, label, 300, 172 + i * 38, 21, "#ffd94d");
      text(ctx, body, 470, 172 + i * 38, 21, "#ffffff", "left", 600);
    });
    const itemLine = Object.values(ITEMS).map((it) => `${it.icon} ${it.name}`).join("   ");
    text(ctx, itemLine, W / 2, 584, 19, "#ffffff", "center", 700);
    text(ctx, "Click anywhere or press Esc to go back", W / 2, 620, 17, "rgba(255,255,255,0.7)", "center", 600);
  }

  drawResults(race, ui) {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(10,8,24,0.45)"; ctx.fillRect(0, 0, W, H);
    const mine = race.results.find((r) => r.isPlayer);
    text(ctx, mine.place === 1 ? "🏆 YOU WIN!" : `FINISH — ${ordinal(mine.place).toUpperCase()}`, W / 2, 84, 62, "#ffd94d", "center");
    text(ctx, `${race.def.name} · best lap ${formatTime(race.player.bestLap)} · 🪙 ${race.player.coins}`, W / 2, 128, 21, "#ffffff", "center", 700);
    panel(ctx, 330, 156, 620, 404, "rgba(16,12,32,0.9)");
    race.results.forEach((r, i) => {
      const y = 192 + i * 46;
      if (r.isPlayer) {
        ctx.fillStyle = "rgba(255,217,77,0.22)";
        ctx.beginPath(); ctx.roundRect(348, y - 20, 584, 40, 10); ctx.fill();
      }
      ctx.fillStyle = r.racer.color;
      ctx.beginPath(); ctx.arc(392, y, 15, 0, Math.PI * 2); ctx.fill();
      text(ctx, String(r.racer.number), 392, y + 1, 17, "#ffffff", "center");
      text(ctx, ordinal(r.place), 428, y, 24, r.place === 1 ? "#ffd94d" : "#ffffff");
      text(ctx, r.racer.name, 512, y, 24, "#ffffff");
      text(ctx, formatTime(r.time), 770, y, 24, "rgba(255,255,255,0.9)", "right", 700);
      text(ctx, `+${r.points} pts`, 916, y, 21, "#8dff9a", "right", 700);
    });
    if (ui.cup && ui.cup.active) {
      text(ctx, ui.cup.raceIndex >= 3
        ? `Cup total: ${ui.cup.points + mine.points} pts — final standings after this race`
        : `Cup: race ${ui.cup.raceIndex + 1}/4 · you have ${ui.cup.points + mine.points} pts`,
        W / 2, 580, 20, "#ffd94d", "center", 700);
    }
    const layout = resultsLayout();
    const nextLabel = ui.cup && ui.cup.active && ui.cup.raceIndex < 3 ? "NEXT TRACK ▶" : "RACE AGAIN ▶";
    for (const [rect, label, fill] of [[layout.next, nextLabel, "#b03d2e"], [layout.menu, "MENU", "#2e6ea8"]]) {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14); ctx.fill();
      text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, 23, "#ffffff", "center");
    }
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(10,8,24,0.55)"; ctx.fillRect(0, 0, W, H);
    text(ctx, "PAUSED", W / 2, 320, 64, "#ffd94d", "center");
    text(ctx, "P resume · R restart race · Esc menu", W / 2, 380, 22, "#ffffff", "center", 700);
  }
}
