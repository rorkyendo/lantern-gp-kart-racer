// Procedural WebAudio: engine, skid, item jingles and a pentatonic
// festival loop. No audio files, starts on the first user gesture.
export class GameAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.musicTimer = 0; this.noteStep = 0;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass"; this.engineFilter.frequency.value = 500;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = "sawtooth";
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = "square";
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Skid: filtered noise, gain follows drift.
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.skid = this.ctx.createBufferSource(); this.skid.buffer = buffer; this.skid.loop = true;
    this.skidFilter = this.ctx.createBiquadFilter();
    this.skidFilter.type = "bandpass"; this.skidFilter.frequency.value = 900;
    this.skidGain = this.ctx.createGain(); this.skidGain.gain.value = 0;
    this.skid.connect(this.skidFilter); this.skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.master); this.skid.start();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; }
  update(dt, speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 190;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(350 + speedRatio * 1400, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.05 : 0, t, 0.1);
    this.skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.06);
    if (racing) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) { this.musicTimer = 0.21; this.pluck(); }
    }
  }
  pluck() {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 4, 2, 1, 0, -1];
    const idx = pattern[this.noteStep++ % pattern.length];
    if (idx < 0) return;
    this.tone(scale[idx], 0.16, "triangle", 0.045);
    if (this.noteStep % 8 === 0) this.tone(scale[0] / 2, 0.4, "sine", 0.06);
  }
  tone(freq, dur, type = "sine", gain = 0.08, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, "square", 0.07); }
  pickup() { this.tone(990, 0.09, "triangle", 0.09); setTimeout(() => this.tone(1320, 0.12, "triangle", 0.09), 60); }
  coin() { this.tone(1560, 0.07, "square", 0.035); }
  boost() { this.tone(300, 0.4, "sawtooth", 0.06, 900); }
  spin() { this.tone(700, 0.5, "square", 0.06, 140); }
  bump() { this.tone(120, 0.15, "sine", 0.12, 60); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, "triangle", 0.1), i * 130)); }
}
