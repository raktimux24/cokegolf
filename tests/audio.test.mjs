import test from 'node:test';
import assert from 'node:assert/strict';

class FakeAudio {
  static instances = [];
  constructor(src = '') {
    this.src = src;
    this.preload = '';
    this.muted = false;
    this.volume = 1;
    this.currentTime = 0;
    this.paused = true;
    this.loop = false;
    this.onended = null;
    this.playCalls = 0;
    this.loadCalls = 0;
    this.nextPlayError = null;
    FakeAudio.instances.push(this);
  }
  load() {
    this.loadCalls += 1;
  }
  play() {
    this.playCalls += 1;
    if (this.nextPlayError) {
      const err = this.nextPlayError;
      this.nextPlayError = null;
      this.paused = true;
      return Promise.reject(err);
    }
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  triggerEnded() {
    this.paused = true;
    this.onended?.();
  }
}

globalThis.window = { AudioContext: null, webkitAudioContext: null };
globalThis.Audio = FakeAudio;

const { SoundEngine, BGM_TRACKS } = await import('../src/audio.js');

test('preloads the first track immediately so startNewGameMusic plays without recreating Audio', () => {
  FakeAudio.instances = [];
  const engine = new SoundEngine();

  // First track should already be prepared on the persistent player before user taps Start
  assert.ok(engine.bgmAudio, 'expected a persistent bgmAudio element to be preloaded');
  assert.equal(engine.bgmAudio.preload, 'auto');
  const preloadedSrc = engine.bgmAudio.src;
  assert.ok(BGM_TRACKS.some((t) => t.src === preloadedSrc));

  const player = engine.bgmAudio;
  const track = engine.startNewGameMusic();
  assert.equal(track.src, preloadedSrc, 'first game should play the already-preloaded track immediately');
  assert.equal(engine.bgmAudio, player, 'must reuse the preloaded Audio element');
  assert.equal(player.playCalls, 1);
  assert.equal(player.paused, false);
});

test('advances continuously across all tracks on ended while reusing the same Audio element (iOS-safe looping)', () => {
  FakeAudio.instances = [];
  const engine = new SoundEngine();
  const first = engine.startNewGameMusic();
  const player = engine.bgmAudio;
  const seen = [first.src];

  // Play through two full cycles of the playlist
  for (let i = 0; i < BGM_TRACKS.length * 2; i++) {
    player.triggerEnded();
    assert.equal(engine.bgmAudio, player, 'must reuse the same unlocked Audio element on ended');
    assert.equal(player.paused, false, 'next track must be playing after ended');
    assert.notEqual(engine.currentTrack.src, seen.at(-1), 'must not repeat the same track back-to-back');
    seen.push(engine.currentTrack.src);
  }

  // First N tracks should cover every track in BGM_TRACKS once
  assert.equal(new Set(seen.slice(0, BGM_TRACKS.length)).size, BGM_TRACKS.length);
});

test('retries playback on next user gesture (init) if autoplay was blocked', async () => {
  FakeAudio.instances = [];
  const engine = new SoundEngine();
  engine.bgmAudio.nextPlayError = new Error('NotAllowedError');

  engine.startNewGameMusic();
  // Let the rejected promise handler run
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(engine.bgmAudio.paused, true);

  // Next pointerdown / putt calls init(), which should resume pending music
  engine.init();
  assert.equal(engine.bgmAudio.paused, false);
  assert.equal(engine.bgmAudio.playCalls, 2);
});
