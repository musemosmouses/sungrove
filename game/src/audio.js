// Every sound is synthesized with WebAudio: no audio files, no network, just
// short oscillator and noise envelopes. The context is created on the first
// user gesture (browsers block audio before one), and every call is guarded so
// a missing context never breaks the game. M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (AudioContext === undefined) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0, slideTo = null) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const start = ctx.currentTime + when;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // Audio is decoration: never let a sound error stop the game.
    }
  }

  // A counter that seeds the noise buffer, so even the sound shapes come from a
  // fixed stream and never from an unseeded random: the game owns no randomness
  // the seed does not explain.
  let noiseSeed = 0x12345678;

  function noise(duration, volume, filterFrequency) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const start = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        noiseSeed = (Math.imul(noiseSeed ^ (noiseSeed >>> 15), 1 | noiseSeed) + 0x6d2b79f5) | 0;
        const value = ((noiseSeed ^ (noiseSeed >>> 14)) >>> 0) / 4294967296;
        data[i] = (value * 2 - 1) * (1 - i / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFrequency;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(start);
    } catch {
      // Audio is decoration: never let a sound error stop the game.
    }
  }

  // One named sound per game moment. Short, soft, and pitched so the actions
  // feel different from each other: a low thud for the hoe, a splash for water,
  // a rising chime for harvest, a bright ding for coins.
  const sounds = {
    hoe() {
      noise(0.12, 0.25, 500);
      tone(140, 0.1, 'triangle', 0.18, 0, 90);
    },
    plant() {
      tone(520, 0.09, 'sine', 0.2, 0, 760);
      tone(780, 0.1, 'sine', 0.14, 0.07, 980);
    },
    water() {
      noise(0.28, 0.2, 1400);
      tone(420, 0.22, 'sine', 0.1, 0.02, 300);
    },
    harvest() {
      tone(660, 0.1, 'sine', 0.2);
      tone(880, 0.12, 'sine', 0.2, 0.08);
      tone(1320, 0.16, 'sine', 0.16, 0.16);
    },
    coin() {
      tone(988, 0.09, 'square', 0.08);
      tone(1319, 0.14, 'square', 0.08, 0.07);
    },
    error() {
      tone(180, 0.16, 'sawtooth', 0.1, 0, 140);
    },
    pest() {
      tone(300, 0.08, 'square', 0.1, 0, 520);
      tone(300, 0.08, 'square', 0.1, 0.1, 520);
    },
    sleep() {
      tone(392, 0.22, 'sine', 0.16);
      tone(330, 0.22, 'sine', 0.16, 0.18);
      tone(262, 0.34, 'sine', 0.16, 0.36);
    },
    click() {
      tone(700, 0.05, 'sine', 0.12);
    },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((frequency, index) => tone(frequency, 0.22, 'triangle', 0.18, index * 0.13));
    },
  };

  function play(name) {
    const sound = sounds[name];
    if (sound !== undefined) sound();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { play, toggleMute, isMuted, unlock: ensure };
}
