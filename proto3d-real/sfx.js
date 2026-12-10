// Tiny synthesized sound effects (Claude's build, 12/10): no audio files, just shaped noise and tones.
// Sound is half of game feel; these are placeholders until real sounds are picked. Shared by proto2d/ and the 3D game.
// Browsers only allow sound after the first key or click, so call wake() from an input handler.

export function createSfx() {
  let ac = null, master = null, noiseBuf = null;
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.35;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function noise({ dur = 0.08, freq = 1200, q = 1, vol = 0.5, type = 'bandpass', sweep = 1 }) {
    if (!ac) return;
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  function tone({ dur = 0.1, f0 = 400, f1 = 200, vol = 0.3, type = 'square', delay = 0 }) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    gn.gain.setValueAtTime(0.0001, ac.currentTime);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(gn); gn.connect(master); o.start(ac.currentTime); o.stop(t + dur + 0.02);
  }
  const vary = (v, a = 0.12) => v * (1 + (Math.random() * 2 - 1) * a);   // no two steps sound identical
  const last = {};
  const gate = (name, gap) => { const t = performance.now(); if (t - (last[name] || 0) < gap * 1000) return false; last[name] = t; return true; };   // many hits in one frame make one sound
  return {
    wake,
    step: () => noise({ dur: 0.045, freq: vary(1700), q: 2, vol: 0.18 }),
    jump: () => { noise({ dur: 0.12, freq: 900, sweep: 2.4, q: 1.5, vol: 0.25 }); tone({ dur: 0.09, f0: 300, f1: 520, vol: 0.06 }); },
    land: () => { noise({ dur: 0.1, freq: 500, sweep: 0.5, q: 1, vol: 0.4 }); tone({ dur: 0.08, f0: 140, f1: 60, vol: 0.18, type: 'sine' }); },
    roll: () => noise({ dur: 0.22, freq: vary(700), sweep: 0.6, q: 0.8, vol: 0.32 }),
    weave: () => noise({ dur: 0.13, freq: 2200, sweep: 0.5, q: 3, vol: 0.2 }),
    duck: () => noise({ dur: 0.06, freq: 900, q: 2, vol: 0.15 }),
    swing: (n = 0) => noise({ dur: 0.11, freq: vary(2600 + n * 400), sweep: 0.35, q: 2.5, vol: 0.32 }),
    cast: () => { noise({ dur: 0.14, freq: vary(1400), sweep: 2, q: 4, vol: 0.18 }); tone({ dur: 0.12, f0: 500, f1: 900, vol: 0.05, type: 'triangle' }); },
    hit: () => { if (!gate('hit', 0.06)) return; tone({ dur: 0.12, f0: 180, f1: 50, vol: 0.4, type: 'triangle' }); noise({ dur: 0.07, freq: 3000, sweep: 0.4, vol: 0.4 }); },
    hurt: () => { tone({ dur: 0.18, f0: 420, f1: 120, vol: 0.2 }); noise({ dur: 0.12, freq: 600, vol: 0.35 }); },
    dodge: () => tone({ dur: 0.09, f0: 900, f1: 1400, vol: 0.07, type: 'sine' }),
    fire: kind => tone({ dur: 0.1, f0: kind === 'low' ? 160 : 700, f1: kind === 'low' ? 90 : 300, vol: 0.12, type: 'triangle' }),
    skid: () => noise({ dur: 0.09, freq: 2600, sweep: 0.6, q: 1.2, vol: 0.14 }),
    // a rising three-note chime, brighter for rarer items
    pickup: (rarity = 0) => [0, 1, 2].forEach(i => tone({ dur: 0.16, f0: 520 * Math.pow(1.26, i + rarity * 0.5), f1: 530 * Math.pow(1.26, i + rarity * 0.5), vol: 0.09, type: 'triangle', delay: i * 0.07 })),
    parry: () => { tone({ dur: 0.35, f0: 1500, f1: 1400, vol: 0.12, type: 'triangle' }); noise({ dur: 0.08, freq: 4200, vol: 0.35 }); },
  };
}
