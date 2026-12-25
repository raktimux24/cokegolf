import { Ambience } from './ambience.js';

// Procedural Web Audio sound engine + background music player for Beat My Putt
export const BGM_TRACKS = [
  { title: 'Beyond The Zenith', src: '/audio/beyond_the_zenith.mp3' },
  { title: 'Touching The Horizon', src: '/audio/touching_the_horizon.mp3' },
  { title: 'Sunlit Fairway', src: '/audio/sunlit_fairway.mp3' },
  { title: 'Coral Groove', src: '/audio/coral_groove.mp3' },
  { title: 'Canopy Rhythm', src: '/audio/canopy_rhythm.mp3' },
  { title: 'Midnight Putt', src: '/audio/midnight_putt.mp3' },
  { title: 'Starlight Drift', src: '/audio/starlight_drift.mp3' },
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmAudio = null;
    this.preloadAudio = null;
    this.lastTrackIdx = -1;
    this.trackQueue = [];
    this.preloadedTrack = null;
    this.currentTrack = null;
    this.bgmPlaying = false;
    this.bgmPendingPlay = false;
    this.hidden = false;
    this.bgmVolume = 0.28;
    this.place = null;
    this.prepareInitialTrack();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const resumeIfPending = () => {
        if (this.bgmPlaying && this.bgmPendingPlay && this.bgmAudio && !this.hidden) {
          this.tryPlayBgm();
        }
      };
      window.addEventListener('pointerdown', resumeIfPending, { passive: true });
      window.addEventListener('keydown', resumeIfPending, { passive: true });
    }
  }

  // Create one persistent Audio element and buffer the first track while the user is on the menu
  prepareInitialTrack() {
    if (typeof Audio === 'undefined' || BGM_TRACKS.length === 0) return;
    const first = BGM_TRACKS[this.nextTrackIdx()];
    this.preloadedTrack = first;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = first.src;
    audio.onended = () => {
      if (this.bgmPlaying && !this.hidden) {
        this.playTrack(BGM_TRACKS[this.nextTrackIdx()]);
      }
    };
    audio.load();
    this.bgmAudio = audio;
  }

  // Warm the upcoming track into the browser cache so track-to-track transitions have no gap
  preloadNextTrack() {
    if (typeof Audio === 'undefined' || BGM_TRACKS.length < 2) return;
    const nextIdx = this.peekNextTrackIdx();
    const nextTrack = BGM_TRACKS[nextIdx];
    if (!nextTrack) return;
    if (!this.preloadAudio) {
      this.preloadAudio = new Audio();
      this.preloadAudio.preload = 'auto';
    }
    if (this.preloadAudio.src !== nextTrack.src) {
      this.preloadAudio.src = nextTrack.src;
      this.preloadAudio.load();
    }
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume();
    }
    if (this.bgmPlaying && this.bgmPendingPlay && this.bgmAudio && !this.hidden) {
      this.tryPlayBgm();
    }
  }

  // The sounds of a place on the map (see ambience.js). null for a round, or the title screen
  setPlace(place) {
    this.place = place;
    if (this.muted || !this.ctx) return;
    this.ambience ||= new Ambience(this.ctx);
    this.ambience.show(place);
  }

  ensureQueue() {
    if (this.trackQueue.length > 0) return;
    const order = BGM_TRACKS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Avoid repeating the track that just finished across queue refills
    if (order.length > 1 && order[0] === this.lastTrackIdx) {
      const swap = 1 + Math.floor(Math.random() * (order.length - 1));
      [order[0], order[swap]] = [order[swap], order[0]];
    }
    this.trackQueue = order;
  }

  peekNextTrackIdx() {
    this.ensureQueue();
    return this.trackQueue[0];
  }

  // Shuffle-bag track picker: plays every track once in random order before repeating
  nextTrackIdx() {
    this.ensureQueue();
    const idx = this.trackQueue.shift();
    this.lastTrackIdx = idx;
    return idx;
  }

  tryPlayBgm() {
    if (!this.bgmAudio) return;
    this.bgmAudio.muted = this.muted; // iPhones ignore volume changes from a page, but not this
    this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
    this.bgmPendingPlay = false;
    const p = this.bgmAudio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (this.bgmPlaying) this.bgmPendingPlay = true;
      });
    }
  }

  playTrack(track, { alreadyLoaded = false } = {}) {
    if (!this.bgmAudio) this.prepareInitialTrack();
    if (!this.bgmAudio || !track) return null;

    this.currentTrack = track;
    this.bgmPlaying = true;

    if (!alreadyLoaded) {
      this.bgmAudio.src = track.src;
      try {
        this.bgmAudio.currentTime = 0;
      } catch {
        // Ignore if media metadata isn't ready yet
      }
    }

    this.tryPlayBgm();
    this.preloadNextTrack();
    return track;
  }

  // Pick a background score for each new game (reuses the single unlocked Audio element for instant start & reliable looping)
  startNewGameMusic() {
    this.init();
    if (this.preloadedTrack && this.bgmAudio) {
      const track = this.preloadedTrack;
      this.preloadedTrack = null;
      return this.playTrack(track, { alreadyLoaded: true });
    }
    return this.playTrack(BGM_TRACKS[this.nextTrackIdx()]);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgmAudio) {
      this.bgmAudio.muted = this.muted;
      this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
    }
    if (this.muted) this.ambience?.show(null);
    else this.setPlace(this.place);
    return this.muted;
  }

  setBackgrounded(hidden) {
    this.hidden = hidden;
    if (this.ambience?.scene) {
      if (hidden) this.ctx.suspend();
      else this.ctx.resume();
    }
    if (!this.bgmAudio || !this.bgmPlaying) return;
    if (hidden) {
      this.bgmAudio.pause();
    } else {
      this.tryPlayBgm();
    }
  }

  // Crisp putter strike scaled by shot power (0..1)
  playPutt(power = 0.5) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.15, Math.min(1, power));

    // Woody click body
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + p * 140, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.065);

    gain.gain.setValueAtTime(0.32 * p + 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);

    // Crisp golf-ball transient pop
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(1150 + p * 450, now);
    pop.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    popGain.gain.setValueAtTime(0.18 * p, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    pop.connect(popGain);
    popGain.connect(this.ctx.destination);
    pop.start(now);
    pop.stop(now + 0.032);
  }

  // Timber rail or stone bounce
  playBounce(speed = 2.0, material = 'wood') {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const intensity = Math.max(0.12, Math.min(1, speed / 7));

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = material === 'blade' ? 'square' : 'triangle';

    const baseFreq = material === 'blade' ? 320 : 195;
    osc.frequency.setValueAtTime(baseFreq + intensity * 90, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.07);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = material === 'blade' ? 1100 : 850;

    gain.gain.setValueAtTime(0.24 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Water hazard splash
  // A hollow slide, down into a tunnel or up out of it
  playTunnel(goingIn) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(goingIn ? 520 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(goingIn ? 150 : 560, now + 0.2);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playSplash() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Filtered noise burst for splash spray
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.4);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);

    // Plop bubble tone
    const plop = this.ctx.createOscillator();
    const plopGain = this.ctx.createGain();
    plop.type = 'sine';
    plop.frequency.setValueAtTime(260, now);
    plop.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    plopGain.gain.setValueAtTime(0.22, now);
    plopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    plop.connect(plopGain);
    plopGain.connect(this.ctx.destination);
    plop.start(now);
    plop.stop(now + 0.12);
  }

  // Satisfying cup drop: hollow rim clatter + bottom thud + bright celebration chime
  playCupDrop(strokes, par) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Rapid hollow plastic-cup rattle (3 crisp bounces inside the cup)
    const rattleTimes = [0.0, 0.065, 0.12];
    const rattleFreqs = [880, 740, 620];
    rattleTimes.forEach((offset, idx) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(rattleFreqs[idx], t);
      osc.frequency.exponentialRampToValueAtTime(290, t + 0.045);

      gain.gain.setValueAtTime(0.26 - idx * 0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    });

    // 2. Hollow cup bottom resonance
    const cup = this.ctx.createOscillator();
    const cupGain = this.ctx.createGain();
    cup.type = 'sine';
    cup.frequency.setValueAtTime(340, now + 0.13);
    cup.frequency.exponentialRampToValueAtTime(180, now + 0.24);
    cupGain.gain.setValueAtTime(0.24, now + 0.13);
    cupGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    cup.connect(cupGain);
    cupGain.connect(this.ctx.destination);
    cup.start(now + 0.13);
    cup.stop(now + 0.27);

    // 3. Ascending alpine chime (extra sparkle for hole-in-one or birdie!)
    const isGreat = strokes <= par - 1 || strokes === 1;
    const notes = isGreat
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5] // C5 E5 G5 C6 E6
      : [523.25, 659.25, 783.99, 1046.5];        // C5 E5 G5 C6

    notes.forEach((freq, i) => {
      const t = now + 0.22 + i * 0.085;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.12;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);

      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.58);
      osc2.stop(t + 0.58);
    });
  }
}

export const sound = new SoundEngine();
