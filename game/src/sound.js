// Synthesised sound only — no audio files. A two-oscillator engine hum whose
// pitch follows the player's speed, a filtered-noise scrape for drifting and
// grass, and short beeps for the countdown and the finish. Nothing is created
// until the first user gesture, so a silent screenshot run stays silent.
export function createSound() {
  let context = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let scrapeSource = null;
  let scrapeGain = null;
  let muted = false;

  /** Build the graph on the first gesture (browsers require one). */
  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = context.createOscillator();
      engineOsc2.type = 'square';
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineOsc2.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      engineOsc2.start();

      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      scrapeSource = context.createBufferSource();
      scrapeSource.buffer = buffer;
      scrapeSource.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      scrapeGain = context.createGain();
      scrapeGain.gain.value = 0;
      scrapeSource.connect(filter);
      filter.connect(scrapeGain);
      scrapeGain.connect(context.destination);
      scrapeSource.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  return {
    /** Call from any gesture handler; safe to call often. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** Follow the player's speed and surface, every frame while racing. */
    engine(speedRatio, scraping) {
      if (!context || muted) return;
      const now = context.currentTime;
      const freq = 55 + speedRatio * 175;
      engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, now, 0.06);
      engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.05, now, 0.1);
      scrapeGain.gain.setTargetAtTime(scraping ? 0.05 : 0, now, 0.08);
    },
    /** Silence the engine (title screen, pause, finish). */
    idle() {
      if (!context) return;
      engineGain.gain.setTargetAtTime(0, context.currentTime, 0.1);
      scrapeGain.gain.setTargetAtTime(0, context.currentTime, 0.1);
    },
    /** One short beep: 880 Hz for a count, 1320 Hz for GO, 660 Hz to finish. */
    beep(frequency, seconds = 0.14) {
      if (!ensure() || muted) return;
      try {
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.12, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
        osc.connect(gain);
        gain.connect(context.destination);
        osc.start();
        osc.stop(context.currentTime + seconds);
      } catch {
        // Sound is garnish: never let it break the game.
      }
    },
    toggleMute() {
      muted = !muted;
      if (context) {
        engineGain.gain.value = 0;
        scrapeGain.gain.value = 0;
      }
      return muted;
    },
    get isMuted() {
      return muted;
    },
  };
}
