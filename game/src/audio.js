// Synthesised sound: no audio files, everything is WebAudio oscillators and
// filtered noise. Created lazily on the first user gesture; headless runs
// (screenshots) simply never create it.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function thump() {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.12);
    gain.gain.setValueAtTime(0.5, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.15);
  }
  function whistle(times = 1) {
    const ac = ensure();
    if (!ac) return;
    for (let i = 0; i < times; i++) {
      const t0 = ac.currentTime + i * 0.28;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t0);
      osc.frequency.setValueAtTime(2550, t0 + 0.06);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
      gain.gain.setValueAtTime(0.12, t0 + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    }
  }
  function cheer() {
    const ac = ensure();
    if (!ac) return;
    const dur = 1.6;
    const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.min(1, i / (ac.sampleRate * 0.15)) * (1 - i / data.length);
      data[i] = (Math.random() * 2 - 1) * env * 0.5;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.6, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }
  return {
    play(event) {
      if (event === 'kick') thump();
      else if (event === 'goal') { cheer(); whistle(1); }
      else if (event === 'whistle') whistle(2);
    },
  };
}
