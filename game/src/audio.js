// Audio: every sound is synthesised with WebAudio at run time — no sound files.
// A kick is a short low thump, a whistle is two tones, a crowd cheer is filtered noise
// that swells, and a click is a tiny blip. M toggles it; it starts muted until the
// player first interacts, so browsers never autoplay sound.
export function createAudio() {
  let ctx = null;
  let muted = true;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    muted = false;
  }
  function tone(freq, seconds, type, volume, when = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }
  function kick() {
    tone(140, 0.12, 'sine', 0.5);
    tone(70, 0.18, 'sine', 0.4, 0.01);
  }
  function whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      tone(2350, 0.28, 'square', 0.12, i * 0.35);
      tone(2450, 0.28, 'square', 0.08, i * 0.35);
    }
  }
  function blip() {
    tone(660, 0.07, 'sine', 0.2);
  }
  // The crowd: white noise through a low-pass filter, swelling up and fading over ~3 s.
  function cheer() {
    const c = ensure();
    if (!c || muted) return;
    try {
      const dur = 3;
      const buffer = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const gain = c.createGain();
      const t0 = c.currentTime;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter).connect(gain).connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur);
      crowdSource = src;
      crowdGain = gain;
    } catch {
      // Sound is decoration: a failure here never stops the game.
    }
  }
  function toggleMute() {
    muted = !muted;
    return muted;
  }
  return { unlock, kick, whistle, blip, cheer, toggleMute, get muted() { return muted; } };
}
