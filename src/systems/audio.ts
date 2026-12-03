import { SurfaceMaterial } from '../types/game';

/**
 * 100% Procedural Web Audio API engine for RAW CITY.
 * Generates ambient wind, river/fountain water murmur, distant courtyard birds,
 * footsteps matched to ground surface material, and jump/land impacts.
 */
export const BOSS_ROAR_AUDIO_PATH = '/assets/aistudio/eren-titan-roar_a6a37c1e.mp3';
export const BOSS_TRANSFORM_AUDIO_PATH = '/assets/aistudio/attack-titan-transformation_15ecf048.mp3';
export const FOUNDING_BATTLE_MUSIC_PATH = '/assets/aistudio/alexaa221-cinematic-battle-music-271343__1__7f41a480.mp3';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bossRoarBuffer: AudioBuffer | null = null;
  private bossRoarFetchPromise: Promise<void> | null = null;
  private bossRoarActiveSource: AudioBufferSourceNode | null = null;
  private bossRoarElement: HTMLAudioElement | null = null;
  private bossRoarPlaying = false;
  private bossRoarSequenceId: string | null = null;

  // Isolated Phase 2 Transformation Audio Channel (50% HP Event)
  private bossTransformBuffer: AudioBuffer | null = null;
  private bossTransformRawBytes: ArrayBuffer | null = null;
  private bossTransformFetchPromise: Promise<void> | null = null;
  private bossTransformActiveSource: AudioBufferSourceNode | null = null;
  private bossTransformElement: HTMLAudioElement | null = null;
  private bossTransformPlaying = false;
  private bossTransformSequenceId: string | null = null;
  private bossTransformAttemptId = 0;

  // Boss Battle Music Channel
  private foundingMusicBuffer: AudioBuffer | null = null;
  private foundingMusicRawBytes: ArrayBuffer | null = null;
  private foundingMusicFetchPromise: Promise<void> | null = null;
  private foundingMusicMissing = false;
  private foundingMusicSource: AudioBufferSourceNode | null = null;
  private foundingMusicGain: GainNode | null = null;
  private foundingMusicFilter: BiquadFilterNode | null = null;
  private foundingMusicElement: HTMLAudioElement | null = null;
  private foundingMusicPlaying = false;
  private foundingMusicPaused = false;
  private foundingMusicEnraged = false;
  private foundingMusicWantStart = false;
  private foundingMusicPauseOffset = 0;
  private foundingMusicStartTime = 0;
  private procMusicTimer: number | null = null;
  private procMusicStep = 0;
  private procMusicBus: GainNode | null = null;
  private bossMusicDuckCount = 0;
  private bossArenaMusicActive = false;
  private foundingSummonMusicActive = false;
  private summonScreamSeqId: string | null = null;
  private summonScreamAttemptId = 0;

  private started = false;
  private disposed = false;

  private masterVolume = 0.75;
  private ambientVolume = 0.65;
  private birdTimer = 0;

  public init(): void {
    if (this.started || this.disposed) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.ambientVolume;
      this.ambientGain.connect(this.masterGain);

      // Create 3-second seamless pink/brown noise buffer
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }

      // Wind layer
      const windSource = this.ctx.createBufferSource();
      windSource.buffer = this.noiseBuffer;
      windSource.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.7;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.28;

      windSource.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.ambientGain);
      windSource.start();

      // Water / Fountain & River layer
      const waterSource = this.ctx.createBufferSource();
      waterSource.buffer = this.noiseBuffer;
      waterSource.loop = true;

      const waterFilter = this.ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 950;
      waterFilter.Q.value = 0.8;

      this.waterGain = this.ctx.createGain();
      this.waterGain.gain.value = 0.05;

      waterSource.connect(waterFilter);
      waterFilter.connect(this.waterGain);
      this.waterGain.connect(this.ambientGain);
      waterSource.start();

      this.started = true;
      this.preloadBossRoar();
      this.preloadBossTransformationAudio();
      this.preloadFoundingBattleMusic();
    } catch {
      // Audio unavailable
    }
  }

  public preloadBossRoar(): void {
    if (this.disposed) return;
    if (!this.bossRoarElement && typeof Audio !== 'undefined') {
      try {
        const el = new Audio(BOSS_ROAR_AUDIO_PATH);
        el.preload = 'auto';
        el.loop = false;
        this.bossRoarElement = el;
      } catch {
        // Ignore
      }
    }
    if (this.ctx && !this.bossRoarBuffer && !this.bossRoarFetchPromise) {
      this.bossRoarFetchPromise = fetch(BOSS_ROAR_AUDIO_PATH)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('Roar fetch failed'))))
        .then((buf) => (this.ctx ? this.ctx.decodeAudioData(buf) : Promise.reject(new Error('No ctx'))))
        .then((decoded) => {
          if (!this.disposed) {
            this.bossRoarBuffer = decoded;
          }
        })
        .catch(() => {
          this.bossRoarFetchPromise = null;
        });
    }
  }

  public preloadBossTransformationAudio(): void {
    if (this.disposed) return;
    if (!this.bossTransformElement && typeof Audio !== 'undefined') {
      try {
        const el = new Audio(BOSS_TRANSFORM_AUDIO_PATH);
        el.preload = 'auto';
        el.loop = false;
        this.bossTransformElement = el;
      } catch {
        // Ignore audio element init failure
      }
    }
    if (!this.bossTransformBuffer && !this.bossTransformFetchPromise) {
      this.bossTransformFetchPromise = (async () => {
        try {
          if (!this.bossTransformRawBytes) {
            const res = await fetch(BOSS_TRANSFORM_AUDIO_PATH);
            if (!res.ok) throw new Error('Transform audio fetch failed');
            this.bossTransformRawBytes = await res.arrayBuffer();
          }
          if (this.ctx && this.bossTransformRawBytes && !this.disposed) {
            const decoded = await this.ctx.decodeAudioData(this.bossTransformRawBytes.slice(0));
            if (!this.disposed) {
              this.bossTransformBuffer = decoded;
            }
          }
        } catch {
          // Allow retry on next preload/resume if network/decode failed
        } finally {
          this.bossTransformFetchPromise = null;
        }
      })();
    }
  }

  public preloadFoundingBattleMusic(): void {
    if (this.disposed || this.foundingMusicMissing) return;
    if (!this.foundingMusicElement && typeof Audio !== 'undefined') {
      try {
        const el = new Audio(FOUNDING_BATTLE_MUSIC_PATH);
        el.preload = 'auto';
        el.loop = true;
        this.foundingMusicElement = el;
      } catch {
        // Ignore
      }
    }
    if (!this.foundingMusicBuffer && !this.foundingMusicFetchPromise) {
      this.foundingMusicFetchPromise = (async () => {
        try {
          if (!this.foundingMusicRawBytes) {
            const res = await fetch(FOUNDING_BATTLE_MUSIC_PATH);
            if (!res.ok) {
              this.foundingMusicMissing = true;
              this.foundingMusicElement = null;
              if (this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicSource) {
                this.foundingMusicPlaying = false;
                this.startProceduralBossMusic();
              }
              return;
            }
            const contentType = res.headers.get('content-type') || '';
            if (contentType.includes('text/html')) {
              this.foundingMusicMissing = true;
              this.foundingMusicElement = null;
              if (this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicSource) {
                this.foundingMusicPlaying = false;
                this.startProceduralBossMusic();
              }
              return;
            }
            this.foundingMusicRawBytes = await res.arrayBuffer();
          }
          if (this.ctx && this.foundingMusicRawBytes && !this.disposed) {
            try {
              const decoded = await this.ctx.decodeAudioData(this.foundingMusicRawBytes.slice(0));
              if (!this.disposed) {
                this.foundingMusicBuffer = decoded;
                if (this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicSource) {
                  if (
                    this.foundingMusicElement &&
                    !this.foundingMusicElement.paused &&
                    !this.foundingMusicElement.ended
                  ) {
                    if (this.foundingMusicElement.currentTime > 0) {
                      this.foundingMusicPauseOffset = this.foundingMusicElement.currentTime;
                    }
                    try {
                      this.foundingMusicElement.pause();
                    } catch {
                      // Ignore
                    }
                  }
                  this.stopProceduralBossMusic();
                  this.foundingMusicPlaying = false;
                  this.startFoundingBattleMusic(true);
                }
              }
            } catch {
              // Keep HTMLAudioElement playback available even if Web Audio decodeAudioData fails
            }
          }
        } catch {
          this.foundingMusicMissing = true;
          this.foundingMusicElement = null;
          if (this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicSource) {
            this.foundingMusicPlaying = false;
            this.startProceduralBossMusic();
          }
        } finally {
          this.foundingMusicFetchPromise = null;
        }
      })();
    }
  }

  public isFoundingBattleMusicMissing(): boolean {
    return this.foundingMusicMissing;
  }

  public resume(): void {
    if (!this.started) {
      this.init();
    }
    this.preloadBossRoar();
    this.preloadBossTransformationAudio();
    this.preloadFoundingBattleMusic();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (!this.disposed && this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicPlaying) {
            this.startFoundingBattleMusic(true);
          }
        })
        .catch(() => {});
    }
    if (this.foundingMusicWantStart && !this.foundingMusicPaused && !this.foundingMusicPlaying) {
      this.startFoundingBattleMusic(true);
    }
  }

  public setVolumes(master: number, ambient: number): void {
    this.masterVolume = master;
    this.ambientVolume = ambient;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(master, this.ctx.currentTime, 0.05);
    }
    this.syncAmbientGain();
    this.syncFoundingBattleMusicMix();
  }

  private syncAmbientGain(): void {
    if (!this.ambientGain || !this.ctx) return;
    const ducked = this.foundingMusicWantStart && this.foundingMusicPlaying && !this.foundingMusicPaused;
    const target = ducked ? this.ambientVolume * 0.14 : this.ambientVolume;
    this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public updateAmbience(delta: number, waterProximity: number, isOutdoor: boolean): void {
    if (!this.ctx || !this.started || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    // Water volume rises near the Hama River & Sahat Al-Yasmin fountain
    if (this.waterGain) {
      const targetWater = 0.04 + Math.min(1, waterProximity) * 0.42;
      this.waterGain.gain.setTargetAtTime(targetWater, now, 0.25);
    }

    if (this.windGain) {
      const targetWind = isOutdoor ? 0.28 : 0.14;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.4);
    }

    // Occasional distant songbird chirp in gardens/courtyards
    this.birdTimer -= delta;
    if (this.birdTimer <= 0) {
      this.birdTimer = 3.5 + Math.random() * 6.5;
      if (this.ambientVolume > 0.05 && this.masterVolume > 0.05) {
        this.playBirdChirp();
      }
    }
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const baseFreq = 2400 + Math.random() * 900;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t + 0.085);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.018, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playFootstep(surface: SurfaceMaterial, running: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.9 + Math.random() * 0.22;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    let volume = running ? 0.24 : 0.14;
    if (surface === 'stone' || surface === 'asphalt') {
      filter.type = 'bandpass';
      filter.frequency.value = surface === 'stone' ? 1150 + Math.random() * 250 : 880 + Math.random() * 180;
      filter.Q.value = 1.4;
    } else if (surface === 'wood') {
      filter.type = 'lowpass';
      filter.frequency.value = 480 + Math.random() * 120;
      volume *= 1.15;
    } else {
      // grass/earth
      filter.type = 'bandpass';
      filter.frequency.value = 540 + Math.random() * 150;
      filter.Q.value = 0.6;
      volume *= 0.85;
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const offset = Math.random() * 1.8;
    src.start(now, offset, 0.13);
  }

  public playJump(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLand(surface: SurfaceMaterial): void {
    this.playFootstep(surface, true);
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.15);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playChestOpen(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Iron latch clink
    const clink = this.ctx.createOscillator();
    const clinkGain = this.ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(1450, now);
    clink.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    clinkGain.gain.setValueAtTime(0.14, now);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clink.connect(clinkGain);
    clinkGain.connect(this.masterGain);
    clink.start(now);
    clink.stop(now + 0.1);

    // Wooden hinge creak
    const creak = this.ctx.createOscillator();
    const creakGain = this.ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(160, now + 0.06);
    creak.frequency.linearRampToValueAtTime(225, now + 0.25);
    creak.frequency.linearRampToValueAtTime(140, now + 0.45);
    const creakFilter = this.ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.value = 420;
    creakFilter.Q.value = 3.5;
    creakGain.gain.setValueAtTime(0.001, now + 0.06);
    creakGain.gain.linearRampToValueAtTime(0.08, now + 0.14);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    creak.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(this.masterGain);
    creak.start(now + 0.06);
    creak.stop(now + 0.5);
  }

  public playItemClaim(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playSwordSwing(comboStep = 1): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = comboStep === 2 ? 1.38 : 1.2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = comboStep === 2 ? 620 : 500;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(1750, now + 0.09);
    filter.frequency.exponentialRampToValueAtTime(400, now + 0.22);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.25);
  }

  public playSwordHit(strength: 'normal' | 'combo' | 'special' = 'normal'): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const boost = strength === 'special' ? 1.4 : strength === 'combo' ? 1.2 : 1.0;

    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(strength === 'special' ? 235 : 190, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    thudGain.gain.setValueAtTime(0.22 * boost, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.19);

    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(strength === 'special' ? 1480 : 1180, now);
    ring.frequency.exponentialRampToValueAtTime(840, now + 0.2);
    ringGain.gain.setValueAtTime(0.07 * boost, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    ring.connect(ringGain);
    ringGain.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 0.23);
  }

  public playComboFinisher(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.45;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(360, now + 0.3);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, 0.34);
  }

  public playSpecialAbility(
    kind:
      | 'jump-combo'
      | 'lunge'
      | 'crescent-wave'
      | 'whirlwind'
      | 'guardian-execution'
      | 'brooks-fire-combo'
      | 'seismic-lava-smash'
      | 'crimson-blood-slash'
      | 'abyssal-void-cleave',
  ): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    if (kind === 'guardian-execution') {
      this.playGuardianExecutionPrep();
      return;
    }
    if (
      kind === 'brooks-fire-combo' ||
      kind === 'seismic-lava-smash' ||
      kind === 'crimson-blood-slash' ||
      kind === 'abyssal-void-cleave'
    ) {
      const nowFire = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'abyssal-void-cleave' ? 'triangle' : 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(kind === 'seismic-lava-smash' ? 240 : 320, nowFire);
      f.frequency.exponentialRampToValueAtTime(1150, nowFire + 0.28);
      osc.frequency.setValueAtTime(kind === 'abyssal-void-cleave' ? 110 : 155, nowFire);
      osc.frequency.exponentialRampToValueAtTime(240, nowFire + 0.28);
      g.gain.setValueAtTime(0.001, nowFire);
      g.gain.linearRampToValueAtTime(0.15, nowFire + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, nowFire + 0.34);
      osc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      osc.start(nowFire);
      osc.stop(nowFire + 0.36);
      return;
    }
    const now = this.ctx.currentTime;

    if (kind === 'jump-combo') {
      this.playComboFinisher();
      [330, 495, 660].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t = now + idx * 0.09;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.16);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } else if (kind === 'lunge') {
      this.playSwordSwing(2);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.14);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (kind === 'crescent-wave') {
      this.playComboFinisher();
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.25);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.44);
    } else {
      // Whirlwind
      this.playComboFinisher();
      [220, 330, 440].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t = now + idx * 0.08;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 950;
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.6, t + 0.2);
        g.gain.setValueAtTime(0.08, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(f);
        f.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
  }

  public playWarHorn(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    for (const freq of [110, 164.8]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.92, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.25);
      osc.frequency.linearRampToValueAtTime(freq * 0.95, now + 1.35);
      filter.type = 'lowpass';
      filter.frequency.value = 480;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.5);
    }
  }

  public playDistantWarArmyAmbience(): void {
    if (!this.ctx || !this.ambientGain || this.ctx.state !== 'running') return;
    if (this.ambientVolume <= 0.03) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.75);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 210;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(f);
    f.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.85);
  }

  public playCommanderWarCry(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [220, 330, 440].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.3);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playWarRebuild(): void {
    this.playItemClaim();
  }

  public playDodge(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.05;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.4, 0.26);
  }

  public playHeal(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playEatFood(): void {
    this.playHeal();
  }

  public playDoorOpen(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.16);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playUpgradeSuccess(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    // Anvil strike + upward chime
    [1320, 1760].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playPenaltyWarning(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [293.66, 220].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 650;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playNpcGreet(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(554, now + 0.12);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSoftBump(strength = 0.6): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.14, Math.max(0.04, 0.06 + strength * 0.06));
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHurt(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playCoin(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /**
   * Plays the exact uploaded Boss Roar MP3 (/assets/aistudio/eren-titan-roar_a6a37c1e.mp3)
   * strictly ONCE per entrance sequenceId, with zero overlapping or repeating.
   */
  public playBossRoarOnce(sequenceId: string): boolean {
    if (this.disposed || this.bossRoarPlaying || this.bossRoarSequenceId === sequenceId) {
      return false;
    }
    this.resume();
    this.bossRoarSequenceId = sequenceId;
    this.bossRoarPlaying = true;
    this.pushBossMusicDuck();

    if (this.ctx && this.masterGain && this.bossRoarBuffer) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.bossRoarBuffer;
        const roarGain = this.ctx.createGain();
        roarGain.gain.value = 0.96;
        src.connect(roarGain);
        roarGain.connect(this.masterGain);
        src.onended = () => {
          if (this.bossRoarPlaying) {
            this.bossRoarPlaying = false;
            this.popBossMusicDuck();
          }
          this.bossRoarActiveSource = null;
        };
        this.bossRoarActiveSource = src;
        src.start(0);
        return true;
      } catch {
        this.bossRoarActiveSource = null;
      }
    }

    if (this.bossRoarElement) {
      try {
        this.bossRoarElement.pause();
        this.bossRoarElement.currentTime = 0;
        this.bossRoarElement.volume = Math.min(1, Math.max(0, this.masterVolume));
        this.bossRoarElement.onended = () => {
          if (this.bossRoarPlaying) {
            this.bossRoarPlaying = false;
            this.popBossMusicDuck();
          }
        };
        this.bossRoarElement.play().catch(() => {
          if (this.bossRoarPlaying) {
            this.bossRoarPlaying = false;
            this.popBossMusicDuck();
          }
        });
        return true;
      } catch {
        // Ignore
      }
    }

    this.bossRoarPlaying = false;
    this.popBossMusicDuck();
    return false;
  }

  public stopBossRoar(): void {
    if (this.bossRoarActiveSource) {
      try {
        this.bossRoarActiveSource.stop();
      } catch {
        // Ignore
      }
      this.bossRoarActiveSource = null;
    }
    if (this.bossRoarElement) {
      try {
        this.bossRoarElement.pause();
        this.bossRoarElement.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    if (this.bossRoarPlaying) {
      this.bossRoarPlaying = false;
      this.popBossMusicDuck();
    }
  }

  public resetBossRoarSequence(): void {
    this.stopBossRoar();
    this.bossRoarSequenceId = null;
  }

  public isBossRoarPlaying(): boolean {
    return this.bossRoarPlaying;
  }

  public playGuardianComboActivate(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [440, 659.25, 987.77, 1318.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.14);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playGuardianDash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.6;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
    filter.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.1, 0.28);
  }

  public playGuardianSlash(step: number): void {
    this.playSwordSwing(step >= 3 ? 2 : 1);
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 520 + step * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.11);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playGuardianFinisherBurst(): void {
    this.playComboFinisher();
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.36);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.42);

    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(980, now);
    chime.frequency.exponentialRampToValueAtTime(1640, now + 0.2);
    chimeGain.gain.setValueAtTime(0.14, now);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    chime.connect(chimeGain);
    chimeGain.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.36);
  }

  public playBossSlam(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.35);
    g.gain.setValueAtTime(0.34, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBossParry(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1850, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playGuardianExecutionPrep(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playBrooksFireIgnite(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 1.25;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1950, now + 0.18);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.42);
      filter.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 1.1, 0.46);
    }

    [310, 465, 690].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.4, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playBrooksFireImpact(): void {
    this.playComboFinisher();
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.48);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.88;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2100, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.48);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.36, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 1.1, 0.52);
    }
  }

  public playGuardianExecutionDash(): void {
    this.playGuardianDash();
  }

  public playGuardianExecutionThrust(): void {
    this.playSwordHit('special');
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Piercing high-energy blade lance
    const lance = this.ctx.createOscillator();
    const lGain = this.ctx.createGain();
    lance.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    filter.Q.value = 1.4;
    lance.frequency.setValueAtTime(860, now);
    lance.frequency.exponentialRampToValueAtTime(190, now + 0.28);
    lGain.gain.setValueAtTime(0.18, now);
    lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    lance.connect(filter);
    filter.connect(lGain);
    lGain.connect(this.masterGain);
    lance.start(now);
    lance.stop(now + 0.34);

    // Deep kinetic punch
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    subG.gain.setValueAtTime(0.32, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.38);
  }

  public playGuardianThunderCharge(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Rising electric hum
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(420, now);
    f.frequency.exponentialRampToValueAtTime(2200, now + 0.4);
    f.Q.value = 2.0;
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.4);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.46);

    // Rapid electric crackle ticks
    [0.06, 0.16, 0.27, 0.36].forEach((delay, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + delay;
      const tick = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      tick.type = 'square';
      tick.frequency.setValueAtTime(1550 + idx * 240, t);
      tg.gain.setValueAtTime(0.05, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      tick.connect(tg);
      tg.connect(this.masterGain);
      tick.start(t);
      tick.stop(t + 0.05);
    });
  }

  public playGuardianThunderStrike(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Sharp electric snap
    const snap = this.ctx.createOscillator();
    const snapG = this.ctx.createGain();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(2400, now);
    snap.frequency.exponentialRampToValueAtTime(160, now + 0.18);
    snapG.gain.setValueAtTime(0.24, now);
    snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    snap.connect(snapG);
    snapG.connect(this.masterGain);
    snap.start(now);
    snap.stop(now + 0.24);

    // Rolling thunderclap noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.72;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1850, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.85);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.45, now + 0.025);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(now, 0.1, 0.95);

    // Deep sub-bass impact
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    subG.gain.setValueAtTime(0.36, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.5);
  }

  public playBossDefeatOverload(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(160, now + 0.55);
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.55);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  public playBossDefeatCollapse(): void {
    this.playBossSlam();
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const chime = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(740, now);
    chime.frequency.exponentialRampToValueAtTime(370, now + 0.65);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    chime.connect(g);
    g.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.7);
  }

  public playShadowRemnantAppear(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(62, now + 0.45);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.52);
  }

  public playShadowExtractSuccess(isBoss = false): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Deep commanding shadow rise sub + dark harmonic chord
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(75, now);
    sub.frequency.exponentialRampToValueAtTime(148, now + 0.35);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(isBoss ? 0.3 : 0.22, now + 0.06);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.75);

    const chord = isBoss ? [220, 329.63, 440, 659.25] : [220, 293.66, 440];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playShadowExtractFail(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    [240, 165].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 520;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.7, t + 0.22);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playShadowAttack(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playTitanFootstep(isFounding: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isFounding ? 68 : 96, now);
    sub.frequency.exponentialRampToValueAtTime(isFounding ? 24 : 34, now + (isFounding ? 0.34 : 0.2));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isFounding ? 0.28 : 0.18, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isFounding ? 0.38 : 0.22));
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.4);

    if (isFounding && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.52;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(340, now);
      f.frequency.exponentialRampToValueAtTime(80, now + 0.28);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 0.5, 0.32);
    }
  }

  public playAttackingTitanAttack(kind: 'light' | 'heavy' | 'charge' | 'combo'): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Muscular air-tear whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = kind === 'heavy' ? 0.85 : 1.25;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(kind === 'heavy' ? 320 : 540, now);
      f.frequency.exponentialRampToValueAtTime(140, now + (kind === 'heavy' ? 0.32 : 0.18));
      f.Q.value = 1.1;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(kind === 'heavy' ? 0.28 : 0.18, now + 0.025);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'heavy' ? 0.34 : 0.2));
      src.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 0.8, 0.35);
    }

    // Feral low punch impact
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = kind === 'heavy' || kind === 'charge' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'heavy' ? 128 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(kind === 'heavy' ? 30 : 48, now + (kind === 'heavy' ? 0.36 : 0.18));
    g.gain.setValueAtTime(kind === 'heavy' ? 0.36 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'heavy' ? 0.38 : 0.2));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playTitanTransformBuildup(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Rising subharmonic rumble + golden lightning crackles
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);
    lp.frequency.exponentialRampToValueAtTime(1250, now + 1.2);
    sub.frequency.setValueAtTime(52, now);
    sub.frequency.exponentialRampToValueAtTime(140, now + 1.2);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.24, now + 0.35);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.28);
    sub.connect(lp);
    lp.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.3);

    [0.12, 0.38, 0.68, 0.96].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const spark = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      spark.type = 'square';
      spark.frequency.setValueAtTime(1200 + i * 320, t);
      spark.frequency.exponentialRampToValueAtTime(280, t + 0.14);
      sg.gain.setValueAtTime(0.08, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      spark.connect(sg);
      sg.connect(this.masterGain);
      spark.start(t);
      spark.stop(t + 0.17);
    });
  }

  public playTitanTransformBurst(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Keep swap impact crisp and balanced so the developer's 50% transformation MP3 remains clearly audible
    const accentScale = this.bossTransformPlaying ? 0.55 : 1.0;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.65;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1900, now);
      f.frequency.exponentialRampToValueAtTime(120, now + 0.75);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.28 * accentScale, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.05, 0.85);
    }

    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(102, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.68);
    subG.gain.setValueAtTime(0.32 * accentScale, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.75);

    if (!this.bossTransformPlaying) {
      this.playFoundingTitanRoar();
    }
  }

  public playFoundingTitanRoar(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const bass = this.ctx.createOscillator();
    const bassF = this.ctx.createBiquadFilter();
    const bassG = this.ctx.createGain();
    bass.type = 'sawtooth';
    bassF.type = 'lowpass';
    bassF.frequency.setValueAtTime(340, now);
    bassF.frequency.linearRampToValueAtTime(520, now + 0.45);
    bassF.frequency.exponentialRampToValueAtTime(160, now + 1.65);
    bass.frequency.setValueAtTime(64, now);
    bass.frequency.linearRampToValueAtTime(82, now + 0.32);
    bass.frequency.exponentialRampToValueAtTime(42, now + 1.65);
    bassG.gain.setValueAtTime(0.001, now);
    bassG.gain.linearRampToValueAtTime(0.32, now + 0.14);
    bassG.gain.exponentialRampToValueAtTime(0.001, now + 1.72);
    bass.connect(bassF);
    bassF.connect(bassG);
    bassG.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 1.75);

    const shriek = this.ctx.createOscillator();
    const shriekF = this.ctx.createBiquadFilter();
    const shriekG = this.ctx.createGain();
    shriek.type = 'sawtooth';
    shriekF.type = 'bandpass';
    shriekF.frequency.setValueAtTime(680, now);
    shriekF.frequency.exponentialRampToValueAtTime(360, now + 1.45);
    shriekF.Q.value = 3.2;
    shriek.frequency.setValueAtTime(195, now);
    shriek.frequency.linearRampToValueAtTime(248, now + 0.28);
    shriek.frequency.exponentialRampToValueAtTime(132, now + 1.45);
    shriekG.gain.setValueAtTime(0.001, now);
    shriekG.gain.linearRampToValueAtTime(0.14, now + 0.16);
    shriekG.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    shriek.connect(shriekF);
    shriekF.connect(shriekG);
    shriekG.connect(this.masterGain);
    shriek.start(now);
    shriek.stop(now + 1.55);
  }

  public playFoundingTitanAttack(
    kind:
      | 'sweep'
      | 'rib-quake'
      | 'spine-barrage'
      | 'colossal-slam'
      | 'lightning-strike'
      | 'ground-shockwave'
      | 'titan-rush'
      | 'electric-burst',
  ): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    if (kind === 'lightning-strike' || kind === 'electric-burst') {
      const zap = this.ctx.createOscillator();
      const zg = this.ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(kind === 'lightning-strike' ? 2100 : 1450, now);
      zap.frequency.exponentialRampToValueAtTime(140, now + 0.24);
      zg.gain.setValueAtTime(0.24, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      zap.connect(zg);
      zg.connect(this.masterGain);
      zap.start(now);
      zap.stop(now + 0.3);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(105, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.48);
      sg.gain.setValueAtTime(0.36, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      sub.connect(sg);
      sg.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.55);
      return;
    }

    if (kind === 'titan-rush') {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.playbackRate.value = 1.2;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(320, now);
        f.frequency.exponentialRampToValueAtTime(980, now + 0.26);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.32, now + 0.04);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        src.connect(f);
        f.connect(ng);
        ng.connect(this.masterGain);
        src.start(now, 0.2, 0.4);
      }
      const chargeSub = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chargeSub.type = 'triangle';
      chargeSub.frequency.setValueAtTime(92, now);
      chargeSub.frequency.exponentialRampToValueAtTime(36, now + 0.36);
      cg.gain.setValueAtTime(0.32, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      chargeSub.connect(cg);
      cg.connect(this.masterGain);
      chargeSub.start(now);
      chargeSub.stop(now + 0.42);
      return;
    }

    const crack = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(kind === 'spine-barrage' ? 620 : 290, now);
    crack.frequency.exponentialRampToValueAtTime(52, now + (kind === 'colossal-slam' || kind === 'ground-shockwave' ? 0.55 : 0.34));
    cg.gain.setValueAtTime(0.28, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'colossal-slam' || kind === 'ground-shockwave' ? 0.58 : 0.36));
    crack.connect(cg);
    cg.connect(this.masterGain);
    crack.start(now);
    crack.stop(now + 0.6);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(84, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + (kind === 'colossal-slam' || kind === 'ground-shockwave' ? 0.68 : 0.45));
    sg.gain.setValueAtTime(kind === 'colossal-slam' || kind === 'ground-shockwave' ? 0.42 : 0.3, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'colossal-slam' || kind === 'ground-shockwave' ? 0.72 : 0.48));
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.75);
  }

  /**
   * Isolated 50% Health Blue-White Electrical Surge audio event.
   * Separate from transformation MP3 and boss roar MP3.
   */
  public playFiftyPercentElectricEvent(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    [0, 0.09, 0.19, 0.31].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const arc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      arc.type = 'sawtooth';
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2600 - idx * 240, t);
      f.frequency.exponentialRampToValueAtTime(620, t + 0.14);
      f.Q.value = 2.6;
      arc.frequency.setValueAtTime(1750 + idx * 190, t);
      arc.frequency.exponentialRampToValueAtTime(240, t + 0.14);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12 - idx * 0.018, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      arc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      arc.start(t);
      arc.stop(t + 0.18);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 1.45;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(1100, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.05, 0.45);
    }

    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(132, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    subG.gain.setValueAtTime(0.22, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.5);
  }

  /**
   * Plays the developer-supplied 50% Boss Health transformation MP3 (/assets/aistudio/attack-titan-transformation_15ecf048.mp3)
   * strictly ONCE per encounter sequenceId, never after defeat, and without overwriting other SFX.
   */
  public playBossTransformationOnce(sequenceId: string): boolean {
    if (this.disposed || this.bossTransformPlaying || this.bossTransformSequenceId === sequenceId) {
      return false;
    }
    this.resume();
    const attemptId = ++this.bossTransformAttemptId;

    const finishTransformPlayback = () => {
      if (this.bossTransformPlaying) {
        this.bossTransformPlaying = false;
        this.popBossMusicDuck();
      }
      this.bossTransformActiveSource = null;
    };

    const startDecodedBuffer = (): boolean => {
      if (this.disposed || !this.ctx || !this.masterGain || !this.bossTransformBuffer) {
        return false;
      }
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.bossTransformBuffer;
        const g = this.ctx.createGain();
        g.gain.value = 1.0;
        src.connect(g);
        g.connect(this.masterGain);
        src.onended = finishTransformPlayback;
        this.bossTransformActiveSource = src;
        this.bossTransformSequenceId = sequenceId;
        this.bossTransformPlaying = true;
        this.pushBossMusicDuck();
        src.start(0);
        return true;
      } catch {
        this.bossTransformActiveSource = null;
        return false;
      }
    };

    if (startDecodedBuffer()) {
      return true;
    }

    // If decoded buffer isn't ready yet, wait briefly or use HTMLAudioElement cleanly without locking out on failure
    if (this.bossTransformElement) {
      try {
        this.bossTransformElement.pause();
        this.bossTransformElement.currentTime = 0;
        this.bossTransformElement.volume = Math.min(1, Math.max(0, this.masterVolume));
        this.bossTransformElement.onended = finishTransformPlayback;
        this.bossTransformSequenceId = sequenceId;
        this.bossTransformPlaying = true;
        this.pushBossMusicDuck();
        this.bossTransformElement.play().catch(() => {
          if (this.bossTransformAttemptId === attemptId && this.bossTransformSequenceId === sequenceId) {
            this.bossTransformPlaying = false;
            this.popBossMusicDuck();
            if (this.bossTransformFetchPromise) {
              this.bossTransformFetchPromise.then(() => {
                if (
                  !this.disposed &&
                  this.bossTransformAttemptId === attemptId &&
                  !this.bossTransformPlaying
                ) {
                  startDecodedBuffer();
                }
              });
            }
          }
        });
        return true;
      } catch {
        this.bossTransformPlaying = false;
        this.popBossMusicDuck();
      }
    }

    if (this.bossTransformFetchPromise) {
      this.bossTransformSequenceId = sequenceId;
      this.bossTransformFetchPromise.then(() => {
        if (!this.disposed && this.bossTransformAttemptId === attemptId && !this.bossTransformPlaying) {
          startDecodedBuffer();
        }
      });
      return true;
    }

    return false;
  }

  public hasBossTransformationPlayedFor(sequenceId: string): boolean {
    return this.bossTransformSequenceId === sequenceId;
  }

  public isBossTransformationPlaying(): boolean {
    return this.bossTransformPlaying;
  }

  public stopBossTransformationAudio(): void {
    this.bossTransformAttemptId++;
    if (this.bossTransformActiveSource) {
      try {
        this.bossTransformActiveSource.stop();
      } catch {
        // Ignore
      }
      this.bossTransformActiveSource = null;
    }
    if (this.bossTransformElement) {
      try {
        this.bossTransformElement.pause();
        this.bossTransformElement.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    if (this.bossTransformPlaying) {
      this.bossTransformPlaying = false;
      this.popBossMusicDuck();
    }
  }

  public resetBossTransformationSequence(): void {
    this.stopBossTransformationAudio();
    this.bossTransformSequenceId = null;
  }

  private pushBossMusicDuck(): void {
    this.bossMusicDuckCount++;
    this.syncFoundingBattleMusicMix();
  }

  private popBossMusicDuck(): void {
    this.bossMusicDuckCount = Math.max(0, this.bossMusicDuckCount - 1);
    this.syncFoundingBattleMusicMix();
  }

  private getFoundingBattleMusicGainValue(): number {
    const base = Math.max(0.1, this.ambientVolume * 0.56 + 0.14);
    const enragedMult = this.foundingMusicEnraged ? 1.2 : 1.0;
    const duckMult = this.bossMusicDuckCount > 0 ? 0.34 : 1.0;
    return Math.min(0.82, Math.max(0, base * enragedMult * duckMult));
  }

  private syncFoundingBattleMusicMix(): void {
    const targetGain = this.getFoundingBattleMusicGainValue();
    if (this.foundingMusicGain && this.ctx) {
      this.foundingMusicGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.16);
    }
    if (this.procMusicBus && this.ctx) {
      this.procMusicBus.gain.setTargetAtTime(targetGain * 0.85, this.ctx.currentTime, 0.16);
    }
    if (this.foundingMusicFilter && this.ctx) {
      this.foundingMusicFilter.frequency.setTargetAtTime(
        this.foundingMusicEnraged ? 18000 : 8800,
        this.ctx.currentTime,
        0.25,
      );
    }
    if (this.foundingMusicElement) {
      try {
        this.foundingMusicElement.volume = Math.min(1, Math.max(0, targetGain * this.masterVolume));
      } catch {
        // Ignore
      }
    }
  }

  public isBossMusicPlaying(): boolean {
    return this.foundingMusicPlaying && !this.foundingMusicPaused;
  }

  public startBossBattleMusic(): void {
    this.bossArenaMusicActive = true;
    this.startFoundingBattleMusic();
  }

  public stopBossBattleMusic(): void {
    this.bossArenaMusicActive = false;
    if (!this.foundingSummonMusicActive) {
      this.stopFoundingBattleMusic();
    }
  }

  public startFoundingSummonMusic(): void {
    this.foundingSummonMusicActive = true;
    this.startFoundingBattleMusic();
  }

  public stopFoundingSummonMusic(): void {
    this.foundingSummonMusicActive = false;
    if (!this.bossArenaMusicActive) {
      this.stopFoundingBattleMusic();
    }
  }

  public isFoundingSummonMusicActive(): boolean {
    return this.foundingSummonMusicActive;
  }

  public startFoundingBattleMusic(fromResume = false): void {
    if (this.disposed) return;
    this.foundingMusicWantStart = true;
    this.foundingMusicPaused = false;
    if (this.foundingMusicPlaying) return;
    if (!fromResume) {
      this.resume();
      if (this.foundingMusicPlaying) return;
    }

    if (this.ctx && this.masterGain && this.foundingMusicBuffer) {
      try {
        this.stopProceduralBossMusic();
        if (this.foundingMusicElement) {
          try {
            if (this.foundingMusicPauseOffset === 0 && this.foundingMusicElement.currentTime > 0) {
              this.foundingMusicPauseOffset = this.foundingMusicElement.currentTime;
            }
            this.foundingMusicElement.pause();
          } catch {
            // Ignore
          }
        }
        const src = this.ctx.createBufferSource();
        src.buffer = this.foundingMusicBuffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = this.foundingMusicEnraged ? 18000 : 8800;

        const gain = this.ctx.createGain();
        const targetGain = this.getFoundingBattleMusicGainValue();
        gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(targetGain, this.ctx.currentTime + 0.65);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        const offset = this.foundingMusicPauseOffset % Math.max(0.1, this.foundingMusicBuffer.duration);
        src.start(0, offset);

        this.foundingMusicSource = src;
        this.foundingMusicFilter = filter;
        this.foundingMusicGain = gain;
        this.foundingMusicStartTime = this.ctx.currentTime - offset;
        this.foundingMusicPlaying = true;
        this.syncAmbientGain();
        return;
      } catch {
        this.foundingMusicSource = null;
      }
    }

    if (!this.foundingMusicMissing && !this.foundingMusicElement && typeof Audio !== 'undefined') {
      try {
        const el = new Audio(FOUNDING_BATTLE_MUSIC_PATH);
        el.preload = 'auto';
        el.loop = true;
        this.foundingMusicElement = el;
      } catch {
        // Ignore
      }
    }

    if (this.foundingMusicElement && !this.foundingMusicMissing) {
      try {
        this.stopProceduralBossMusic();
        const el = this.foundingMusicElement;
        el.loop = true;
        el.volume = Math.min(
          1,
          Math.max(0, this.getFoundingBattleMusicGainValue() * this.masterVolume),
        );
        if (this.foundingMusicPauseOffset > 0 && Math.abs(el.currentTime - this.foundingMusicPauseOffset) > 0.25) {
          try {
            el.currentTime = this.foundingMusicPauseOffset;
          } catch {
            // Ignore seek before metadata ready
          }
        }
        el.play().catch(() => {
          if (this.foundingMusicElement === el && !this.foundingMusicSource) {
            this.foundingMusicPlaying = false;
            this.syncAmbientGain();
            if (this.foundingMusicMissing && this.foundingMusicWantStart && !this.foundingMusicPaused) {
              this.startProceduralBossMusic();
              this.syncAmbientGain();
            }
          }
        });
        this.foundingMusicPlaying = true;
        this.syncAmbientGain();
        return;
      } catch {
        this.foundingMusicPlaying = false;
      }
    }

    if (!this.foundingMusicMissing && typeof Audio !== 'undefined') {
      return;
    }

    // Dedicated procedural Web Audio boss battle score fallback when external MP3 file is absent
    this.startProceduralBossMusic();
    this.syncAmbientGain();
  }

  private startProceduralBossMusic(): void {
    if (this.disposed || !this.ctx || !this.masterGain) return;
    if (this.procMusicTimer !== null) return;

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.001, this.ctx.currentTime);
    bus.gain.linearRampToValueAtTime(this.getFoundingBattleMusicGainValue() * 0.85, this.ctx.currentTime + 0.6);
    bus.connect(this.masterGain);
    this.procMusicBus = bus;
    this.foundingMusicPlaying = true;
    this.procMusicStep = 0;

    // Dark D-minor orchestral war-drum & low brass ostinato (120 BPM eighth-notes = 250ms)
    const bassMotif = [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 65.41, 73.42];
    const upperMotif = [293.66, 349.23, 329.63, 293.66, 440.0, 392.0, 349.23, 329.63];

    const scheduleStep = () => {
      if (
        this.disposed ||
        !this.ctx ||
        !this.procMusicBus ||
        !this.foundingMusicWantStart ||
        this.foundingMusicPaused ||
        this.ctx.state !== 'running'
      ) {
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.procMusicStep % 8;
      this.procMusicStep++;

      // War drum kick on strong beats
      if (step % 2 === 0 || (this.foundingMusicEnraged && step % 4 === 3)) {
        const drum = this.ctx.createOscillator();
        const dg = this.ctx.createGain();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(step === 0 ? 112 : 94, now);
        drum.frequency.exponentialRampToValueAtTime(34, now + 0.19);
        dg.gain.setValueAtTime(step === 0 ? 0.34 : 0.22, now);
        dg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        drum.connect(dg);
        dg.connect(this.procMusicBus);
        drum.start(now);
        drum.stop(now + 0.22);
      }

      // Low brass/cello rhythmic pulse
      const bass = this.ctx.createOscillator();
      const bf = this.ctx.createBiquadFilter();
      const bg = this.ctx.createGain();
      bass.type = 'sawtooth';
      bf.type = 'lowpass';
      bf.frequency.value = this.foundingMusicEnraged ? 540 : 340;
      const freq = bassMotif[step];
      bass.frequency.setValueAtTime(freq, now);
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(0.14, now + 0.03);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      bass.connect(bf);
      bf.connect(bg);
      bg.connect(this.procMusicBus);
      bass.start(now);
      bass.stop(now + 0.24);

      // Tense string/horn accent every 2nd beat
      if (step % 2 === 0) {
        const lead = this.ctx.createOscillator();
        const lf = this.ctx.createBiquadFilter();
        const lg = this.ctx.createGain();
        lead.type = 'triangle';
        lf.type = 'lowpass';
        lf.frequency.value = this.foundingMusicEnraged ? 1850 : 1200;
        lead.frequency.setValueAtTime(upperMotif[step], now);
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(this.foundingMusicEnraged ? 0.095 : 0.065, now + 0.04);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        lead.connect(lf);
        lf.connect(lg);
        lg.connect(this.procMusicBus);
        lead.start(now);
        lead.stop(now + 0.46);
      }
    };

    scheduleStep();
    this.procMusicTimer = window.setInterval(scheduleStep, 250);
  }

  private stopProceduralBossMusic(): void {
    if (this.procMusicTimer !== null) {
      window.clearInterval(this.procMusicTimer);
      this.procMusicTimer = null;
    }
    if (this.procMusicBus) {
      try {
        this.procMusicBus.disconnect();
      } catch {
        // Ignore
      }
      this.procMusicBus = null;
    }
  }

  public setFoundingBattleMusicEnraged(enraged: boolean): void {
    if (this.foundingMusicEnraged === enraged) return;
    this.foundingMusicEnraged = enraged;
    this.syncFoundingBattleMusicMix();
  }

  public setFoundingBattleMusicPaused(paused: boolean): void {
    if (!this.foundingMusicWantStart) return;
    if (paused === this.foundingMusicPaused) return;
    this.foundingMusicPaused = paused;

    if (paused) {
      if (this.foundingMusicSource && this.ctx && this.foundingMusicBuffer) {
        this.foundingMusicPauseOffset =
          (this.ctx.currentTime - this.foundingMusicStartTime) %
          Math.max(0.1, this.foundingMusicBuffer.duration);
        try {
          this.foundingMusicSource.stop();
        } catch {
          // Ignore
        }
        this.foundingMusicSource = null;
      } else if (this.foundingMusicElement && this.foundingMusicElement.currentTime > 0) {
        this.foundingMusicPauseOffset = this.foundingMusicElement.currentTime;
      }
      if (this.foundingMusicElement) {
        try {
          this.foundingMusicElement.pause();
        } catch {
          // Ignore
        }
      }
      this.stopProceduralBossMusic();
      this.foundingMusicPlaying = false;
      this.syncAmbientGain();
    } else if (!this.foundingMusicPlaying) {
      this.startFoundingBattleMusic();
    }
  }

  public stopFoundingBattleMusic(): void {
    this.bossArenaMusicActive = false;
    this.foundingSummonMusicActive = false;
    this.foundingMusicWantStart = false;
    this.foundingMusicPlaying = false;
    this.foundingMusicPaused = false;
    this.foundingMusicEnraged = false;
    this.foundingMusicPauseOffset = 0;
    if (!this.bossRoarPlaying && !this.bossTransformPlaying) {
      this.bossMusicDuckCount = 0;
    }

    if (this.foundingMusicSource) {
      try {
        this.foundingMusicSource.stop();
      } catch {
        // Ignore
      }
      this.foundingMusicSource = null;
    }
    if (this.foundingMusicElement) {
      try {
        this.foundingMusicElement.pause();
        this.foundingMusicElement.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.stopProceduralBossMusic();
    this.syncAmbientGain();
  }

  // -------------------------------------------------------------------------
  // POST-BOSS GIANT WALL-BREACH INVASION SFX
  // -------------------------------------------------------------------------
  public playWallShakeRumble(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(48, now);
    sub.frequency.linearRampToValueAtTime(34, now + 1.15);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.36, now + 0.2);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.24);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.48;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(220, now);
      lp.frequency.linearRampToValueAtTime(340, now + 0.8);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.18);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.1, 1.25);
    }
  }

  public playWallCrackShatter(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Sharp masonry fracture snaps + falling rock rumble
    [0, 0.14, 0.34, 0.56].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const crack = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(320 - idx * 35, t);
      crack.frequency.exponentialRampToValueAtTime(52, t + 0.18);
      cg.gain.setValueAtTime(0.26, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      crack.connect(cg);
      cg.connect(this.masterGain);
      crack.start(t);
      crack.stop(t + 0.22);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.78;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(180, now + 1.0);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.38, now + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.2, 1.1);
    }
  }

  public playMainGiantEmergeRoar(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const chest = this.ctx.createOscillator();
    const cf = this.ctx.createBiquadFilter();
    const cg = this.ctx.createGain();
    chest.type = 'sawtooth';
    cf.type = 'lowpass';
    cf.frequency.setValueAtTime(280, now);
    cf.frequency.linearRampToValueAtTime(620, now + 0.35);
    cf.frequency.exponentialRampToValueAtTime(170, now + 1.55);
    chest.frequency.setValueAtTime(72, now);
    chest.frequency.linearRampToValueAtTime(98, now + 0.28);
    chest.frequency.exponentialRampToValueAtTime(48, now + 1.55);
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.36, now + 0.12);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    chest.connect(cf);
    cf.connect(cg);
    cg.connect(this.masterGain);
    chest.start(now);
    chest.stop(now + 1.64);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.68;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.15);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.3, 1.4);
    }
  }

  public playSmallGiantEmergeGrowl(index = 0): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    f.type = 'lowpass';
    f.frequency.setValueAtTime(520, now);
    f.frequency.exponentialRampToValueAtTime(190, now + 0.65);
    const pitch = 104 + index * 14;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.linearRampToValueAtTime(pitch * 1.24, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.62, now + 0.65);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  public playGiantFootstep(isMain: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isMain ? 76 : 98, now);
    sub.frequency.exponentialRampToValueAtTime(isMain ? 26 : 38, now + (isMain ? 0.24 : 0.15));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isMain ? 0.22 : 0.12, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isMain ? 0.26 : 0.16));
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.28);
  }

  public playGiantAttack(isMain: boolean, kind: 'cleave' | 'smash' | 'rush' | 'swipe'): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = isMain ? 0.8 : 1.15;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(kind === 'smash' ? 280 : 460, now);
      f.frequency.exponentialRampToValueAtTime(120, now + 0.26);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(isMain ? 0.28 : 0.16, now + 0.025);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, Math.random() * 0.7, 0.3);
    }

    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = kind === 'smash' ? 'triangle' : 'sine';
    thump.frequency.setValueAtTime(isMain ? 112 : 148, now);
    thump.frequency.exponentialRampToValueAtTime(isMain ? 30 : 48, now + (kind === 'smash' ? 0.38 : 0.22));
    tg.gain.setValueAtTime(isMain ? 0.34 : 0.2, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'smash' ? 0.4 : 0.24));
    thump.connect(tg);
    tg.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.42);
  }

  public playGiantHit(isMain: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isMain ? 160 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playGiantDefeat(isMain: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(isMain ? 420 : 520, now);
    f.frequency.exponentialRampToValueAtTime(90, now + (isMain ? 0.72 : 0.45));
    osc.frequency.setValueAtTime(isMain ? 110 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (isMain ? 0.72 : 0.45));
    g.gain.setValueAtTime(isMain ? 0.3 : 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isMain ? 0.76 : 0.48));
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playGiantCeilingImpact(isMain: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const slam = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(isMain ? 128 : 156, now);
    slam.frequency.exponentialRampToValueAtTime(isMain ? 24 : 34, now + (isMain ? 0.56 : 0.36));
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(isMain ? 0.44 : 0.28, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (isMain ? 0.58 : 0.38));
    slam.connect(sg);
    sg.connect(this.masterGain);
    slam.start(now);
    slam.stop(now + 0.6);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = isMain ? 0.62 : 0.88;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + (isMain ? 0.72 : 0.48));
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(isMain ? 0.36 : 0.22, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (isMain ? 0.74 : 0.5));
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.15, 0.8);
    }
  }

  // -------------------------------------------------------------------------
  // FOUNDING TITAN SUMMONING AUDIO (SUPPLIED SCREAM MP3 + SUMMON ACCENTS)
  // -------------------------------------------------------------------------
  public playFoundingSummonCommand(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const chime = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(220, now);
    chime.frequency.exponentialRampToValueAtTime(440, now + 0.18);
    chime.frequency.exponentialRampToValueAtTime(146.8, now + 0.65);
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.22, now + 0.04);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    chime.connect(cg);
    cg.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.7);

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(86, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.28, now + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.6);
  }

  public playFoundingSummonVortex(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    // Swirling low-end dimensional surge + electric crackle
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.72;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + 0.65);
      bp.frequency.exponentialRampToValueAtTime(420, now + 1.25);
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.32, now + 0.22);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(now, 0.1, 1.35);
    }

    [0, 0.14, 0.3].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + offset;
      const arc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      arc.type = 'sawtooth';
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1650 - idx * 180, t);
      f.Q.value = 2.8;
      arc.frequency.setValueAtTime(920 + idx * 180, t);
      arc.frequency.exponentialRampToValueAtTime(180, t + 0.24);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      arc.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      arc.start(t);
      arc.stop(t + 0.28);
    });
  }

  public playFoundingSummonGroundRise(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(98, now);
    thud.frequency.exponentialRampToValueAtTime(24, now + 0.72);
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.42, now + 0.025);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.8);
  }

  /**
   * Plays the developer-supplied original Founding Titan scream MP3
   * (/assets/aistudio/eren-titan-roar_a6a37c1e.mp3) synchronized with the
   * summoning peak, strictly once per sequenceId with zero overlap.
   */
  public playFoundingSummonScreamOnce(sequenceId: string): boolean {
    if (this.disposed || this.summonScreamSeqId === sequenceId) {
      return false;
    }
    this.resume();
    this.preloadBossRoar();
    const attemptId = ++this.summonScreamAttemptId;
    this.summonScreamSeqId = sequenceId;

    // Stop any previous roar instance so no overlapping scream can occur
    this.stopBossRoar();

    const finishRoar = () => {
      if (this.bossRoarPlaying) {
        this.bossRoarPlaying = false;
        this.popBossMusicDuck();
      }
      this.bossRoarActiveSource = null;
    };

    if (this.ctx && this.masterGain && this.bossRoarBuffer) {
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.bossRoarBuffer;
        const g = this.ctx.createGain();
        g.gain.value = 1.0;
        src.connect(g);
        g.connect(this.masterGain);
        src.onended = finishRoar;
        this.bossRoarActiveSource = src;
        this.bossRoarPlaying = true;
        this.pushBossMusicDuck();
        src.start(0);
        return true;
      } catch {
        this.bossRoarActiveSource = null;
      }
    }

    if (this.bossRoarElement) {
      try {
        this.bossRoarElement.pause();
        this.bossRoarElement.currentTime = 0;
        this.bossRoarElement.volume = Math.min(1, Math.max(0, this.masterVolume));
        this.bossRoarElement.onended = finishRoar;
        this.bossRoarPlaying = true;
        this.pushBossMusicDuck();
        this.bossRoarElement.play().catch(() => {
          if (this.summonScreamAttemptId === attemptId) {
            finishRoar();
          }
        });
        return true;
      } catch {
        finishRoar();
      }
    }

    return false;
  }

  public hasFoundingSummonScreamPlayedFor(sequenceId: string): boolean {
    return this.summonScreamSeqId === sequenceId;
  }

  public stopFoundingSummonAudio(): void {
    this.summonScreamAttemptId++;
    this.stopBossRoar();
  }

  public playSRankShadowSlash(comboStep = 1): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const baseFreq = comboStep === 3 ? 340 : 280 + comboStep * 45;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playSRankShadowDodge(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(640, now);
      bp.frequency.exponentialRampToValueAtTime(1600, now + 0.12);
      bp.Q.value = 2.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now, 0.1, 0.16);
    }
  }

  public playSRankShadowRoar(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(148, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.52);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    sub.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.58);
  }

  public playRescueTransformCry(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;

    const cry = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    cry.type = 'triangle';
    cry.frequency.setValueAtTime(220, now);
    cry.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    cry.frequency.exponentialRampToValueAtTime(175, now + 0.72);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    cry.connect(g);
    g.connect(this.masterGain);
    cry.start(now);
    cry.stop(now + 0.8);

    const low = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    low.type = 'sine';
    low.frequency.setValueAtTime(110, now);
    low.frequency.exponentialRampToValueAtTime(44, now + 0.65);
    lg.gain.setValueAtTime(0.001, now);
    lg.gain.linearRampToValueAtTime(0.26, now + 0.04);
    lg.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    low.connect(lg);
    lg.connect(this.masterGain);
    low.start(now);
    low.stop(now + 0.7);
  }

  public playRescueWingFlap(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(260, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.24);
      lp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      src.start(now, 0.05, 0.3);
    }
  }

  public playShadowHealAura(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.55);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }

  public playBossCounterSlam(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playBossAdaptiveFlare(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.masterVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public dispose(): void {
    this.disposed = true;
    this.stopBossRoar();
    this.stopBossTransformationAudio();
    this.stopFoundingBattleMusic();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
