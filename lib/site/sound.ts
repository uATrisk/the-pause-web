// Original soundscapes. No audio requests or startup playback.

export interface NatureSoundController {
  toggle(): Promise<boolean>;
  change(sceneIndex: number): void;
  silence(): void;
  dispose(): void;
}

type AudioContextConstructor = typeof AudioContext;

export function createNatureSound(): NatureSoundController {
  let context: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let source: (() => void) | null = null;
  let active = false;
  let scene = 0;
  let disposed = false;

  const vary = (a: number, b: number) => a + Math.random() * (b - a);

  function init() {
    const Ctor: AudioContextConstructor | undefined =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: AudioContextConstructor })
        .webkitAudioContext;
    if (!Ctor) {
      throw new Error("Web Audio API is unavailable");
    }
    context = new Ctor();
    const sr = context.sampleRate;
    noise = context.createBuffer(2, sr * 7, sr);
    for (let i = 0; i < 2; i++) {
      const channel = noise.getChannelData(i);
      for (let j = 0; j < channel.length; j++) {
        channel[j] = Math.random() * 2 - 1;
      }
    }
  }

  function landscape(place: number): () => void {
    const c = context!;
    const buffer = noise!;
    const start = c.currentTime;
    const track = c.createGain();
    const nodes: AudioScheduledSourceNode[] = [];
    track.connect(c.destination);
    track.gain.setValueAtTime(0, start);
    track.gain.linearRampToValueAtTime(0.52, start + 1.35);

    function layer(
      frequency: number,
      volume: number,
      period: number,
      depth: number
    ) {
      const src = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const amp = c.createGain();
      src.buffer = buffer;
      src.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.68;
      amp.gain.value = volume;
      src.connect(filter).connect(amp).connect(track);
      const lfo = c.createOscillator();
      const intensity = c.createGain();
      lfo.frequency.value = 1 / period;
      intensity.gain.value = depth * volume;
      lfo.connect(intensity).connect(amp.gain);
      lfo.start();
      src.start(0, vary(0, 6));
      nodes.push(src, lfo);
    }

    // Quiet wind, rolling shore and deeper forest, each with separate swells.
    if (place === 0) {
      layer(230, 0.58, 12, 0.35);
      layer(1250, 0.17, 5, 0.23);
      layer(3800, 0.032, 9, 0.56);
    }
    if (place === 1) {
      layer(180, 0.85, 7.8, 0.6);
      layer(640, 0.48, 7.8, 0.87);
      layer(3300, 0.106, 7.8, 0.96);
      layer(2100, 0.066, 4.2, 0.7);
    }
    if (place === 2) {
      layer(115, 0.85, 14, 0.45);
      layer(450, 0.37, 8, 0.29);
      layer(2400, 0.065, 4, 0.29);
    }

    let nextSong: ReturnType<typeof setTimeout> | undefined;
    let disconnectTimer: ReturnType<typeof setTimeout> | undefined;

    function sing() {
      if (disposed || !active) return;
      const n = place === 0 ? 3 : 2;
      const base = place === 0 ? vary(2200, 3100) : vary(1250, 1900);
      const pan = vary(-0.72, 0.72);
      for (let i = 0; i < n; i++) {
        const bird = c.createOscillator();
        const env = c.createGain();
        const t = c.currentTime + i * 0.17;
        const duration = vary(0.09, 0.16);
        const hz = base * vary(0.88, 1.1);
        bird.frequency.setValueAtTime(hz, t);
        bird.frequency.exponentialRampToValueAtTime(
          hz * vary(1.16, 1.38),
          t + duration * 0.4
        );
        bird.frequency.exponentialRampToValueAtTime(hz * 0.93, t + duration);
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(vary(0.007, 0.016), t + 0.024);
        env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
        if (typeof c.createStereoPanner === "function") {
          const panner = c.createStereoPanner();
          panner.pan.value = pan;
          bird.connect(env).connect(panner).connect(track);
        } else {
          bird.connect(env).connect(track);
        }
        bird.start(t);
        bird.stop(t + duration + 0.01);
      }
      nextSong = setTimeout(sing, vary(7000, 16000));
    }

    if (place !== 1) nextSong = setTimeout(sing, 1700);

    return () => {
      if (nextSong !== undefined) clearTimeout(nextSong);
      if (disconnectTimer !== undefined) clearTimeout(disconnectTimer);
      try {
        const t = c.currentTime;
        const level = track.gain.value;
        track.gain.cancelScheduledValues(t);
        track.gain.setValueAtTime(level, t);
        track.gain.linearRampToValueAtTime(0, t + 0.45);
        nodes.forEach((node) => {
          try {
            node.stop(t + 0.55);
          } catch {
            // node already stopped
          }
        });
        disconnectTimer = setTimeout(() => {
          try {
            track.disconnect();
          } catch {
            // already disconnected
          }
        }, 680);
      } catch {
        // context already closed
      }
    };
  }

  function sync() {
    source?.();
    source = null;
    if (active && context && !disposed) {
      source = landscape(scene);
    }
  }

  return {
    async toggle() {
      if (disposed) return false;
      if (!context) init();
      if (context!.state === "suspended") await context!.resume();
      active = !active;
      sync();
      return active;
    },
    change(n: number) {
      scene = n;
      sync();
    },
    silence() {
      active = false;
      sync();
    },
    dispose() {
      disposed = true;
      active = false;
      source?.();
      source = null;
      if (context) {
        const ctx = context;
        context = null;
        noise = null;
        void ctx.close().catch(() => {});
      }
    },
  };
}
