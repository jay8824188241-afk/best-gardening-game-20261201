// Gentle WebAudio sounds, synthesised in code (no audio files, no network): a soft pop for
// planting, a splash of filtered noise for watering, a bright chime for harvesting, coin ticks
// for selling, and a little two-note birdsong when a day ends. The context is created lazily on
// the first user gesture, so title and screenshot frames stay silent and error-free.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    return true;
  }

  function tone(freq, start, duration, type, gainValue, slideTo) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const t = context.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noiseBurst(start, duration, gainValue, filterFreq) {
    if (!context) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    const t = context.currentTime + start;
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(t);
  }

  function play(kind) {
    if (muted || !ensureContext()) return;
    if (kind === 'plant') { tone(320, 0, 0.12, 'sine', 0.16, 180); noiseBurst(0, 0.08, 0.05, 900); }
    else if (kind === 'water') { noiseBurst(0, 0.5, 0.14, 1800); tone(520, 0.05, 0.2, 'sine', 0.05, 380); }
    else if (kind === 'harvest') { tone(660, 0, 0.14, 'triangle', 0.16); tone(880, 0.08, 0.18, 'triangle', 0.14); }
    else if (kind === 'coin') { tone(990, 0, 0.08, 'square', 0.06); tone(1320, 0.07, 0.14, 'square', 0.06); }
    else if (kind === 'click') { tone(440, 0, 0.05, 'sine', 0.08); }
    else if (kind === 'error') { tone(160, 0, 0.16, 'sawtooth', 0.06, 110); }
    else if (kind === 'dayEnd') { tone(523, 0, 0.16, 'triangle', 0.12); tone(659, 0.12, 0.16, 'triangle', 0.12); tone(784, 0.24, 0.3, 'triangle', 0.12); }
    else if (kind === 'goal') { tone(587, 0, 0.12, 'triangle', 0.14); tone(740, 0.1, 0.12, 'triangle', 0.14); tone(880, 0.2, 0.24, 'triangle', 0.14); }
    else if (kind === 'refill') { noiseBurst(0, 0.3, 0.1, 1200); tone(380, 0.1, 0.15, 'sine', 0.07, 520); }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { play, toggleMute, isMuted: () => muted, unlock: ensureContext };
}
