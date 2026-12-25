import { encode } from 'uqr';
import {
  getDailyStreak,
  getStoredNickname,
  lastSeenGhostWin,
  markGhostWinsSeen,
  saveStoredNickname,
  setHandleUnsure,
  saveStreak,
} from './api.js';
import { progress } from './progress.js';
import { adoptKey, recordHoleIds, rememberOldKey, secretKey } from './records.js';
import { saveMix } from './map-mix.js';
import { copyText, shareText } from './share.js';
import { mergeProgress, packProgress, readProgress, starsIn } from './shared/move-code.js';
import { everyHoleOpen } from './test-version.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Takes the player's progress to another device, by a link that holds all of it. There's no account and
// nothing goes to the server. An iPhone keeps a game on the home screen apart from the browser too, and a
// link always opens in the browser, so the link can also be pasted in
export class MoveProgress {
  constructor({ looks, toast, isTouchDevice }) {
    this.looks = looks;
    this.toast = toast;
    this.isTouchDevice = isTouchDevice;
    const get = (id) => document.getElementById(id);
    this.el = {
      send: get('move-overlay'),
      code: get('move-code'),
      paste: get('move-paste'),
      error: get('move-error'),
      take: get('move-in-overlay'),
      takeText: get('move-in-text'),
      yes: get('btn-move-in-yes'),
    };
    get('btn-move').addEventListener('click', () => this.open());
    get('btn-move-close').addEventListener('click', () => this.close());
    get('btn-move-link').addEventListener('click', () => this.sendLink());
    get('move-paste-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.offer(this.el.paste.value);
    });
    get('btn-move-in-no').addEventListener('click', () => this.close());
    this.el.yes.addEventListener('click', () => this.take());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.close();
    });
    window.addEventListener('hashchange', () => this.checkLink());
    this.checkLink();
  }

  own() {
    return {
      bests: progress.bests,
      records: recordHoleIds(),
      reach: Object.fromEntries([...progress.maps].map(([id, map]) => [id, map.reach])),
      mix: progress.maps.get('mountain').path,
      look: this.looks.code,
      name: getStoredNickname(),
      streak: getDailyStreak(),
      seenWin: lastSeenGhostWin(),
      key: secretKey(),
    };
  }

  get link() {
    return `${window.location.origin}/#move=${packProgress(this.own())}`;
  }

  open() {
    this.el.code.innerHTML = qrMarkup(this.link);
    this.el.error.textContent = '';
    this.el.paste.value = '';
    this.el.send.classList.remove('hidden');
  }

  close() {
    this.el.send.classList.add('hidden');
    this.el.take.classList.add('hidden');
  }

  async sendLink() {
    const { link } = this;
    const result = this.isTouchDevice ? await shareText(link, true) : (await copyText(link)) ? 'copied' : 'failed';
    if (result === 'copied') this.toast('Link copied. Open it on your other device');
    if (result === 'failed') this.toast('Could not copy automatically');
  }

  // The link is taken out of the address bar at once, so it isn't bookmarked or shared by accident
  checkLink() {
    if (!window.location.hash.startsWith('#move=')) return;
    const { hash, pathname, search } = window.location;
    window.history.replaceState(null, '', pathname + search);
    this.offer(hash, true);
  }

  // Shows what's in a link before anything changes
  offer(text, fromLink = false) {
    const incoming = readProgress(text);
    this.el.error.textContent = incoming ? '' : "That isn't a complete link. Copy all of it and try again.";
    if (!incoming) {
      if (fromLink) this.toast('That link is not complete. Copy it again');
      return;
    }
    this.incoming = incoming;
    const own = this.own();
    const [here, there, after] = [starsIn(own), starsIn(incoming), starsIn(mergeProgress(own, incoming))];
    this.el.takeText.textContent =
      `It has ${plural(there, 'star')}, and this device has ${here}. Together you'll have ${after}. ` +
      'Only add it if the link came from your own device.';
    this.el.send.classList.add('hidden');
    this.el.take.classList.remove('hidden');
    this.el.yes.focus({ preventScroll: true });
  }

  async take() {
    this.el.yes.disabled = true;
    const own = this.own();
    const merged = mergeProgress(own, this.incoming);
    if (!everyHoleOpen) {
      progress.replace(merged);
      saveMix(merged.mix);
      if (merged.name) {
        saveStoredNickname(merged.name);
        setHandleUnsure(true); // Claimed once the page is back, from whichever key has it
      }
      saveStreak(merged.streak);
      markGhostWinsSeen(merged.seenWin); // Or the same news comes again here
      this.looks.save(merged.look);
      if (this.incoming.key !== own.key) rememberOldKey(merged.key === own.key ? this.incoming.key : own.key);
      if (merged.key !== own.key) await adoptKey(merged.key, this.incoming.records);
    }
    window.location.replace(window.location.pathname); // Everything reads its part again
  }
}

// Dark squares as one path, with the quiet edge a camera needs
function qrMarkup(text) {
  const { data, size } = encode(text, { ecc: 'L', border: 3 });
  let path = '';
  data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) path += `M${x},${y}h1v1h-1z`;
    });
  });
  return (
    `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code with your progress" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#1a2433"/></svg>`
  );
}
