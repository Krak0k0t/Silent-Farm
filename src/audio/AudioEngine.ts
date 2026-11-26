export type MusicContext = 'menu' | 'meadow' | 'evening' | 'dread';

export interface AudioTrackInfo {
  id: MusicContext;
  title: string;
}

export const AUDIO_TRACKS: AudioTrackInfo[] = [
  { id: 'menu', title: 'Quiet Meadow Waltz' },
  { id: 'meadow', title: 'Pastel Morning Chores' },
  { id: 'evening', title: 'Hearth & Wool' },
  { id: 'dread', title: 'Beneath the Furrow' },
];

class SilentFarmAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;

  private isStarted = false;
  private isMuted = false;
  private isMusicPlaying = true;
  private musicVolume = 0.45;
  private ambientVolume = 0.35;
  private currentContext: MusicContext = 'menu';
  private dreadLevel = 0;
  private unevenLoop = false;

  private padTimer: number | null = null;
  private ambientTimer: number | null = null;
  private activePadNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];
  private listeners = new Set<() => void>();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.isMusicPlaying ? this.musicVolume : 0;
      this.musicBus.connect(this.masterGain);

      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = this.ambientVolume;
      this.ambientBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.6;
      this.sfxBus.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public start(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.isStarted) return;
    this.isStarted = true;
    this.startAmbientLoop();
    this.startMusicScheduler();
    this.ensureSubDrone();
    this.notify();
  }

  private ensureSubDrone(): void {
    if (!this.ctx || !this.musicBus || this.droneOsc) return;
    this.droneOsc = this.ctx.createOscillator();
    this.droneGain = this.ctx.createGain();
    this.droneOsc.type = 'sine';
    this.droneOsc.frequency.value = 55; // 55 Hz sub-drone
    this.droneGain.gain.value = 0;
    this.droneOsc.connect(this.droneGain);
    this.droneGain.connect(this.musicBus);
    this.droneOsc.start();
  }

  public setDread(dread: number): void {
    this.dreadLevel = Math.max(0, Math.min(1, dread));
    if (this.ctx && this.droneGain) {
      const targetDrone = this.dreadLevel > 0.5 ? (this.dreadLevel - 0.5) * 0.24 : 0;
      this.droneGain.gain.setTargetAtTime(targetDrone, this.ctx.currentTime, 0.8);
    }
  }

  public setUnevenLoop(enabled: boolean): void {
    this.unevenLoop = enabled;
  }

  /** Abruptly stops music & ambient (Day 21 Ending B: "словно дверь захлопнулась") */
  public cutMusicHard(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(0, now);
    }
    if (this.ambientBus) {
      this.ambientBus.gain.cancelScheduledValues(now);
      this.ambientBus.gain.setValueAtTime(0, now);
    }
    this.activePadNodes.forEach((n) => {
      try {
        n.gain.gain.setValueAtTime(0, now);
        n.osc.stop(now + 0.02);
      } catch {
        // Ignore already stopped
      }
    });
    this.activePadNodes = [];
  }

  public setContext(context: MusicContext): void {
    if (this.currentContext === context) return;
    this.currentContext = context;
    // Smooth 2.5s crossfade on music bus
    if (this.ctx && this.musicBus) {
      const now = this.ctx.currentTime;
      const targetVol = this.isMusicPlaying && !this.isMuted ? this.musicVolume : 0;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
      this.musicBus.gain.linearRampToValueAtTime(targetVol * 0.25, now + 1.1);
      this.musicBus.gain.linearRampToValueAtTime(targetVol, now + 2.5);
    }
    this.notify();
  }

  public togglePlay(): void {
    this.start();
    this.isMusicPlaying = !this.isMusicPlaying;
    if (this.ctx && this.musicBus) {
      const target = this.isMusicPlaying && !this.isMuted ? this.musicVolume : 0;
      this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
    this.notify();
  }

  public nextTrack(): void {
    this.start();
    const idx = AUDIO_TRACKS.findIndex((t) => t.id === this.currentContext);
    const next = AUDIO_TRACKS[(idx + 1) % AUDIO_TRACKS.length];
    this.setContext(next.id);
  }

  public prevTrack(): void {
    this.start();
    const idx = AUDIO_TRACKS.findIndex((t) => t.id === this.currentContext);
    const prev = AUDIO_TRACKS[(idx - 1 + AUDIO_TRACKS.length) % AUDIO_TRACKS.length];
    this.setContext(prev.id);
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.musicBus && this.isMusicPlaying && !this.isMuted) {
      this.musicBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.08);
    }
    this.notify();
  }

  public setAmbientVolume(v: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.ambientBus && !this.isMuted) {
      this.ambientBus.gain.setTargetAtTime(this.ambientVolume, this.ctx.currentTime, 0.08);
    }
    this.notify();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.1);
    }
    this.notify();
  }

  public getState() {
    const track = AUDIO_TRACKS.find((t) => t.id === this.currentContext) ?? AUDIO_TRACKS[0];
    return {
      isPlaying: this.isMusicPlaying,
      isMuted: this.isMuted,
      musicVolume: this.musicVolume,
      ambientVolume: this.ambientVolume,
      currentTrack: track,
    };
  }

  private startMusicScheduler(): void {
    if (this.padTimer !== null) return;
    let step = 0;

    const scheduleStep = () => {
      if (!this.ctx || !this.musicBus) return;
      if (this.isMusicPlaying && !this.isMuted) {
        this.playContextualBar(this.unevenLoop && step % 3 === 2 ? Math.max(0, step - 1) : step);
      }
      step = (step + 1) % 8;
      // Day 18 uneven waltz: occasionally repeats the exact second beat abruptly
      const intervalMs = this.unevenLoop && step % 3 === 0 ? 1150 : 2400;
      this.padTimer = window.setTimeout(scheduleStep, intervalMs);
    };

    scheduleStep();
  }

  private playContextualBar(step: number): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;

    // Pastel C4-E4-G4 triad detunes down to -90 cents as dread rises
    const detuneCents = -90 * this.dreadLevel;

    const chordsByContext: Record<MusicContext, number[][]> = {
      menu: [
        [261.63, 329.63, 392.0], // C major
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [196.0, 246.94, 293.66], // G
      ],
      meadow: [
        [261.63, 329.63, 392.0],
        [293.66, 349.23, 440.0],
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 329.63],
      ],
      evening: [
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
      ],
      dread: [
        [130.81, 196.0, 246.94],
        [123.47, 174.61, 233.08],
        [110.0, 164.81, 207.65],
        [130.81, 185.0, 246.94],
      ],
    };

    const chords = chordsByContext[this.currentContext];
    const chord = chords[step % chords.length];

    // Crossfade out old pad voices gracefully
    while (this.activePadNodes.length > 6) {
      const old = this.activePadNodes.shift();
      if (old) {
        old.gain.gain.setTargetAtTime(0.0001, now, 0.4);
        old.osc.stop(now + 1.5);
      }
    }

    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.musicBus) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      osc.detune.value = detuneCents + (idx === 1 ? -4 : 3);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075 / chord.length, now + 0.9);
      gain.gain.linearRampToValueAtTime(0.0001, now + 3.0);

      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 3.1);
      this.activePadNodes.push({ osc, gain });
    });

    // Gentle music-box note on top
    const melodyFreq = chord[step % chord.length] * 2;
    const mOsc = this.ctx.createOscillator();
    const mGain = this.ctx.createGain();
    mOsc.type = 'sine';
    mOsc.frequency.value = melodyFreq;
    mOsc.detune.value = detuneCents;
    mGain.gain.setValueAtTime(0.0001, now + 0.3);
    mGain.gain.linearRampToValueAtTime(0.035, now + 0.34);
    mGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    mOsc.connect(mGain);
    mGain.connect(this.musicBus);
    mOsc.start(now + 0.3);
    mOsc.stop(now + 1.65);
  }

  private startAmbientLoop(): void {
    if (this.ambientTimer !== null || !this.ctx || !this.ambientBus) return;

    // Continuous gentle filtered breeze noise
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(this.ambientBus);
    noise.start();

    // Occasional distant meadow chirp or cricket
    const chirp = () => {
      if (this.ctx && this.ambientBus && !this.isMuted && this.dreadLevel < 0.75) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const base = 1600 + Math.random() * 900;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.07);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.015, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(g);
        g.connect(this.ambientBus);
        osc.start(now);
        osc.stop(now + 0.16);
      }
      this.ambientTimer = window.setTimeout(chirp, 2800 + Math.random() * 4500);
    };
    this.ambientTimer = window.setTimeout(chirp, 1500);
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 + (Math.random() - 0.5) * 40, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playStartChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    this.start();
    const now = ctx.currentTime;
    [196.0, 293.66, 392.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.07 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
      osc.connect(g);
      g.connect(this.sfxBus!);
      osc.start(now + i * 0.07);
      osc.stop(now + 1.45);
    });
  }

  public playSliderRustle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900 + Math.random() * 200, now);
    g.gain.setValueAtTime(0.018, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playActionSfx(kind: 'step' | 'jump' | 'land' | 'water' | 'plant' | 'harvest' | 'knit' | 'eerie'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    const pitchVar = 1 + (Math.random() - 0.5) * 0.14;
    if (kind === 'jump') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(420 * pitchVar, now + 0.12);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } else if (kind === 'land' || kind === 'step') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((kind === 'land' ? 120 : 155) * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.06);
      g.gain.setValueAtTime(kind === 'land' ? 0.09 : 0.035, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    } else if (kind === 'water') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(980 * pitchVar, now + 0.16);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    } else if (kind === 'harvest' || kind === 'plant') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((kind === 'harvest' ? 523 : 330) * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'harvest' ? 784 : 440, now + 0.14);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    } else if (kind === 'knit') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(840 * pitchVar, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.05);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    } else {
      // Eerie tone
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.linearRampToValueAtTime(68, now + 0.8);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    }

    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  /**
   * TTS Whispers & Choir (pitch 0.3..0.5, rate 0.5..0.6, overlapping delays 120-400ms)
   */
  public speakWhisper(
    text: string,
    mode: 'whisper' | 'choir' | 'bee' | 'seventh' | 'aunt_ro' = 'whisper',
    lang = 'ru-RU'
  ): void {
    if (this.isMuted || typeof window === 'undefined') return;
    if (mode !== 'seventh') {
      this.playActionSfx('eerie');
    }

    if (!('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) ??
        voices[0];

      const speakOnce = (delayMs: number, pitch: number, rate: number, vol: number) => {
        window.setTimeout(() => {
          try {
            const utt = new SpeechSynthesisUtterance(text);
            if (matchedVoice) utt.voice = matchedVoice;
            utt.lang = lang;
            utt.pitch = pitch;
            utt.rate = rate;
            utt.volume = vol;
            synth.speak(utt);
          } catch {
            // Ignore headless speech restrictions
          }
        }, delayMs);
      };

      if (mode === 'choir') {
        speakOnce(0, 0.38, 0.55, 0.35);
        speakOnce(150, 0.44, 0.52, 0.28);
        speakOnce(340, 0.32, 0.58, 0.24);
      } else if (mode === 'bee') {
        speakOnce(0, 0.85, 0.88, 0.42);
        speakOnce(400, 0.65, 0.86, 0.22); // 0.4s bee chorus delay
      } else if (mode === 'seventh') {
        speakOnce(0, 1.0, 1.0, 0.58); // neutral clear non-stylized voice (Day 21 Ending C)
      } else if (mode === 'aunt_ro') {
        speakOnce(0, 0.78, 0.84, 0.46); // warm parental voice (Day 15 cellar & Day 20 ОНО)
      } else {
        speakOnce(0, 0.42, 0.55, 0.35);
      }
    } catch {
      // Safe fallback
    }
  }

  /* ---------- Day 12 Director's Cut Acoustic Blueprint ---------- */

  public playDay12TitleNote(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 329.63; // E4 single quiet pad note
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    if (pan) {
      pan.pan.value = 0.55; // right channel
      osc.connect(g).connect(pan).connect(this.musicBus);
    } else {
      osc.connect(g).connect(this.musicBus);
    }
    osc.start(now);
    osc.stop(now + 2.5);
  }

  public setEventSilenceDuck(ducked: boolean): void {
    if (!this.ctx || !this.musicBus || !this.ambientBus) return;
    const now = this.ctx.currentTime;
    const targetMusic = ducked ? 0.02 : (this.isMusicPlaying && !this.isMuted ? this.musicVolume : 0);
    const targetAmbient = ducked ? 0.01 : (this.isMuted ? 0 : this.ambientVolume);
    this.musicBus.gain.setTargetAtTime(targetMusic, now, 0.18);
    this.ambientBus.gain.setTargetAtTime(targetAmbient, now, 0.2);
  }

  /** Warm cocoa-pouring froth rumble (Day 12 Eye rise & end-of-night curtain close) */
  public playCocoaPourSfx(muffled = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    const now = ctx.currentTime;
    const dur = 1.15;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < bufferSize; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.88 + w * 0.12;
      // Soft bubbly froth envelope
      data[i] = lp * (0.65 + 0.35 * Math.sin((i / ctx.sampleRate) * 42));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = muffled ? 320 : 620;
    const g = ctx.createGain();
    const peak = muffled ? 0.09 : 0.16;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(g).connect(this.sfxBus);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  /** Pure detune-free C4-E4-G4 chord for 1.5s when waving back on Day 12 */
  public playPureWaveChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus || this.isMuted) return;
    const now = ctx.currentTime;
    [261.63, 329.63, 392.0].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq; // 0 cents detune!
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.25);
      g.gain.linearRampToValueAtTime(0.06, now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
      osc.connect(g).connect(this.musicBus!);
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  public playRoofCreakSfx(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.38);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public speakDay12Pleased(playerName: string, lang = 'ru-RU'): void {
    if (this.isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const ru = lang.startsWith('ru');
    const lines = ru
      ? ['оно довольно', 'довольно', `Оно довольно, ${playerName}`]
      : ['it is pleased', 'pleased', `It is pleased, ${playerName}`];
    const pitches = [0.5, 0.56, 0.62];
    const delays = [0, 750, 1450];
    try {
      const synth = window.speechSynthesis;
      const voices = synth.getVoices();
      const matched = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) ?? voices[0];
      lines.forEach((txt, i) => {
        window.setTimeout(() => {
          try {
            const utt = new SpeechSynthesisUtterance(txt);
            if (matched) utt.voice = matched;
            utt.lang = lang;
            utt.pitch = pitches[i];
            utt.rate = 0.56;
            utt.volume = 0.42;
            synth.speak(utt);
          } catch {
            // Safe ignore
          }
        }, delays[i]);
      });
    } catch {
      // Safe ignore
    }
  }
}

export const audioEngine = new SilentFarmAudioEngine();

