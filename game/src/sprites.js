// All art is drawn with canvas paths at render time: karts seen from
// behind, festival scenery, item boxes and coins. No image assets.
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const h = w * 0.82;
  const tilt = (opts.steer || 0) * 0.06 + (opts.drift || 0) * 0.28;
  const spin = opts.spin || 0;
  ctx.save();
  ctx.translate(x, y);
  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, w * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  if (opts.star) {
    ctx.fillStyle = `hsla(${(opts.time * 360) % 360}, 95%, 65%, 0.35)`;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.4, w * 0.62, h * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(tilt + spin);
  const squash = 1 + Math.sin((opts.time || 0) * 22 + x) * 0.012 * (opts.speedRatio || 0);
  ctx.scale(1, squash);
  // Boost flames
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fl = w * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(side * w * 0.24, -h * 0.16, side * w * 0.24, -h * 0.16 + fl);
      grad.addColorStop(0, "#fff3b0"); grad.addColorStop(0.4, "#ff9a2f"); grad.addColorStop(1, "rgba(255,60,30,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.24 - w * 0.07, -h * 0.18);
      ctx.lineTo(side * w * 0.24 + w * 0.07, -h * 0.18);
      ctx.lineTo(side * w * 0.24, -h * 0.18 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#191922";
    rr(ctx, side > 0 ? w * 0.34 : -w * 0.51, -h * 0.34, w * 0.17, h * 0.34, w * 0.05); ctx.fill();
    ctx.fillStyle = "#3a3a48";
    rr(ctx, side > 0 ? w * 0.36 : -w * 0.49, -h * 0.30, w * 0.13, h * 0.26, w * 0.04); ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.beginPath(); ctx.arc(side * w * 0.425, -h * 0.17, w * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  // Chassis and side pods
  ctx.fillStyle = racer.dark;
  rr(ctx, -w * 0.42, -h * 0.42, w * 0.84, h * 0.30, w * 0.08); ctx.fill();
  ctx.fillStyle = racer.color;
  rr(ctx, -w * 0.38, -h * 0.48, w * 0.76, h * 0.30, w * 0.09); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  rr(ctx, -w * 0.38, -h * 0.48, w * 0.76, h * 0.09, w * 0.05); ctx.fill();
  // Number plate
  ctx.fillStyle = "#fff8ec";
  rr(ctx, -w * 0.13, -h * 0.44, w * 0.26, h * 0.22, w * 0.04); ctx.fill();
  ctx.fillStyle = "#22222e";
  ctx.font = `900 ${Math.max(9, w * 0.17)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(racer.number), 0, -h * 0.325);
  // Spoiler
  ctx.fillStyle = racer.dark;
  rr(ctx, -w * 0.34, -h * 0.62, w * 0.07, h * 0.16, 3); ctx.fill();
  rr(ctx, w * 0.27, -h * 0.62, w * 0.07, h * 0.16, 3); ctx.fill();
  ctx.fillStyle = racer.color;
  rr(ctx, -w * 0.44, -h * 0.70, w * 0.88, h * 0.10, w * 0.04); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  rr(ctx, -w * 0.44, -h * 0.63, w * 0.88, h * 0.035, 3); ctx.fill();
  // Driver torso, arms and helmet
  ctx.fillStyle = racer.suit;
  rr(ctx, -w * 0.17, -h * 0.78, w * 0.34, h * 0.34, w * 0.10); ctx.fill();
  ctx.strokeStyle = racer.suit; ctx.lineWidth = w * 0.09; ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.70);
    ctx.lineTo(side * w * 0.30, -h * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.88, w * 0.165, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.arc(0, -h * 0.88, w * 0.165, Math.PI * 1.15, Math.PI * 1.55); ctx.lineTo(0, -h * 0.88); ctx.fill();
  ctx.fillStyle = racer.color;
  rr(ctx, -w * 0.038, -h * 1.045, w * 0.076, h * 0.20, w * 0.035); ctx.fill();
  ctx.fillStyle = "rgba(20,20,32,0.85)";
  ctx.beginPath(); ctx.ellipse(0, -h * 0.745, w * 0.155, h * 0.045, 0, 0, Math.PI); ctx.fill();
  // Exhausts
  ctx.fillStyle = "#8b93a3";
  for (const side of [-1, 1]) { rr(ctx, side * w * 0.24 - w * 0.045, -h * 0.20, w * 0.09, h * 0.09, 3); ctx.fill(); }
  if (opts.shield) {
    ctx.strokeStyle = "rgba(127,212,255,0.9)"; ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.58, h * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(127,212,255,0.14)";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.58, h * 0.58, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3 + x * 0.01) * w * 0.08;
  ctx.save(); ctx.translate(x, y + bob);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.ellipse(0, w * 0.55 - bob, w * 0.42, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, "#ffe95e"); grad.addColorStop(0.5, "#ff9a2f"); grad.addColorStop(1, "#e84f7a");
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = Math.max(1.5, w * 0.05);
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.18); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${w * 0.62}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, w * 0.03);
  ctx.restore();
}

export function drawCoin(ctx, x, y, w, time) {
  const squish = Math.abs(Math.cos(time * 4 + x * 0.02)) * 0.75 + 0.25;
  ctx.save(); ctx.translate(x, y); ctx.scale(squish, 1);
  ctx.fillStyle = "#ffd94d";
  ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#d99a16"; ctx.lineWidth = Math.max(1, w * 0.09); ctx.stroke();
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath(); ctx.arc(0, 0, w * 0.30, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawScenery(ctx, type, x, y, w, palette, time) {
  ctx.save(); ctx.translate(x, y);
  const u = w / 100; // unit
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(0, 0, 42 * u, 7 * u, 0, 0, Math.PI * 2); ctx.fill();
  if (type === "lanternPost") {
    ctx.fillStyle = "#3a2c22"; ctx.fillRect(-2.5 * u, -95 * u, 5 * u, 95 * u);
    ctx.fillRect(-2.5 * u, -98 * u, 26 * u, 4 * u);
    for (let i = 0; i < 2; i++) {
      const lx = 8 * u + i * 15 * u, ly = -82 * u + Math.sin(time * 2 + x) * 1.5 * u;
      const glow = ctx.createRadialGradient(lx, ly, 2 * u, lx, ly, 20 * u);
      glow.addColorStop(0, "rgba(255,205,110,0.85)"); glow.addColorStop(1, "rgba(255,160,60,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 20 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i ? "#ff8a5c" : "#ffd166";
      ctx.beginPath(); ctx.ellipse(lx, ly, 8 * u, 10 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8a3b2e"; ctx.fillRect(lx - 5 * u, ly - 12 * u, 10 * u, 3 * u);
    }
  } else if (type === "stall") {
    ctx.fillStyle = "#6b4632"; ctx.fillRect(-38 * u, -42 * u, 76 * u, 42 * u);
    ctx.fillStyle = "#8a5a3d"; ctx.fillRect(-38 * u, -42 * u, 76 * u, 8 * u);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? "#f4ead8" : "#c94f4f";
      ctx.beginPath();
      ctx.moveTo((-46 + i * 15.3) * u, -44 * u);
      ctx.lineTo((-38 + i * 15.3) * u, -72 * u);
      ctx.lineTo((-23 + i * 15.3) * u, -72 * u);
      ctx.lineTo((-31 + i * 15.3) * u, -44 * u);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ["#ffb36b", "#ff8a5c", "#ffd166", "#e84f7a", "#8dff9a"][i];
      ctx.beginPath(); ctx.arc((-28 + i * 14) * u, -52 * u, 5.5 * u, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#3a2c22";
    ctx.fillRect(-40 * u, -72 * u, 4 * u, 72 * u); ctx.fillRect(36 * u, -72 * u, 4 * u, 72 * u);
  } else if (type === "banner") {
    ctx.fillStyle = "#33333f"; ctx.fillRect(-2 * u, -105 * u, 4 * u, 105 * u);
    const wave = Math.sin(time * 3 + x * 0.01) * 3 * u;
    ctx.fillStyle = "#e84f7a";
    ctx.beginPath();
    ctx.moveTo(2 * u, -104 * u); ctx.lineTo(38 * u, -98 * u + wave);
    ctx.lineTo(34 * u, -64 * u + wave); ctx.lineTo(2 * u, -70 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe95e";
    ctx.beginPath(); ctx.arc(18 * u, -84 * u + wave * 0.6, 7 * u, 0, Math.PI * 2); ctx.fill();
  } else if (type === "tree") {
    ctx.fillStyle = "#5a4030"; ctx.fillRect(-4 * u, -45 * u, 8 * u, 45 * u);
    for (const [cx, cy, r, c] of [[0, -78, 34, "#2f7d4f"], [-24, -58, 24, "#35935c"], [24, -58, 24, "#2a6e45"], [0, -58, 26, "#3da368"]]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx * u, cy * u, r * u, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === "bamboo") {
    for (let i = -2; i <= 2; i++) {
      const bx = i * 13 * u, bh = (95 + (i % 2) * 18) * u;
      ctx.fillStyle = i % 2 ? "#4da35f" : "#5fb56e";
      ctx.fillRect(bx - 3 * u, -bh, 6 * u, bh);
      ctx.fillStyle = "#3a7d49";
      for (let s = 1; s < 5; s++) ctx.fillRect(bx - 3.5 * u, -bh * s / 5, 7 * u, 2.5 * u);
      ctx.fillStyle = "#6fc47c";
      ctx.beginPath(); ctx.ellipse(bx + 8 * u, -bh + 6 * u, 13 * u, 4 * u, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(bx - 8 * u, -bh + 16 * u, 12 * u, 4 * u, 0.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (type === "rock") {
    ctx.fillStyle = "#6e625e";
    ctx.beginPath();
    ctx.moveTo(-42 * u, 0); ctx.lineTo(-30 * u, -38 * u); ctx.lineTo(-6 * u, -58 * u);
    ctx.lineTo(24 * u, -46 * u); ctx.lineTo(42 * u, -14 * u); ctx.lineTo(38 * u, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#877a74";
    ctx.beginPath();
    ctx.moveTo(-30 * u, -38 * u); ctx.lineTo(-6 * u, -58 * u); ctx.lineTo(10 * u, -30 * u); ctx.lineTo(-14 * u, -18 * u);
    ctx.closePath(); ctx.fill();
  } else if (type === "crane") {
    ctx.strokeStyle = "#2e6ea8"; ctx.lineWidth = 5 * u; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -110 * u); ctx.lineTo(52 * u, -110 * u); ctx.stroke();
    ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(0, -110 * u); ctx.lineTo(-30 * u, -78 * u); ctx.lineTo(0, -60 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(42 * u, -110 * u); ctx.lineTo(42 * u, -66 * u); ctx.stroke();
    ctx.fillStyle = "#c94f4f"; ctx.fillRect(28 * u, -66 * u, 28 * u, 18 * u);
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(0, -114 * u, 4 * u, 0, Math.PI * 2); ctx.fill();
  } else if (type === "crate") {
    const cols = ["#2e7fb8", "#c94f4f", "#3e8e5a"];
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect((-36 + (i % 2) * 8) * u, (-26 - i * 24) * u, 72 * u, 24 * u);
      ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 2 * u;
      for (let k = 1; k < 5; k++) {
        ctx.beginPath();
        ctx.moveTo((-36 + (i % 2) * 8 + k * 14.4) * u, (-26 - i * 24) * u);
        ctx.lineTo((-36 + (i % 2) * 8 + k * 14.4) * u, (-2 - i * 24) * u);
        ctx.stroke();
      }
    });
  } else if (type === "emberVent") {
    ctx.fillStyle = "#3d2b2b";
    ctx.beginPath();
    ctx.moveTo(-40 * u, 0); ctx.lineTo(-16 * u, -30 * u); ctx.lineTo(14 * u, -34 * u); ctx.lineTo(40 * u, 0);
    ctx.closePath(); ctx.fill();
    const flick = 0.8 + Math.sin(time * 9 + x) * 0.2;
    const glow = ctx.createRadialGradient(0, -26 * u, 2 * u, 0, -26 * u, 34 * u);
    glow.addColorStop(0, `rgba(255,170,60,${0.9 * flick})`); glow.addColorStop(1, "rgba(255,80,20,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -26 * u, 34 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb36b";
    ctx.beginPath(); ctx.ellipse(0, -27 * u, 13 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill();
  } else if (type === "shortcutSign") {
    ctx.fillStyle = "#3a2c22"; ctx.fillRect(-2.5 * u, -52 * u, 5 * u, 52 * u);
    ctx.fillStyle = "#ffd94d";
    rr(ctx, -30 * u, -82 * u, 60 * u, 32 * u, 6 * u); ctx.fill();
    ctx.strokeStyle = "#8a5a16"; ctx.lineWidth = 3 * u; rr(ctx, -30 * u, -82 * u, 60 * u, 32 * u, 6 * u); ctx.stroke();
    ctx.fillStyle = "#5a3a08";
    ctx.font = `900 ${17 * u}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("SHORTCUT", 0, -65 * u);
  }
  ctx.restore();
}

// Overhead lantern arch spanning the road; width is the road width in px.
export function drawArch(ctx, x, y, roadW, palette, time, label) {
  const h = roadW * 0.42;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "#4a2e35";
  ctx.fillRect(-roadW * 0.58, -h, roadW * 0.045, h);
  ctx.fillRect(roadW * 0.535, -h, roadW * 0.045, h);
  ctx.fillStyle = "#6b3a44";
  ctx.fillRect(-roadW * 0.62, -h - roadW * 0.055, roadW * 1.24, roadW * 0.055);
  ctx.fillStyle = "#8a4a52";
  ctx.fillRect(-roadW * 0.62, -h - roadW * 0.07, roadW * 1.24, roadW * 0.02);
  const cols = ["#ffd166", "#ff8a5c", "#e84f7a", "#8dff9a", "#7fd4ff"];
  for (let i = 0; i < 9; i++) {
    const lx = -roadW * 0.5 + i * roadW * 0.125;
    const ly = -h + roadW * 0.045 + Math.sin(time * 2.4 + i) * roadW * 0.006;
    ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = Math.max(1, roadW * 0.004);
    ctx.beginPath(); ctx.moveTo(lx, -h); ctx.lineTo(lx, ly - roadW * 0.03); ctx.stroke();
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.ellipse(lx, ly, roadW * 0.028, roadW * 0.036, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.ellipse(lx - roadW * 0.01, ly - roadW * 0.012, roadW * 0.009, roadW * 0.014, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (label) {
    ctx.fillStyle = "#fff3d6";
    ctx.font = `900 ${Math.max(10, roadW * 0.045)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, 0, -h - roadW * 0.028);
  }
  ctx.restore();
}
