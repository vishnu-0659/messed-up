/* Procedural Web Audio SFX — zero external assets, instant response. */
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = "sine", vol = 0.08, slide = null, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur = 0.25, vol = 0.05) {
    const c = ensure();
    if (!c) return;
    const bufferSize = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    step() { tone(130 + Math.random() * 25, 0.045, "triangle", 0.025, 70); },
    pickup() {
      tone(520, 0.08, "triangle", 0.08, 760);
      tone(780, 0.1, "sine", 0.06, 980, 0.05);
    },
    cash() {
      tone(988, 0.09, "square", 0.045, 988);
      tone(1319, 0.18, "triangle", 0.07, 1319, 0.06);
    },
    fridge() {
      tone(220, 0.09, "triangle", 0.06, 310);
      noise(0.09, 0.025);
    },
    sizzle() {
      noise(0.32, 0.055);
      tone(340, 0.16, "sawtooth", 0.02, 520);
    },
    cookGood() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, "triangle", 0.08, null, i * 0.06));
    },
    cookBad() {
      tone(260, 0.2, "sawtooth", 0.06, 120);
      tone(175, 0.28, "sawtooth", 0.06, 90, 0.12);
    },
    caught() {
      tone(660, 0.12, "square", 0.06, 520);
      tone(490, 0.2, "square", 0.065, 220, 0.11);
    },
    nap() {
      tone(392, 0.22, "sine", 0.06, 330);
      tone(294, 0.34, "sine", 0.05, 246, 0.18);
    },
    click() { tone(600, 0.04, "sine", 0.04, 520); },
    win() {
      [523, 659, 784, 1046, 1319].forEach((f, i) => tone(f, 0.2, "triangle", 0.09, null, i * 0.07));
    },
    lose() {
      [392, 349, 311, 261].forEach((f, i) => tone(f, 0.24, "sawtooth", 0.05, f * 0.92, i * 0.1));
    },
  };
})();
