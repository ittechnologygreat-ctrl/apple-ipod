import { EQSettings } from '../types';

export class IPodAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;

  // Multi-Stage Hardware Equalizer Nodes
  private subBassFilter: BiquadFilterNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private midFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private spatialAirFilter: BiquadFilterNode | null = null;

  // Dolby Atmos 3D Spatial Audio Widener Nodes
  private stereoPanner: StereoPannerNode | null = null;
  private spatialGainNode: GainNode | null = null;
  private delayNodeL: DelayNode | null = null;
  private delayNodeR: DelayNode | null = null;
  private analyser: AnalyserNode | null = null;

  private isPlaying = false;
  private isPaused = false;
  private startTime = 0;
  private pauseOffset = 0;
  private currentDuration = 0;
  private currentBlob: Blob | null = null;

  private onEndedCallback: (() => void) | null = null;
  private onProgressCallback: ((time: number) => void) | null = null;
  private animFrameId: number | null = null;

  public initCtx(): AudioContext {
    if (!this.ctx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtxClass();

      // Master Gain & Analyser for visualizer
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;

      // 1. Sub-Bass Filter (< 90Hz) for Dolby Atmos rumble
      this.subBassFilter = this.ctx.createBiquadFilter();
      this.subBassFilter.type = 'lowshelf';
      this.subBassFilter.frequency.value = 90;
      this.subBassFilter.gain.value = 0;

      // 2. Punch Bass Filter (250Hz)
      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'peaking';
      this.bassFilter.frequency.value = 250;
      this.bassFilter.Q.value = 1.0;
      this.bassFilter.gain.value = 0;

      // 3. Vocal / Acoustic Mid Filter (1.2kHz)
      this.midFilter = this.ctx.createBiquadFilter();
      this.midFilter.type = 'peaking';
      this.midFilter.frequency.value = 1200;
      this.midFilter.Q.value = 0.8;
      this.midFilter.gain.value = 0;

      // 4. Crisp Treble Filter (4.5kHz)
      this.trebleFilter = this.ctx.createBiquadFilter();
      this.trebleFilter.type = 'highshelf';
      this.trebleFilter.frequency.value = 4500;
      this.trebleFilter.gain.value = 0;

      // 5. Dolby Atmos 3D Spatial Air Filter (12kHz)
      this.spatialAirFilter = this.ctx.createBiquadFilter();
      this.spatialAirFilter.type = 'highshelf';
      this.spatialAirFilter.frequency.value = 12000;
      this.spatialAirFilter.gain.value = 0;

      // Connect EQ chain
      this.subBassFilter.connect(this.bassFilter);
      this.bassFilter.connect(this.midFilter);
      this.midFilter.connect(this.trebleFilter);
      this.trebleFilter.connect(this.spatialAirFilter);
      this.spatialAirFilter.connect(this.masterGain);

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    return this.ctx;
  }

  // Play iconic Apple Startup Chord / Boot Chime (Rich F# Major analog chord)
  public playBootChime() {
    try {
      const ctx = this.initCtx();
      const now = ctx.currentTime;

      // F# Major Chord Frequencies: F#2 (92.5), C#3 (138.6), F#3 (185.0), A#3 (233.1), C#4 (277.2), F#4 (369.99)
      const freqs = [92.5, 138.6, 185.0, 233.1, 277.2, 369.99, 554.37];
      const masterChimeGain = ctx.createGain();
      masterChimeGain.gain.setValueAtTime(0.25, now);
      masterChimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const weight = idx === 0 ? 0.4 : idx === 2 ? 0.35 : 0.2;
        noteGain.gain.setValueAtTime(weight, now);
        noteGain.gain.exponentialRampToValueAtTime(0.001, now + (idx < 2 ? 2.4 : 1.8));

        osc.connect(noteGain);
        noteGain.connect(masterChimeGain);

        osc.start(now);
        osc.stop(now + 2.5);
      });

      masterChimeGain.connect(ctx.destination);
      this.triggerHaptic([30, 40, 60]);
    } catch {
      // ignore
    }
  }

  // Play iconic Apple iPod Click Wheel tactile tick sound
  public playClickWheelTick(volumeMultiplier = 1) {
    if (volumeMultiplier <= 0) return;
    try {
      const ctx = this.initCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.015);

      const targetGain = 0.08 * Math.max(0.1, Math.min(2, volumeMultiplier));
      gain.gain.setValueAtTime(targetGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.02);
    } catch {
      // ignore audio click error
    }
  }

  // Real tactile haptic vibration
  public triggerHaptic(durationMs: number | number[] = 12, pattern?: number[]) {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        if (Array.isArray(durationMs)) {
          navigator.vibrate(durationMs);
        } else if (pattern) {
          navigator.vibrate(pattern);
        } else {
          navigator.vibrate(durationMs);
        }
      }
    } catch {
      // ignore haptic error
    }
  }

  // Strong haptic alert pattern for phone orientation warnings
  public triggerWarningHaptic() {
    this.triggerHaptic([120, 60, 120, 60, 200]);
  }

  // Play warning / orientation alert sound with strong haptic pulses
  public playWarningAlert() {
    try {
      const ctx = this.initCtx();
      const now = ctx.currentTime;

      // Two-tone warning beep (540Hz -> 420Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(540, now);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.13);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(420, now + 0.14);
      gain2.gain.setValueAtTime(0.14, now + 0.14);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.14);
      osc2.stop(now + 0.33);

      this.triggerWarningHaptic();
    } catch {
      this.triggerWarningHaptic();
    }
  }

  public setVolume(volume: number) {
    if (this.masterGain && this.ctx) {
      const normVal = Math.max(0, Math.min(100, volume)) / 100;
      this.masterGain.gain.setTargetAtTime(normVal, this.ctx.currentTime, 0.02);
    }
  }

  // Fade out volume and pause gracefully (for Sleep Timer)
  public fadeOutAndPause(durationMs = 2500, onComplete?: () => void) {
    if (!this.masterGain || !this.ctx || !this.isPlaying) {
      this.pause();
      if (onComplete) onComplete();
      return;
    }

    const now = this.ctx.currentTime;
    const durationSec = durationMs / 1000;
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + durationSec);

    setTimeout(() => {
      this.pause();
      if (onComplete) onComplete();
    }, durationMs + 50);
  }

  // Update EQ with Dolby Atmos 3D Spatial Audio & Presets
  public updateEQ(eq: EQSettings) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Apply Presets & Dolby Atmos Spatial Audio Curve
    if (eq.dolbyAtmos || eq.preset === 'dolby-atmos') {
      // Dolby Atmos: Deep Sub-bass (+7dB), Warm Vocal Center (+2dB), Expanded Spatial Air (+6dB @ 12kHz)
      this.subBassFilter?.gain.setTargetAtTime(7.5, now, 0.05);
      this.bassFilter?.gain.setTargetAtTime(3.5, now, 0.05);
      this.midFilter?.gain.setTargetAtTime(2.0, now, 0.05);
      this.trebleFilter?.gain.setTargetAtTime(4.0, now, 0.05);
      this.spatialAirFilter?.gain.setTargetAtTime(6.5, now, 0.05);
    } else if (eq.preset === 'vintage-apple') {
      // Classic Wolfson DAC sound: Warm rich lows (+4dB), Smooth mids (+1.5dB), Silky highs (+2dB)
      this.subBassFilter?.gain.setTargetAtTime(3.5, now, 0.05);
      this.bassFilter?.gain.setTargetAtTime(4.0, now, 0.05);
      this.midFilter?.gain.setTargetAtTime(1.5, now, 0.05);
      this.trebleFilter?.gain.setTargetAtTime(2.0, now, 0.05);
      this.spatialAirFilter?.gain.setTargetAtTime(1.0, now, 0.05);
    } else if (eq.preset === 'bass-boost') {
      // Heavy Bass Club Punch: +9dB Low-end kick
      this.subBassFilter?.gain.setTargetAtTime(8.5, now, 0.05);
      this.bassFilter?.gain.setTargetAtTime(7.0, now, 0.05);
      this.midFilter?.gain.setTargetAtTime(-1.0, now, 0.05);
      this.trebleFilter?.gain.setTargetAtTime(3.0, now, 0.05);
      this.spatialAirFilter?.gain.setTargetAtTime(2.0, now, 0.05);
    } else if (eq.preset === 'vocal-acoustic') {
      // Crisp Vocal & Acoustic Sparkle
      this.subBassFilter?.gain.setTargetAtTime(-2.0, now, 0.05);
      this.bassFilter?.gain.setTargetAtTime(0.0, now, 0.05);
      this.midFilter?.gain.setTargetAtTime(4.5, now, 0.05);
      this.trebleFilter?.gain.setTargetAtTime(6.0, now, 0.05);
      this.spatialAirFilter?.gain.setTargetAtTime(4.0, now, 0.05);
    } else {
      // Flat / Studio Neutral Audiophile
      const extraBass = eq.bassBoost ? 6 : 0;
      this.subBassFilter?.gain.setTargetAtTime(extraBass * 0.8, now, 0.05);
      this.bassFilter?.gain.setTargetAtTime(eq.bass + extraBass, now, 0.05);
      this.midFilter?.gain.setTargetAtTime(0, now, 0.05);
      this.trebleFilter?.gain.setTargetAtTime(eq.treble, now, 0.05);
      this.spatialAirFilter?.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  public async playBlobTrack(
    blob: Blob,
    startTimeSec = 0,
    onEnded?: () => void,
    onProgress?: (t: number) => void
  ) {
    this.stopCurrent();
    const ctx = this.initCtx();

    this.currentBlob = blob;
    this.onEndedCallback = onEnded || null;
    this.onProgressCallback = onProgress || null;

    try {
      const arrayBuffer = await blob.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

      this.currentDuration = audioBuffer.duration;
      this.pauseOffset = startTimeSec;

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.subBassFilter!);

      source.onended = () => {
        if (this.isPlaying && this.onEndedCallback) {
          this.onEndedCallback();
        }
      };

      this.startTime = ctx.currentTime - startTimeSec;
      source.start(0, startTimeSec);
      this.sourceNode = source;
      this.isPlaying = true;
      this.isPaused = false;

      this.startProgressTimer();
    } catch (e) {
      console.error('Error decoding audio:', e);
    }
  }

  private startProgressTimer() {
    this.stopProgressTimer();

    const update = () => {
      if (!this.isPlaying || this.isPaused || !this.ctx) return;

      const currentSec = this.ctx.currentTime - this.startTime;

      if (this.onProgressCallback) {
        this.onProgressCallback(Math.min(currentSec, this.currentDuration));
      }

      if (currentSec >= this.currentDuration) {
        this.stopCurrent();
        if (this.onEndedCallback) {
          this.onEndedCallback();
        }
        return;
      }

      this.animFrameId = requestAnimationFrame(update);
    };

    this.animFrameId = requestAnimationFrame(update);
  }

  private stopProgressTimer() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  public pause() {
    if (!this.isPlaying || this.isPaused || !this.ctx) return;

    this.pauseOffset = this.ctx.currentTime - this.startTime;
    this.isPaused = true;
    this.isPlaying = false;

    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch {
        // ignore
      }
    }

    this.stopProgressTimer();
  }

  public resume(onEnded?: () => void, onProgress?: (t: number) => void) {
    if (!this.isPaused || !this.currentBlob) return;
    this.playBlobTrack(this.currentBlob, this.pauseOffset, onEnded, onProgress);
  }

  public stopCurrent() {
    this.isPlaying = false;
    this.isPaused = false;
    this.pauseOffset = 0;

    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }

    this.stopProgressTimer();
  }

  public getSpectrumData(): number[] {
    if (!this.analyser || !this.isPlaying) {
      return new Array(12).fill(0);
    }
    const array = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(array);

    const bars: number[] = [];
    const step = Math.floor(array.length / 12);
    for (let i = 0; i < 12; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) {
        sum += array[i * step + j];
      }
      bars.push(Math.round(sum / step));
    }
    return bars;
  }

  public getDuration() {
    return this.currentDuration;
  }
}

export const audioEngine = new IPodAudioEngine();
