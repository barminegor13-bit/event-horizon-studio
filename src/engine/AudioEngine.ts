/**
 * Procedural Web Audio API cosmic soundscape synthesizer.
 * Generates a deep gravitational sub-drone, resonant harmonic pad,
 * and turbulent accretion plasma shimmer that dynamically responds
 * to observer proximity (gravitational redshift) and spacetime wave pulses.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private padOscA: OscillatorNode | null = null;
  private padOscB: OscillatorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public async toggle(): Promise<boolean> {
    if (!this.ctx) {
      this.initGraph();
    }
    if (!this.ctx || !this.masterGain) return false;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.28 : 0.0001, now, 0.35);
    return this.enabled;
  }

  private initGraph(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    this.masterGain = master;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.82;
    this.analyser = analyser;
    this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.4;
    this.filter = filter;

    // 1. Sub-bass singularity drone (D1 ~ 36.7 Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 36.71;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    subOsc.connect(subGain).connect(filter);
    subOsc.start();
    this.subOsc = subOsc;

    // 2. Detuned Interstellar-inspired fifth pad (D2 & A2)
    const padOscA = ctx.createOscillator();
    padOscA.type = 'sawtooth';
    padOscA.frequency.value = 73.42;
    const padOscB = ctx.createOscillator();
    padOscB.type = 'triangle';
    padOscB.frequency.value = 110.0;

    const padGain = ctx.createGain();
    padGain.gain.value = 0.14;
    padOscA.connect(padGain);
    padOscB.connect(padGain);
    padGain.connect(filter);
    padOscA.start();
    padOscB.start();
    this.padOscA = padOscA;
    this.padOscB = padOscB;

    // 3. Slow LFO breathing modulation on filter cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();

    // 4. Filtered cosmic plasma noise
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 2.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 260;
    noiseFilter.Q.value = 1.6;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.18;
    noise.connect(noiseFilter).connect(noiseGain).connect(filter);
    noise.start();

    filter.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);
  }

  /**
   * Modulates synth pitch & cutoff based on observer distance (gravitational redshift)
   * and black hole spin.
   */
  public update(observerDistRs: number, spin: number, turbulence: number): void {
    if (!this.ctx || !this.enabled || !this.filter || !this.subOsc || !this.padOscA || !this.padOscB) {
      return;
    }
    const now = this.ctx.currentTime;
    const proximity = Math.max(0, Math.min(1, 1 - (observerDistRs - 2.5) / 15));

    // Closer to event horizon -> deeper gravitational redshift & richer harmonic tension
    const redshift = 1 - proximity * 0.18;
    this.subOsc.frequency.setTargetAtTime(36.71 * redshift, now, 0.2);
    this.padOscA.frequency.setTargetAtTime(73.42 * redshift, now, 0.2);
    this.padOscB.frequency.setTargetAtTime((110.0 + spin * 6.5) * redshift, now, 0.2);

    const cutoff = 220 + proximity * 420 + turbulence * 110;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.2);
  }

  /**
   * Plays a deep relativistic chirp + sub-bass boom when a gravitational wave pulse fires.
   */
  public triggerWavePulse(): void {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.45);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.7);
  }

  public getEnergyLevel(): number {
    if (!this.analyser || !this.freqData || !this.enabled) return 0;
    this.analyser.getByteFrequencyData(this.freqData);
    let sum = 0;
    for (let i = 0; i < this.freqData.length; i++) sum += this.freqData[i];
    return sum / (this.freqData.length * 255);
  }
}
