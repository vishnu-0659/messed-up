/* Procedural Web Audio SFX + Late-Night Lo-Fi Jazz BGM — zero external assets, zero copyright risk. */
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let musicRunning = false;
  let musicTimer = null;
  let masterGain = null;
  let musicGain = null;
  let warmLP = null;
  let musicMood = "chill"; // "chill" | "chase"
  let stepIdx = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 1;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.36; // sits warmly underneath SFX & demo voice-over
      warmLP = ctx.createBiquadFilter();
      warmLP.type = "lowpass";
      warmLP.frequency.value = 1450;
      musicGain.connect(warmLP);
      warmLP.connect(masterGain);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = "sine", vol = 0.08, slide = null, delay = 0) {
    if (muted) return;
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
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur = 0.25, vol = 0.05) {
    if (muted) return;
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
    gain.connect(masterGain);
    src.start();
  }

  // ---------------- Cozy Late-Night Lo-Fi Jazz Loop (86 BPM) ----------------
  // Classic warm ii-V-I-vi in F major: Gm9 -> C13 -> Fmaj9 -> Dm9
  const CHORDS = [
    [293.66, 349.23, 440.00, 523.25], // Gm9 voicing (D-F-A-C)
    [261.63, 329.63, 440.00, 466.16], // C13 voicing (C-E-A-Bb)
    [261.63, 329.63, 392.00, 440.00], // Fmaj9 voicing (C-E-G-A)
    [220.00, 261.63, 329.63, 349.23], // Dm9 voicing (A-C-E-F)
  ];
  const BASS = [
    [98.00, 110.00, 116.54, 130.81], // G - A - Bb - C walk
    [130.81, 146.83, 155.56, 164.81], // C - D - Eb - E walk
    [174.61, 164.81, 146.83, 130.81], // F - E - D - C walk
    [146.83, 130.81, 110.00, 103.83], // D - C - A - Ab walk back to G
  ];
  const MELODY_HINTS = [
    { bar: 0, beat: 2, f: 523.25 },
    { bar: 0, beat: 3, f: 587.33 },
    { bar: 1, beat: 1, f: 659.25 },
    { bar: 1, beat: 3, f: 587.33 },
    { bar: 2, beat: 0, f: 523.25 },
    { bar: 2, beat: 2, f: 440.00 },
    { bar: 3, beat: 1, f: 392.00 },
    { bar: 3, beat: 2, f: 440.00 },
  ];

  function playRhodesChord(freqs, dur = 1.9, delay = 0) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime + delay;
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const over = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      over.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      over.frequency.setValueAtTime(f * 2, t);
      const ovG = c.createGain();
      ovG.gain.value = 0.09;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085 - idx * 0.008, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      over.connect(ovG);
      ovG.connect(g);
      g.connect(musicGain);
      osc.start(t);
      over.start(t);
      osc.stop(t + dur + 0.05);
      over.stop(t + dur + 0.05);
    });
  }

  function playBass(freq, dur = 0.56) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function playBrush(accent = false, delay = 0) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime + delay;
    const dur = accent ? 0.08 : 0.045;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 4200;
    const g = c.createGain();
    g.gain.setValueAtTime(accent ? 0.055 : 0.032, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(musicGain);
    src.start(t);
  }

  function playMelody(freq) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime + 0.04;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.065, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.95);
  }

  // ---------------- Dynamic Stealth-Chase Music (152 BPM) ----------------
  const CHASE_BASS = [
    146.83, 146.83, 155.56, 146.83, 174.61, 146.83, 138.59, 130.81,
    146.83, 146.83, 155.56, 174.61, 185.00, 174.61, 155.56, 138.59,
  ];
  const CHASE_STABS = [
    [293.66, 311.13], [293.66, 349.23], [277.18, 349.23], [293.66, 440.00],
  ];

  function playKick(delay = 0) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(128, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  function playChaseBass(freq) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq / 2, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    osc.connect(g);
    g.connect(musicGain);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  function playChaseStab(freqs) {
    const c = ensure();
    if (!c || !musicGain) return;
    const t = c.currentTime;
    freqs.forEach((f) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(g);
      g.connect(musicGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  function tickMusic() {
    if (muted || !musicRunning) return;
    if (musicMood === "chase") {
      // 152 BPM eighth-note heartbeat panic groove!
      const s = stepIdx % 16;
      playChaseBass(CHASE_BASS[s]);
      if (s % 4 === 0) playKick(0); // heavy heartbeat!
      if (s % 4 === 1) playKick(0.02); // double thump-thump
      if (s % 2 === 1) playBrush(s % 4 === 3, 0); // ticking tension hat
      if (s % 4 === 0) playChaseStab(CHASE_STABS[Math.floor(s / 4)]);
      stepIdx = (stepIdx + 1) % 16;
      return;
    }

    const bar = Math.floor(stepIdx / 4) % 4;
    const beat = stepIdx % 4;
    const beatSec = 60 / 86;

    // Chord hits on beat 1 (warm sustain) + soft comping push on beat 3
    if (beat === 0) playRhodesChord(CHORDS[bar], beatSec * 2.8);
    if (beat === 2) playRhodesChord(CHORDS[bar], beatSec * 1.4, beatSec * 0.14);

    // Walking bass every beat
    playBass(BASS[bar][beat], beatSec * 0.88);

    // Swung jazz ride/brush feel
    playBrush(beat === 1 || beat === 3, 0);
    if (beat === 1 || beat === 3) playBrush(false, beatSec * 0.66);

    // Occasional soft Rhodes melody note
    const note = MELODY_HINTS.find((m) => m.bar === bar && m.beat === beat);
    if (note && (stepIdx % 8 < 4 || Math.random() < 0.65)) {
      playMelody(note.f);
    }

    stepIdx = (stepIdx + 1) % 16;
  }

  function rescheduleMusic() {
    if (musicTimer) clearInterval(musicTimer);
    if (!musicRunning) return;
    const intervalMs = musicMood === "chase" ? Math.round((60 / 152) * 500) : Math.round((60 / 86) * 1000);
    musicTimer = setInterval(tickMusic, intervalMs);
  }

  function setMusicMood(mood) {
    const next = mood === "chase" ? "chase" : "chill";
    if (musicMood === next) return;
    musicMood = next;
    stepIdx = 0;
    if (warmLP && ctx) {
      warmLP.frequency.setTargetAtTime(next === "chase" ? 2800 : 1450, ctx.currentTime, 0.12);
    }
    if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(next === "chase" ? 0.44 : 0.36, ctx.currentTime, 0.12);
    }
    if (musicRunning) {
      tickMusic();
      rescheduleMusic();
    }
  }

  function startMusic() {
    if (musicRunning) return;
    ensure();
    musicRunning = true;
    tickMusic();
    rescheduleMusic();
  }

  function stopMusic() {
    musicRunning = false;
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    startMusic,
    stopMusic,
    setMusicMood,
    toggleMute() {
      muted = !muted;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
      }
      if (!muted && !musicRunning) startMusic();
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
