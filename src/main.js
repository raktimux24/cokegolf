import * as THREE from 'three';
import { createMountainEnvironment } from './environment.js';
import { BALL_RADIUS, MATS, createCourseHoles } from './holes.js';
import { GolfPhysics } from './physics.js';
import { ParticleSystem } from './particles.js';
import { sound } from './audio.js';
import { haptics } from './haptics.js';
import { traceAimPath } from './aim-preview.js';
import { playerStats } from './stats.js';
import { PartySession } from './party.js';
import { ClubController, PartyMarkers, PartyUI, StatsModal } from './social-ui.js';
import { GameUI, calculateHolePoints } from './ui.js';
import { GhostRecorder, GhostPlayer, holeClock } from './ghosts.js';
import {
  fetchChallengeRun,
  fetchDailyChallenge,
  fetchGhostWins,
  fetchHoleGhosts,
  fetchLeaderboard,
  getDailyStreak,
  getLocalPbGhost,
  getStoredNickname,
  isHandleUnsure,
  isMyGhost,
  markGhostWinsSeen,
  recordDailyPlay,
  rememberMyGhost,
  saveLocalPbGhost,
  saveSharedGhost,
  saveStoredNickname,
  setHandleUnsure,
} from './api.js';
import { onLateSave, RoundSaver, sendUnsavedRounds } from './round-saver.js';
import {
  buildHoleShareText,
  buildRoundShareText,
  challengeLink,
  createShareId,
  downloadScorecardPng,
  shareText,
} from './share.js';
import { loadDailyHoles, loadMapHoles } from './courses/lazy.js';
import { HoleMap } from './hole-map.js';
import { progress } from './progress.js';
import { everyHoleOpen } from './test-version.js';
import { HOME_WORLD, mapById, worldOf } from './worlds.js';
import { MapPicker } from './map-picker.js';
import { createScenery } from './scenery/index.js';
import {
  fetchHoleBoard,
  checkHandle,
  claimHandle,
  fetchMapBoard,
  fetchRecords,
  isMyRecord,
  myRecordIds,
  recordText,
  secretKey,
  sendUnsentRecords,
  submitRecord,
} from './records.js';
import { cheerFor } from './cheers.js';
import { BallLooks } from './looks/ball-looks.js';
import { Celebrations } from './looks/celebrations.js';
import { LookPicker } from './looks/look-picker.js';
import { MoveProgress } from './move.js';
import { setUpInstall } from './install.js';
import { lookIcon } from './looks/icons.js';
import {
  MAX_HOLE_STROKES,
  getDailySprintHoleIds,
  getUtcDateString,
  isChampionshipHole,
  HOLE_BY_ID,
  isMapHole,
} from './shared/course-data.js';

// Phones and tablets: the finger is the main pointer. Touch laptops keep the computer setup,
// but their touches still go through the touch controls below.
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
document.documentElement.classList.toggle('touch', isTouchDevice);

// ---------------- Renderer & Scene Setup ----------------
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xcde8fb, 0.0068);

const BASE_FOV = 52;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 320);

// A phone held upright sees only a thin slice of the course at the normal field of view, so widen it
function applyViewport() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = BASE_FOV;
  if (isTouchDevice && aspect < 1) {
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(20)) / aspect;
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(halfWidth)), BASE_FOV, 70);
  }
  camera.updateProjectionMatrix();
}
applyViewport();

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouchDevice ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isTouchDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// ---------------- Bright Alpine Lighting & Soft Shadows ----------------
const hemiLight = new THREE.HemisphereLight(0xdaf0ff, 0x5da866, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.85);
sunLight.position.set(16, 26, 14);
sunLight.castShadow = true;
const shadowMapSize = isTouchDevice ? 1024 : 2048;
sunLight.shadow.mapSize.width = shadowMapSize;
sunLight.shadow.mapSize.height = shadowMapSize;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 70;
const d = 14;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.radius = 3.2;
scene.add(sunLight);

// Subtle cool alpine rim fill light
const rimLight = new THREE.DirectionalLight(0xa7d8ff, 0.45);
rimLight.position.set(-18, 12, -16);
scene.add(rimLight);

// ---------------- World, Particles, Physics, Ball ----------------
const environment = createMountainEnvironment(scene);

const scenery = createScenery(scene, environment, { isTouchDevice });

// Holes played from the map stand in the place their stretch is about; the rounds stay in the meadow
let shownWorld = null;
function showWorld(world) {
  if (world === shownWorld) return;
  shownWorld = world;
  scenery.show(world.place);
  const { look } = world;
  environment.setLook(look);
  scene.fog.color.set(look.fog);
  hemiLight.color.set(look.hemi[0]);
  hemiLight.groundColor.set(look.hemi[1]);
  hemiLight.intensity = look.hemi[2];
  sunLight.color.set(look.sun[0]);
  sunLight.intensity = look.sun[1];
  rimLight.color.set(look.rim[0]);
  rimLight.intensity = look.rim[1];
}

const particles = new ParticleSystem(scene);
const physics = new GolfPhysics();
const ghostRecorder = new GhostRecorder();
const celebrations = new Celebrations(scene, particles);
const ghostPlayer = new GhostPlayer(scene, celebrations);
const championshipHoles = createCourseHoles();
const allHoles = [...championshipHoles]; // Daily & map worlds are lazy-loaded on demand
const builtMaps = new Map();
let dailyLoaded = null;
let holes = [...championshipHoles];
const SHARED_MATERIALS = new Set(Object.values(MATS));

function disposeHoleMesh(group) {
  const disposedMats = new Set();
  group.traverse((part) => {
    part.geometry?.dispose();
    const mats = Array.isArray(part.material) ? part.material : part.material ? [part.material] : [];
    for (const mat of mats) {
      if (!mat || disposedMats.has(mat) || SHARED_MATERIALS.has(mat) || mat.userData?.shared) continue;
      disposedMats.add(mat);
      mat.dispose();
    }
  });
}

function ensureDailyHoles() {
  if (!dailyLoaded) {
    dailyLoaded = loadDailyHoles().then((loaded) => {
      for (const h of loaded) {
        if (!allHoles.some((x) => x.id === h.id)) allHoles.push(h);
      }
      return loaded;
    });
  }
  return dailyLoaded;
}

// The ball itself comes from the look the player picked
const ballGroup = new THREE.Group();
scene.add(ballGroup);
const looks = new BallLooks(scene, ballGroup);
const lookPicker = new LookPicker({ scene, camera, looks, celebrations });

// ---------------- 3D Aiming Direction Line & Power Ring ----------------
const aimGroup = new THREE.Group();
aimGroup.visible = false;
scene.add(aimGroup);

const AIM_DOTS = 14;
const aimDots = [];
const dotGeo = new THREE.SphereGeometry(0.055, 8, 6);
for (let i = 0; i < AIM_DOTS; i++) {
  const dot = new THREE.Mesh(
    dotGeo,
    new THREE.MeshBasicMaterial({ color: 0x2ec27e, transparent: true, opacity: 0.92 })
  );
  aimGroup.add(dot);
  aimDots.push(dot);
}

const aimArrow = new THREE.Mesh(
  new THREE.ConeGeometry(0.13, 0.34, 6),
  new THREE.MeshBasicMaterial({ color: 0x2ec27e })
);
aimArrow.rotation.x = Math.PI / 2;
aimGroup.add(aimArrow);

const bounceRing = new THREE.Mesh(
  new THREE.RingGeometry(0.08, 0.16, 18),
  new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
);
bounceRing.rotation.x = -Math.PI / 2;
bounceRing.visible = false;
aimGroup.add(bounceRing);

const powerRing = new THREE.Mesh(
  new THREE.RingGeometry(BALL_RADIUS + 0.09, BALL_RADIUS + 0.16, 24),
  new THREE.MeshBasicMaterial({ color: 0x2ec27e, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
);
powerRing.rotation.x = -Math.PI / 2;
aimGroup.add(powerRing);

// Rear slingshot pull-back handle behind the ball so drag-back feels tactile and immediate
const pullLineGeo = new THREE.BoxGeometry(0.055, 0.02, 1);
const pullLine = new THREE.Mesh(
  pullLineGeo,
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
);
aimGroup.add(pullLine);

const pullKnob = new THREE.Mesh(
  new THREE.SphereGeometry(0.095, 10, 8),
  new THREE.MeshBasicMaterial({ color: 0x2ec27e })
);
aimGroup.add(pullKnob);

// ---------------- Game State ----------------
let gameState = 'title'; // 'title' | 'map' | 'playing' | 'holeComplete' | 'scorecard'
let gameMode = 'championship'; // 'map' | 'championship' | 'daily'
let dailyInfo = {
  date: getUtcDateString(),
  holeIds: getDailySprintHoleIds(),
  resetsInSeconds: 0,
};
let playerNickname = getStoredNickname();
let claimedHandle = ''; // Verified unique on the server in this session
let claimingHandle = false;
let activeChallenge = null; // Optional friend run being raced (?challenge=...)
let currentHoleIdx = 0;
let activeHoleMesh = null;
let strokes = 0;
let scores = [];
let roundSaver = null; // Puts the round on the leaderboard after every hole
let lastRoundSummary = null;
let lastLbMode = 'championship';
let pendingLeaveTarget = null; // null | 'title' | 'championship' | 'daily'
let splashTimer = null; // Set while the ball is lost in the water, until it's back on the course
let serverOnline = false; // Challenge links need the server, which previews run without
let ghostNews = null; // The win over the player's ghost they're being told about
let openedHoleId = null; // The hole on the map that finishing this one has opened
let completedMap = false; // Finishing this hole has won the last star on its map
let banked = false; // The last shot has hit a wall on its way
let holeShare = null; // The ghost of the hole just finished, ready to share
let partySession = null;
let partyShotActive = false;
let partyTurnTimer = null;
let partyCourseChoice = null;
let activeBoardContext = { kind: 'leaderboard', mode: 'championship', map: null };

function hasFinishedHole() {
  return scores.some((s) => typeof s === 'number');
}

// Holes on the map stand alone, so there's no round to lose there
function hasActiveProgress() {
  if (gameMode === 'map') return false;
  return hasFinishedHole() || strokes > 0 || physics.moving;
}

function clearActiveChallenge() {
  activeChallenge = null;
  ui.setChallengeBanner(null);
  const url = new URL(window.location.href);
  if (url.searchParams.has('challenge')) {
    url.searchParams.delete('challenge');
    window.history.replaceState({}, '', url.pathname + url.search);
  }
}

function clearPartyState() {
  clearTimeout(partyTurnTimer);
  partyTurnTimer = null;
  partySession = null;
  partyShotActive = false;
  partyMarkers.clear();
  partyUI.showTurnHud(null);
  partyUI.closeScore();
}

function performReturnToMenu() {
  pendingLeaveTarget = null;
  clearSplash();
  clearPartyState();
  cancelAim();
  pendingTouchAim = null;
  isOrbiting = false;
  container.classList.remove('orbiting');
  physics.vel.x = 0;
  physics.vel.z = 0;
  physics.moving = false;
  holeClock.reset();
  ghostRecorder.reset();
  ghostPlayer.clear();
  clearActiveChallenge();
  gameState = 'title';
  sound.setPlace(null);
  showWorld(HOME_WORLD);
  holeMap.hide();
  mapPicker.hide();
  ui.setMode(gameMode === 'party' ? 'map' : gameMode);
  ui.showTitle();
  catchUp();
}

function requireHandleOnTitle(message, mode = null, taken = undefined) {
  ui.hideLeaderboard();
  if (gameState !== 'title') {
    performReturnToMenu();
  }
  if (mode) ui.setMode(mode);
  ui.setHandleError(message || 'Enter a unique handle (3–12 chars) to play', taken);
}

async function ensureUniqueHandle({ mode = null, message = null } = {}) {
  const nick = ui.getValidNickname({ silent: true });
  if (!nick) {
    requireHandleOnTitle(message || 'Enter a unique handle (3–12 chars) to play', mode);
    return null;
  }
  if (nick === claimedHandle) {
    saveStoredNickname(nick);
    playerNickname = nick;
    ui.clearHandleError();
    return nick;
  }
  if (claimingHandle) return null;
  claimingHandle = true;
  ui.setHandleChecking(true);
  try {
    const res = await claimHandle(nick);
    if (res.error) {
      requireHandleOnTitle(res.error, mode, res);
      return null;
    }
    const confirmed = res.nickname || nick;
    saveStoredNickname(confirmed);
    setHandleUnsure(res.unsure === true);
    if (!res.unsure) claimedHandle = confirmed;
    playerNickname = confirmed;
    ui.clearHandleError();
    return confirmed;
  } finally {
    claimingHandle = false;
    ui.setHandleChecking(false);
  }
}

// Someone who picked a handle without a connection finds out here whether it's theirs. If it isn't they get
// it with a number, so what they've played can go up
async function settleHandle() {
  const nick = getStoredNickname();
  if (!nick || !isHandleUnsure()) return;
  const res = await claimHandle(nick, { orNumbered: true });
  if (!res.nickname || getStoredNickname() !== nick) return; // Later, or they've picked another one meanwhile
  setHandleUnsure(false);
  claimedHandle = res.nickname;
  playerNickname = res.nickname;
  saveStoredNickname(res.nickname);
  ui.setHandle(res.nickname);
  if (res.nickname !== nick) ui.showToast(`“${nick}” was taken, so you're ${res.nickname}. You can change it on the home screen`);
}

// Sends what was played without a connection, once it's known under which handle
async function sendWaiting() {
  await settleHandle();
  sendUnsavedRounds();
  sendUnsentRecords();
}

async function performLeaveToMode(mode) {
  pendingLeaveTarget = null;
  ui.showConfirmLeave(false);
  ui.hideLeaderboard();
  clearActiveChallenge();
  sound.init();
  const nick = await ensureUniqueHandle({ mode });
  if (!nick) return;
  startGameSession(mode, nick);
}

// Camera spherical orbit state around the ball
let camYaw = 0;
let camPitch = 0.28;
let camDist = 6.8;
let overviewMode = false;
const overviewCenter = new THREE.Vector3(0, 0, 0);
let overviewHeight = 16;
const camTarget = new THREE.Vector3();
const camDesiredPos = new THREE.Vector3();

function setOverviewMode(on) {
  overviewMode = Boolean(on);
  ui.setOverviewActive(overviewMode);
}

function updateOverviewBounds(hole, group) {
  const box = new THREE.Box3().setFromObject(group);
  const minX = Math.min(box.min.x, hole.tee.x, hole.cup.x);
  const maxX = Math.max(box.max.x, hole.tee.x, hole.cup.x);
  const minZ = Math.min(box.min.z, hole.tee.z, hole.cup.z);
  const maxZ = Math.max(box.max.z, hole.tee.z, hole.cup.z);
  const midY = (hole.surfaceAt(hole.tee.x, hole.tee.z).height + hole.surfaceAt(hole.cup.x, hole.cup.z).height) / 2;
  overviewCenter.set((minX + maxX) / 2, midY, (minZ + maxZ) / 2);
  const spanX = Math.max(4, maxX - minX + 2.4);
  const spanZ = Math.max(6, maxZ - minZ + 3.2);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.55, camera.aspect));
  const neededY = Math.max(spanZ / (2 * Math.tan(vFov / 2)), spanX / (2 * Math.tan(hFov / 2)));
  overviewHeight = Math.max(12, Math.min(28, neededY * 1.15));
}

// Aiming drag state (smooth screen-space slingshot mapped to camera ground basis)
let isAiming = false;
let isOrbiting = false;
let aimDir = { x: 0, z: -1 };
let aimPower = 0;
let dragStart = { x: 0, y: 0 };
let lastPointer = { x: 0, y: 0 };

const MAX_SHOT_SPEED = 11.6;
const MIN_DRAG_PIXELS = 14;
const MAX_DRAG_PIXELS = 210;
let maxDragPixels = MAX_DRAG_PIXELS; // Shorter for touch, so full power fits on a small screen
const MIN_AIM_POWER = 0.04;

const MIN_CAM_PITCH = 0.22;
const MAX_CAM_PITCH = 1.18;
const MIN_CAM_DIST = 4.2;
const MAX_CAM_DIST = 15.5;

// Touch state: one finger aims, two fingers move the camera
const touches = new Map(); // pointerId -> { x, y }
let pendingTouchAim = null; // { id, x, y } until the finger has moved far enough to be a pull
let touchGesture = null; // { x, y, dist, angle } of the last two-finger position

function findNextUnplayedHole(fromIdx) {
  for (let i = fromIdx + 1; i < holes.length; i++) {
    if (typeof scores[i] !== 'number') return i;
  }
  for (let i = 0; i < fromIdx; i++) {
    if (typeof scores[i] !== 'number') return i;
  }
  return -1;
}

function buildActiveHoleRoster(mode, challengeRun) {
  if (mode === 'daily') {
    const targetDate = challengeRun?.mode === 'daily' && challengeRun.dailyDate
      ? challengeRun.dailyDate
      : dailyInfo.date;
    const ids = getDailySprintHoleIds(targetDate);
    const selected = ids
      .map((id) => allHoles.find((h) => h.id === id))
      .filter(Boolean);
    if (selected.length > 0) return selected;
  }
  return [...championshipHoles];
}

// ---------------- Hole Map ----------------
function openMap(holeId) {
  const selectId = progress.isOnPath(holeId) ? holeId : progress.nextId ?? progress.path[0];
  cancelAim();
  // Without a shot played there's nothing to pick up again
  const midHole = gameMode === 'map' && gameState === 'playing' && strokes > 0 && !physics.sunk;
  gameState = 'map';
  ui.hideForMap();
  mapPicker.hide();
  holeMap.setMap(mapById(progress.map.id), progress.path.map((id) => HOLE_BY_ID.get(id)));
  holeMap.show({ selectId, openedId: openedHoleId, resumeId: midHole ? holes[currentHoleIdx].id : null });
  openedHoleId = null;
  refreshMapRecords();
}

// The names and crowns come in a moment after the map itself
async function refreshMapRecords() {
  const records = await fetchRecords(progress.path);
  if (records) holeMap.setRecords(records);
}

function openMapPicker() {
  gameState = 'map';
  sound.setPlace(null);
  ui.hideForMap();
  holeMap.hide();
  mapPicker.show();
}

// Opens the map, or goes straight to one hole. That hole may not be on this player's own map
function startOnMap(nickname) {
  const holeId = activeChallenge?.mode === 'map' ? activeChallenge.holeId : null;
  playerNickname = nickname;
  gameMode = 'map';
  holes = allHoles;
  roundSaver = null;
  openedHoleId = null;
  sound.startNewGameMusic();
  if (holeId) {
    playFromMap(holeId);
    return;
  }
  clearActiveChallenge();
  openMapPicker();
}

// Building every map's holes at the start would keep a phone waiting; each world loads as its own JS chunk
function buildMap(mapId) {
  if (!builtMaps.has(mapId)) {
    builtMaps.set(
      mapId,
      loadMapHoles(mapId).then((loaded) => {
        for (const h of loaded) {
          if (!allHoles.some((x) => x.id === h.id)) allHoles.push(h);
        }
        return loaded;
      })
    );
  }
  return builtMaps.get(mapId);
}

async function playFromMap(holeId) {
  const resume = holeId === holeMap.resumeId;
  const { map } = HOLE_BY_ID.get(holeId);
  if (map) {
    progress.chooseMap(map); // A friend's hole can be on another map than the open one
    await buildMap(map);
  }
  holeMap.hide();
  if (!resume) {
    scores = [];
    loadHole(holes.findIndex((h) => h.id === holeId));
  }
  sound.setPlace(worldOf(HOLE_BY_ID.get(holeId)).place);
  gameState = 'playing';
  ui.showPlaying(gameMode);
}

function leaveMapHole() {
  openMap(openedHoleId ?? holes[currentHoleIdx].id);
  if (!completedMap) return;
  completedMap = false;
  holeMap.celebrate();
}

function mapButtonLabel() {
  if (!openedHoleId) return 'Back to the Map';
  const { map, number } = HOLE_BY_ID.get(openedHoleId);
  const world = worldOf({ map, number });
  return world.from === number ? `Enter ${world.name}` : `Open Hole ${number}`;
}

async function startGameSession(mode, nickname) {
  const validNick = nickname && nickname.length >= 3 ? nickname : null;
  if (!validNick) {
    requireHandleOnTitle('Enter a unique handle (3–12 chars) to play', mode);
    return;
  }
  clearPartyState();
  lookPicker.close();
  if (mode === 'map') {
    startOnMap(validNick);
    return;
  }
  sound.setPlace(null);
  playerNickname = validNick;
  gameMode = mode === 'daily' ? 'daily' : 'championship';
  holeMap.hide();
  mapPicker.hide();
  if (gameMode === 'daily') await ensureDailyHoles();
  holes = buildActiveHoleRoster(gameMode, activeChallenge);
  ui.populateHoleSelect(holes);

  const track = sound.startNewGameMusic();
  scores = [];
  lastRoundSummary = null;
  roundSaver = new RoundSaver({
    nickname: playerNickname,
    playerKey: secretKey(),
    mode: gameMode,
    dailyDate: gameMode === 'daily' ? dailyInfo.date : '',
    beat: activeChallenge?.holeId ? undefined : rivalGhostId(),
    look: looks.code,
  });
  // A one-hole challenge starts on that hole; the rest of the round follows
  const challengeIdx = holes.findIndex((h) => h.id === activeChallenge?.holeId);
  loadHole(Math.max(0, challengeIdx));
  gameState = 'playing';
  ui.showPlaying(gameMode);
  if (track) ui.showToast(`♪ ${track.title}`);
}

// failedHoleIdx is the hole where a splash ended a Daily round
async function finishRoundAndSubmit(failedHoleIdx = -1) {
  gameState = 'scorecard';
  const summary = ui.showScorecard(holes, scores, gameMode, failedHoleIdx);
  playerStats.recordRound({ mode: gameMode, totalPoints: summary.totalPoints, completed: failedHoleIdx === -1 });

  lastRoundSummary = {
    nickname: playerNickname,
    mode: gameMode,
    dailyDate: gameMode === 'daily' ? dailyInfo.date : '',
    totalPoints: summary.totalPoints,
    rankLabel: summary.rankText,
    holes,
    scores: [...scores],
    failedHoleIdx,
    runId: null,
  };
  const round = lastRoundSummary;
  if (!hasFinishedHole()) {
    ui.setScorecardNotRanked();
    ui.setRoundShare(buildRoundShareText(round));
    return;
  }
  ui.setRoundShare(null); // Wait for the link, so nobody shares a round without its ghost

  const saver = roundSaver;
  const res = await saver.finish(failedHoleIdx >= 0 ? 'water' : 'completed');

  if (lastRoundSummary !== round) return; // Already playing again
  round.runId = saver.runId; // Holes saved earlier can be raced even if this last save failed
  if (res.ok) {
    ui.setScorecardRankResult(res.rank, gameMode);
  } else {
    ui.setScorecardNotSaved(res.off);
  }
  ui.setRoundShare(buildRoundShareText(round));
}

// The ghost being raced, unless it's the player's own
function rivalGhostId() {
  return activeChallenge && !isMyGhost(activeChallenge.id) && !isMyRecord(activeChallenge.id) ? activeChallenge.id : undefined;
}

// ---------------- Water & Off-Course Penalty ----------------
const SPLASH_PAUSE_MS = 900;

function clearSplash() {
  clearTimeout(splashTimer);
  splashTimer = null;
}

// Costs one stroke and the ball goes back to where the shot was played from. Water in the Daily is
// the exception: it ends the round
function loseBall(hole, inWater) {
  if (inWater) {
    sound.playSplash();
    particles.burstSplash({ x: physics.pos.x, y: -0.22, z: physics.pos.z });
  }
  cancelAim();
  ballGroup.visible = false;
  if (partySession) {
    partyShotActive = false;
    ui.showToast(inWater ? `${partySession.activePlayer.name}: Splash! +1 stroke` : `${partySession.activePlayer.name}: Off course! +1 stroke`);
    splashTimer = setTimeout(() => {
      splashTimer = null;
      handlePartyTurnResult(partySession.completeSplash());
    }, SPLASH_PAUSE_MS);
    return;
  }
  if (inWater && gameMode === 'daily') {
    ui.showToast('Splash! Round over');
    splashTimer = setTimeout(() => {
      splashTimer = null;
      finishRoundAndSubmit(currentHoleIdx);
    }, SPLASH_PAUSE_MS);
    return;
  }

  strokes = Math.min(MAX_HOLE_STROKES, strokes + 1);
  updateHud();
  ui.showToast(inWater ? 'Splash! +1 stroke' : 'Off the course! +1 stroke');
  ghostRecorder.sample(physics.pos, true);

  splashTimer = setTimeout(() => {
    splashTimer = null;
    ghostRecorder.sample(physics.pos, true); // Hold the ghost in the water, then jump it back
    physics.placeAt(hole, physics.lastSafe.x, physics.lastSafe.z);
    physics.stalled = true; // Wait for a shot, so a sloping lie can't roll it straight back in
    ghostRecorder.sample(physics.pos, true);
    ballGroup.visible = true;
  }, SPLASH_PAUSE_MS);
}

// ---------------- Sharing a Hole ----------------
function challengeStrokesOn(hole) {
  if (!activeChallenge) return null;
  if (activeChallenge.holeId) {
    return activeChallenge.holeId === hole.id ? activeChallenge.strokes : null;
  }
  return activeChallenge.holes?.find((h) => h.holeId === hole.id)?.strokes ?? null;
}

function prepareHoleShare(hole, holeStrokes, keyframes) {
  const id = createShareId();
  holeShare = {
    ghost: {
      id,
      nickname: playerNickname,
      playerKey: secretKey(),
      mode: gameMode === 'daily' ? 'daily' : 'championship',
      dailyDate: gameMode === 'daily' ? dailyInfo.date : '',
      holeId: hole.id,
      strokes: holeStrokes,
      keyframes,
      look: looks.code,
      beat: holeStrokes < challengeStrokesOn(hole) && activeChallenge.holeId ? rivalGhostId() : undefined,
    },
    text: buildHoleShareText(hole, holeStrokes, serverOnline ? challengeLink(id) : null),
    uploading: false,
  };
}

// Ghosts are uploaded only when the player shares one, or beats a friend's and the friend should hear
async function uploadHoleShare({ byPlayer = true } = {}) {
  const share = holeShare;
  if (!share || !serverOnline) return;
  share.byPlayer ||= byPlayer;
  if (share.uploading) return;
  share.uploading = true;
  const saved = await saveSharedGhost(share.ghost);
  if (saved) {
    rememberMyGhost(share.ghost.id);
  } else {
    share.uploading = false;
    if (share.byPlayer) ui.showToast("Your ghost didn't save. Share again to retry");
  }
}

async function shareAndTell(text) {
  const result = await shareText(text, isTouchDevice);
  if (result === 'copied') ui.showToast('Challenge copied. Paste it to a friend!');
  if (result === 'failed') ui.showToast('Could not copy automatically');
}

// ---------------- Records on the Map ----------------
let lastRecord = null; // The hole just finished and its place on the list, for the card that shows it

async function saveRecord(hole, holeStrokes, keyframes) {
  const entry = { holeId: hole.id, result: null };
  lastRecord = entry;
  const { off, ok, ...board } = await submitRecord({
    holeId: hole.id,
    strokes: holeStrokes,
    keyframes,
    look: looks.code,
  });
  entry.result = ok ? board : { off, failed: true };
  if (lastRecord === entry) ui.setHoleRecords(entry.result);
}

async function openHoleBoard(holeId) {
  const hole = HOLE_BY_ID.get(holeId);
  clubCtrl.setVisible(false);
  ui.showHoleBoardLoading(hole);
  ui.renderHoleBoard(hole, await fetchHoleBoard(holeId));
}

async function openMapBoard(map) {
  activeBoardContext = { kind: 'map', map };
  clubCtrl.setVisible(true);
  ui.showMapBoardLoading(map);
  ui.renderMapBoard(map, await fetchMapBoard(map.id, clubCtrl.activeCode));
}

async function openLeaderboardModal(mode) {
  lastLbMode = mode === 'daily' ? 'daily' : 'championship';
  activeBoardContext = { kind: 'leaderboard', mode: lastLbMode, map: null };
  clubCtrl.setVisible(true);
  ui.showLeaderboardLoading(lastLbMode);
  const data = await fetchLeaderboard(lastLbMode, dailyInfo.date, clubCtrl.activeCode);
  ui.renderLeaderboard(lastLbMode, data);
}

function refreshActiveBoard() {
  if (ui.el.leaderboardOverlay.classList.contains('hidden')) return;
  if (activeBoardContext.kind === 'map' && activeBoardContext.map) {
    openMapBoard(activeBoardContext.map);
  } else {
    openLeaderboardModal(activeBoardContext.mode || lastLbMode);
  }
}

// ---------------- UI Controller ----------------
const uiActions = {
  async onStart(mode) {
    sound.init();
    const nick = await ensureUniqueHandle({ mode });
    if (!nick) return;
    startGameSession(mode, nick);
  },
  onOpenMap() {
    openMap(holes[currentHoleIdx].id);
  },
  onReplayHole() {
    openedHoleId = null;
    playFromMap(holes[currentHoleIdx].id);
  },
  onOpenHoleBoard(holeId) {
    openHoleBoard(holeId ?? holes[currentHoleIdx].id);
  },
  onCheckHandle(nickname) {
    return checkHandle(nickname);
  },
  onNextHole() {
    if (gameMode === 'map') {
      leaveMapHole();
      return;
    }
    const nextIdx = findNextUnplayedHole(currentHoleIdx);
    if (nextIdx !== -1) {
      loadHole(nextIdx);
      gameState = 'playing';
      ui.showPlaying(gameMode);
    } else {
      finishRoundAndSubmit();
    }
  },
  onPlayAgain() {
    startGameSession(gameMode, playerNickname);
  },
  onResetBall() {
    if (gameState !== 'playing' || physics.sunk || splashTimer) return;
    if (gameMode === 'map') {
      loadHole(currentHoleIdx);
      ui.showToast('Hole restarted');
      return;
    }
    const h = holes[currentHoleIdx];
    physics.placeAt(h, physics.lastSafe.x, physics.lastSafe.z);
    ui.showToast('Ball reset to last lie');
  },
  onResetCam() {
    setOverviewMode(false);
    alignCameraToCup();
  },
  onToggleOverview() {
    if (gameState !== 'playing') return;
    if (isAiming) cancelAim();
    setOverviewMode(!overviewMode);
  },
  onSelectHole(idx) {
    if (idx >= 0 && idx < holes.length) {
      if (typeof scores[idx] === 'number') {
        ui.el.holeSelect.value = String(currentHoleIdx);
        ui.showToast('Hole already completed!');
        return;
      }
      loadHole(idx);
      gameState = 'playing';
      ui.showPlaying(gameMode);
    }
  },
  onToggleMute() {
    return sound.toggleMute();
  },
  onOpenLeaderboard(mode) {
    openLeaderboardModal(mode);
  },
  onSwitchLeaderboardTab(mode) {
    openLeaderboardModal(mode);
  },
  async onRaceChallengeId(runId) {
    sound.init();
    const challenge = await fetchChallengeRun(runId);
    if (!challenge) {
      ui.showToast('Could not load challenge ghost');
      return;
    }
    const nick = await ensureUniqueHandle({
      mode: challenge.mode,
      message: 'Enter a unique handle (3–12 chars) to race this ghost!',
    });
    if (!nick) {
      acceptChallenge(challenge);
      return;
    }
    acceptChallenge(challenge);
    startGameSession(challenge.mode, nick);
    ui.showToast(`⚔️ Racing ${challenge.nickname}'s Ghost!`);
  },
  onShareRound() {
    if (lastRoundSummary) shareAndTell(buildRoundShareText(lastRoundSummary));
  },
  onShareHole() {
    if (!holeShare) return;
    uploadHoleShare();
    shareAndTell(holeShare.text);
  },
  onWhatsAppHole() {
    uploadHoleShare(); // The link itself opens WhatsApp
  },
  onDownloadCard() {
    if (!lastRoundSummary) return;
    downloadScorecardPng(lastRoundSummary);
    ui.showToast('Scorecard PNG downloaded!');
  },
  onGhostNewsPlay() {
    const win = ghostNews;
    closeGhostNews();
    if (canRaceBack(win)) this.onRaceChallengeId(win.winnerId);
    else performLeaveToMode('daily');
  },
  onGhostNewsClose() {
    closeGhostNews();
  },
  onRequestMenu() {
    if (gameMode === 'map' && (gameState === 'playing' || gameState === 'holeComplete')) {
      leaveMapHole();
      return;
    }
    if (gameState === 'playing' && hasActiveProgress()) {
      pendingLeaveTarget = 'title';
      ui.showConfirmLeave(true, hasFinishedHole());
      return;
    }
    performReturnToMenu();
  },
  onClearChallenge() {
    clearActiveChallenge();
    ui.showToast('Challenge cleared');
  },
  onPlayFromLeaderboard(mode) {
    const targetMode = mode === 'daily' ? 'daily' : 'championship';
    if (gameState === 'playing' && hasActiveProgress()) {
      pendingLeaveTarget = targetMode;
      ui.hideLeaderboard();
      ui.showConfirmLeave(true, hasFinishedHole());
      return;
    }
    performLeaveToMode(targetMode);
  },
  onCancelLeave() {
    pendingLeaveTarget = null;
    ui.showConfirmLeave(false);
  },
  onConfirmLeave() {
    const target = pendingLeaveTarget || 'title';
    if (target === 'title') {
      performReturnToMenu();
    } else {
      performLeaveToMode(target);
    }
  },
};
const ui = new GameUI(uiActions);

new StatsModal({ looks });
const partyMarkers = new PartyMarkers(scene);
const partyUI = new PartyUI({
  onStartParty: startPartySession,
  onNextHole: onPartyNextHole,
  onHome: performReturnToMenu,
});
const clubCtrl = new ClubController({
  onScopeChange: refreshActiveBoard,
  toast: (msg) => ui.showToast(msg),
  isTouchDevice,
});

async function startPartySession({ names, course }) {
  sound.init();
  clearPartyState();
  lookPicker.close();
  holeMap.hide();
  mapPicker.hide();
  clearActiveChallenge();
  partyCourseChoice = { names, course };

  let roster = [...championshipHoles];
  if (course === 'daily') {
    await ensureDailyHoles();
    roster = buildActiveHoleRoster('daily', null);
  } else if (course.startsWith('map:')) {
    const mapId = course.slice(4);
    await buildMap(mapId);
    const ids = progress.maps.get(mapId)?.path || [];
    roster = ids.map((id) => allHoles.find((h) => h.id === id)).filter(Boolean);
    if (roster.length === 0) roster = [...championshipHoles];
  }

  gameMode = 'party';
  holes = roster;
  scores = [];
  roundSaver = null;
  partySession = new PartySession({ names, holes: roster });
  ui.populateHoleSelect(holes);
  const track = sound.startNewGameMusic();
  loadHole(0);
  gameState = 'playing';
  ui.showPlaying('championship');
  applyPartyTurn(true);
  if (track) ui.showToast(`♪ ${track.title} • ${partySession.activePlayer.name} tees off!`);
}

function applyPartyTurn(silent = false) {
  if (!partySession) return;
  const hole = partySession.currentHole;
  const p = partySession.activePlayer;
  strokes = p.strokes;
  physics.placeAt(hole, p.pos.x, p.pos.z);
  if (p.hasShot) physics.stalled = true;
  ballGroup.visible = true;
  ballGroup.position.set(physics.pos.x, physics.pos.y, physics.pos.z);
  partyMarkers.sync(partySession.waitingMarkers(), hole);
  partyUI.showTurnHud(p);
  alignCameraToCup(false);
  updateHud();
  if (!silent) ui.showToast(`Pass to ${p.name}!`);
}

function handlePartyTurnResult(res) {
  if (!partySession || !res) return;
  if (res.kind === 'nextTurn') {
    applyPartyTurn();
    return;
  }
  partyMarkers.clear();
  partyUI.showTurnHud(null);
  if (res.kind === 'holeComplete') {
    gameState = 'holeComplete';
    partyUI.showStandings({ holeLabel: partySession.currentHole.name, standings: res.standings, isFinal: false });
    return;
  }
  if (res.kind === 'roundComplete') {
    gameState = 'scorecard';
    partyUI.showStandings({ holeLabel: partySession.currentHole.name, standings: res.standings, isFinal: true });
  }
}

function onPartyNextHole() {
  if (!partySession) {
    if (partyCourseChoice) startPartySession(partyCourseChoice);
    return;
  }
  if (partySession.finished) {
    startPartySession(partyCourseChoice);
    return;
  }
  const nextIdx = partySession.holeIdx + 1;
  partySession.startHole(nextIdx);
  loadHole(nextIdx);
  gameState = 'playing';
  ui.showPlaying('championship');
  applyPartyTurn();
}

const mapPicker = new MapPicker({
  onPick(mapId) {
    progress.chooseMap(mapId);
    buildMap(mapId); // Preload this world's chunk while the player browses its map
    openMap();
  },
  onClose: performReturnToMenu,
});

const holeMap = new HoleMap({
  onPlay: playFromMap,
  onOpenBoard: openHoleBoard,
  onOpenMapBoard: openMapBoard,
  onWearPrizes(prizes) {
    looks.change(prizes);
    lookPicker.showPicked();
  },
  isMine: isMyRecord,
  onClose: openMapPicker,
  ballPicture: () => lookIcon(looks.look.skin),
});

setUpInstall();
new MoveProgress({ looks, isTouchDevice, toast: (text) => ui.showToast(text) });

function alignCameraToCup(snapImmediate = false) {
  const hole = holes[currentHoleIdx];
  const preset = hole.cameraPreset;
  if (preset && Math.hypot(physics.pos.x - hole.tee.x, physics.pos.z - hole.tee.z) < 0.6) {
    camYaw = preset.yaw;
    camPitch = preset.pitch;
    camDist = preset.dist;
  } else {
    const dx = hole.cup.x - physics.pos.x;
    const dz = hole.cup.z - physics.pos.z;
    camYaw = Math.atan2(-dx, -dz);
    camPitch = 0.34;
    camDist = 7.4;
  }
  if (snapImmediate) {
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    camTarget.set(physics.pos.x + fwdX * 1.8, physics.pos.y + 0.9, physics.pos.z + fwdZ * 1.8);
    const horiz = Math.cos(camPitch) * camDist;
    const vert = Math.sin(camPitch) * camDist;
    camera.position.set(
      physics.pos.x + Math.sin(camYaw) * horiz,
      physics.pos.y + 0.65 + vert,
      physics.pos.z + Math.cos(camYaw) * horiz
    );
    camera.lookAt(camTarget);
  }
}

async function loadHoleGhosts(hole) {
  const localPb = getLocalPbGhost(hole.id);
  ghostPlayer.configure(null, localPb, null);
  ui.updateGhostLegend(null, localPb ? `PB (${localPb.strokes})` : null);

  if (isMapHole(hole.id)) {
    await loadRecordGhost(hole, localPb);
    return;
  }

  const res = await fetchHoleGhosts({
    mode: gameMode === 'daily' ? 'daily' : 'championship',
    date: gameMode === 'daily' ? dailyInfo.date : '',
    holeId: hole.id,
    challengeId: activeChallenge?.id || '',
  });
  // Ignore stale response if player switched holes or restarted
  if (holes[currentHoleIdx]?.id !== hole.id) return;

  const primary = res.challenge || res.worldBest || null;
  const primaryLabel = res.challenge
    ? `⚔️ ${res.challenge.nickname}`
    : res.worldBest
    ? `#1 ${res.worldBest.nickname}`
    : null;
  const sameAsPb =
    primary &&
    localPb &&
    primary.strokes === localPb.strokes &&
    primary.durationMs === localPb.durationMs &&
    primary.keyframes?.length === localPb.keyframes?.length;
  const shownPb = sameAsPb ? null : localPb;
  ghostPlayer.configure(primary, shownPb, primaryLabel);
  ui.updateGhostLegend(primaryLabel, shownPb ? `PB (${shownPb.strokes})` : null);
}

// On the map the ghost to race is the hole's record, or a friend's when there's a challenge on
async function loadRecordGhost(hole, localPb) {
  const challenged = activeChallenge?.holeId === hole.id ? activeChallenge : null;
  const [board, shared] = await Promise.all([
    fetchHoleBoard(hole.id, { withGhost: true }),
    challenged && fetchHoleGhosts({ mode: 'championship', holeId: hole.id, challengeId: challenged.id }),
  ]);
  if (holes[currentHoleIdx]?.id !== hole.id) return;

  const record = board?.ghost;
  const pbLabel = localPb ? `PB (${localPb.strokes})` : null;
  if (shared?.challenge) {
    const label = `⚔️ ${shared.challenge.nickname}`;
    ghostPlayer.configure(shared.challenge, localPb, label);
    ui.updateGhostLegend(label, pbLabel);
  } else if (record) {
    // The player's own record is their best too, so one ghost does for both
    const mine = isMyRecord(record.id);
    const name = mine ? 'Your record' : record.nickname;
    ghostPlayer.configure(record, mine ? null : localPb, `👑 ${name}`);
    ui.updateGhostLegend(`👑 ${name} · ${recordText(record)}`, mine ? null : pbLabel);
  }
}

function loadHole(index) {
  currentHoleIdx = index;
  const hole = holes[index];
  clearSplash();
  celebrations.clear();
  holeShare = null;
  showWorld(hole.map ? worldOf(hole) : HOME_WORLD);
  ui.setChallengePillVisible(
    Boolean(activeChallenge) && (!activeChallenge.holeId || activeChallenge.holeId === hole.id)
  );

  if (activeHoleMesh) {
    scene.remove(activeHoleMesh.group);
    disposeHoleMesh(activeHoleMesh.group);
  }
  activeHoleMesh = hole.buildMesh();
  scenery.dress(activeHoleMesh.group);
  scene.add(activeHoleMesh.group);

  strokes = 0;
  physics.placeAt(hole, hole.tee.x, hole.tee.z);
  ballGroup.visible = true;
  ballGroup.position.set(physics.pos.x, physics.pos.y, physics.pos.z);
  ballGroup.rotation.set(0, 0, 0);

  holeClock.reset(isMapHole(hole.id));
  ghostRecorder.reset();
  ghostPlayer.clear();
  if (!partySession) loadHoleGhosts(hole);
  else ui.updateGhostLegend(null, null);

  isAiming = false;
  aimGroup.visible = false;
  ui.setPower(0, false);
  setOverviewMode(false);
  updateOverviewBounds(hole, activeHoleMesh.group);

  alignCameraToCup(true);
  updateHud();
}

function updateHud() {
  const hole = holes[currentHoleIdx];
  ui.updateHUD(currentHoleIdx, holes.length, hole, strokes, scores, holes);
  if (gameMode === 'map') {
    ui.showBestInHud(hole, progress.bestOn(hole.id), progress.isOnPath(hole.id) ? progress.path.length : null);
  }
}

// Initialize Daily Sprint info, Streak badge, ?challenge=<id> URL param, and load Hole 1 backdrop
ui.setStreak(getDailyStreak().count);
ui.setDailyPreview(dailyInfo, allHoles);
ui.populateHoleSelect(holes);
loadHole(0);

async function loadDailyInfo() {
  const daily = await fetchDailyChallenge();
  if (daily && Array.isArray(daily.holeIds)) {
    dailyInfo = daily;
    serverOnline = !daily.offline;
    ui.setDailyPreview(dailyInfo, allHoles);
    ui.setStreak(getDailyStreak().count);
  }
}

function acceptChallenge(challenge) {
  // A single hole is raced in today's Daily if it's from there, or else in the championship if it's one of
  // the 15. Map holes, and Daily holes of days gone by, stand on their own
  const isTodays = challenge.mode === 'daily' && challenge.dailyDate === dailyInfo.date;
  if (challenge.holeId && !isTodays) {
    challenge.mode = isChampionshipHole(challenge.holeId) ? 'championship' : 'map';
  }
  activeChallenge = challenge;
  ui.setChallengeBanner(challenge);
  ui.setMode(challenge.mode);
}

// ---------------- Coming Back to the Game ----------------
const CATCH_UP_EVERY_MS = 60000;
let lastCatchUp = -Infinity;

// A finished Daily can't be raced again once its day is over
function canRaceBack(win) {
  return !win.dailyDate || win.dailyDate === dailyInfo.date;
}

function closeGhostNews() {
  if (ghostNews) markGhostWinsSeen(ghostNews.lastWinId);
  ghostNews = null;
  ui.hideGhostNews();
}

// Runs whenever the player is back on the title screen: today's holes, and news of their ghosts.
// Phones often bring back a page left open for days, so opening the page isn't the only moment
async function catchUp() {
  if (gameState !== 'title' || ghostNews) return;
  if (performance.now() - lastCatchUp < CATCH_UP_EVERY_MS) return;
  lastCatchUp = performance.now();
  if (getUtcDateString() !== dailyInfo.date) await loadDailyInfo();
  const wins = await fetchGhostWins(myRecordIds());
  if (wins.length === 0 || gameState !== 'title' || activeChallenge) return;
  const rivals = new Set(wins.map((w) => w.nickname));
  ghostNews = { ...wins[0], lastWinId: wins[0].id };
  ui.showGhostNews(ghostNews, rivals.size - 1, canRaceBack(ghostNews));
}

window.addEventListener('online', sendWaiting);

onLateSave((saveKey, res) => {
  if (gameState !== 'scorecard' || roundSaver?.saveKey !== saveKey) return;
  lastRoundSummary.runId = res.runId;
  ui.setScorecardRankResult(res.rank, gameMode);
  ui.setRoundShare(buildRoundShareText(lastRoundSummary));
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) catchUp();
});

(async function bootstrapCompetitiveState() {
  const challengeParam = new URLSearchParams(window.location.search).get('challenge');
  if (challengeParam) {
    ui.setChallengeLoading(true);
    setTimeout(() => ui.setChallengeLoading(false), 6000); // Never lock anyone out on a bad connection
  }
  sendWaiting();
  await loadDailyInfo();
  if (challengeParam) {
    const challenge = await fetchChallengeRun(challengeParam);
    if (challenge) {
      acceptChallenge(challenge);
    } else {
      ui.showToast("That ghost couldn't be loaded, but you can still play");
    }
    ui.setChallengeLoading(false);
  }
  catchUp();
  clubCtrl.checkInviteParam();
})();

// ---------------- Pointer & Keyboard Controls ----------------
function cancelAim() {
  isAiming = false;
  aimPower = 0;
  aimGroup.visible = false;
  ui.setPower(0, false);
  container.classList.remove('aiming');
}

function updateAimVisual() {
  if (!isAiming || aimPower < MIN_AIM_POWER) {
    aimGroup.visible = false;
    ui.setPower(0, isAiming);
    return;
  }

  aimGroup.visible = true;
  ui.setPower(aimPower, true);

  const hole = holes[currentHoleIdx];
  const lineLen = 1.0 + aimPower * 4.6;

  // Color ramp: mint green -> sunny gold -> red
  const color = new THREE.Color();
  if (aimPower < 0.5) {
    color.lerpColors(new THREE.Color(0x2ec27e), new THREE.Color(0xf5b726), aimPower * 2);
  } else {
    color.lerpColors(new THREE.Color(0xf5b726), new THREE.Color(0xe62635), (aimPower - 0.5) * 2);
  }

  const trace = traceAimPath(hole, physics.pos.x, physics.pos.z, aimDir.x, aimDir.z, lineLen, {
    ballRadius: BALL_RADIUS,
    dotCount: AIM_DOTS,
  });

  for (let i = 0; i < AIM_DOTS; i++) {
    const p = trace.points[i];
    const dot = aimDots[i];
    if (!p) {
      dot.visible = false;
      continue;
    }
    dot.visible = true;
    const surf = hole.surfaceAt(p.x, p.z);
    const py = (surf.type === 'water' || surf.type === 'oob' ? physics.pos.y - BALL_RADIUS : surf.height) + 0.08;
    dot.position.set(p.x, py, p.z);
    const s = (p.bounced ? 0.92 : 1.15) - p.t * 0.42;
    dot.scale.setScalar(Math.max(0.45, s));
    dot.material.color.copy(color);
    dot.material.opacity = (p.bounced ? 0.72 : 0.95) - p.t * 0.35;
  }

  if (trace.hitPoint) {
    const hSurf = hole.surfaceAt(trace.hitPoint.x, trace.hitPoint.z);
    const hy = (hSurf.type === 'water' || hSurf.type === 'oob' ? physics.pos.y - BALL_RADIUS : hSurf.height) + 0.07;
    bounceRing.visible = true;
    bounceRing.position.set(trace.hitPoint.x, hy, trace.hitPoint.z);
    bounceRing.material.color.copy(color);
  } else {
    bounceRing.visible = false;
  }

  const tipSurf = hole.surfaceAt(trace.tip.x, trace.tip.z);
  const tipY = (tipSurf.type === 'water' || tipSurf.type === 'oob' ? physics.pos.y - BALL_RADIUS : tipSurf.height) + 0.09;
  aimArrow.position.set(trace.tip.x, tipY, trace.tip.z);
  aimArrow.rotation.set(0, Math.atan2(trace.endDir.x, trace.endDir.z), 0);
  aimArrow.rotateX(Math.PI / 2);
  aimArrow.material.color.copy(color);

  const ballGroundY = physics.pos.y - BALL_RADIUS + 0.03;
  powerRing.position.set(physics.pos.x, ballGroundY, physics.pos.z);
  powerRing.scale.setScalar(1 + aimPower * 0.45);
  powerRing.material.color.copy(color);

  // Rear pull-back handle behind the ball
  const pullLen = 0.35 + aimPower * 1.45;
  const backX = physics.pos.x - aimDir.x * pullLen;
  const backZ = physics.pos.z - aimDir.z * pullLen;
  pullLine.position.set((physics.pos.x + backX) / 2, ballGroundY + 0.03, (physics.pos.z + backZ) / 2);
  pullLine.scale.set(1, 1, pullLen);
  pullLine.rotation.y = Math.atan2(aimDir.x, aimDir.z);
  pullLine.material.color.copy(color);

  pullKnob.position.set(backX, ballGroundY + 0.06, backZ);
  pullKnob.material.color.copy(color);
}

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

function canStartAim() {
  const ballSpeed = Math.hypot(physics.vel.x, physics.vel.z);
  return (!physics.moving || ballSpeed < 0.32) && !physics.sunk && !splashTimer;
}

function beginAim(x, y, maxDrag) {
  if (overviewMode) setOverviewMode(false);
  physics.vel.x = 0;
  physics.vel.z = 0;
  physics.moving = false;
  isAiming = true;
  aimPower = 0;
  maxDragPixels = maxDrag;
  dragStart.x = x;
  dragStart.y = y;
  container.classList.add('aiming');
  updateAimVisual();
}

function beginOrbit(x, y) {
  isOrbiting = true;
  lastPointer.x = x;
  lastPointer.y = y;
  container.classList.add('orbiting');
}

function endOrbit() {
  isOrbiting = false;
  container.classList.remove('orbiting');
}

function orbitCamera(dx, dy) {
  camYaw -= dx * 0.0075;
  camPitch = Math.max(MIN_CAM_PITCH, Math.min(MAX_CAM_PITCH, camPitch + dy * 0.006));
}

function setCamDist(dist) {
  camDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, dist));
}

// ---------------- Touch Controls ----------------
function readTwoFingers() {
  const [a, b] = [...touches.values()];
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

function onTouchDown(e) {
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (touches.size === 1) {
    if (canStartAim()) {
      pendingTouchAim = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else {
      beginOrbit(e.clientX, e.clientY);
    }
    return;
  }

  // A second finger always means the camera, and drops any shot being aimed
  pendingTouchAim = null;
  if (isAiming) cancelAim();
  endOrbit();
  touchGesture = touches.size === 2 ? readTwoFingers() : null;
}

function onTouchMove(e) {
  const touch = touches.get(e.pointerId);
  if (!touch) return;
  touch.x = e.clientX;
  touch.y = e.clientY;

  if (touchGesture && touches.size === 2) {
    const next = readTwoFingers();
    orbitCamera(next.x - touchGesture.x, next.y - touchGesture.y);
    const twist = next.angle - touchGesture.angle;
    camYaw += Math.atan2(Math.sin(twist), Math.cos(twist));
    setCamDist(camDist * (touchGesture.dist / next.dist));
    touchGesture = next;
    return;
  }

  if (pendingTouchAim?.id === e.pointerId) {
    const { x, y } = pendingTouchAim;
    if (Math.hypot(e.clientX - x, e.clientY - y) < MIN_DRAG_PIXELS) return;
    pendingTouchAim = null;
    if (gameState !== 'playing' || !canStartAim()) return;
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    beginAim(x, y, Math.max(130, Math.min(MAX_DRAG_PIXELS, shortSide * 0.42)));
  }

  if (isAiming) {
    updateDragAimFromScreen(e.clientX, e.clientY);
  } else if (isOrbiting) {
    orbitCamera(e.clientX - lastPointer.x, e.clientY - lastPointer.y);
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
  }
}

// After a two-finger move, the finger left on the glass does nothing until it lifts too,
// so letting go of the camera can never fire a shot
function onTouchEnd(e, cancelled) {
  if (!touches.delete(e.pointerId)) return;
  touchGesture = null;
  pendingTouchAim = null;
  endOrbit();
  if (isAiming) {
    if (cancelled) cancelAim();
    else releaseShot();
  }
}

// Safari's own pinch and twist: older iPhones zoom the page with them, and on a Mac's trackpad they
// are the only way to feel two fingers turn. With fingers on the glass the touch code does the work
let trackpadGesture = null; // { scale, rotation } at the last step
renderer.domElement.addEventListener('gesturestart', (e) => {
  e.preventDefault();
  trackpadGesture = { scale: 1, rotation: 0 };
});
renderer.domElement.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (!trackpadGesture || touches.size > 0 || isTouchDevice || gameState !== 'playing' || isAiming) return;
  setCamDist(camDist * (trackpadGesture.scale / e.scale));
  camYaw += THREE.MathUtils.degToRad(e.rotation - trackpadGesture.rotation);
  trackpadGesture = { scale: e.scale, rotation: e.rotation };
});
renderer.domElement.addEventListener('gestureend', (e) => {
  e.preventDefault();
  trackpadGesture = null;
});

// ---------------- Mouse & Trackpad Controls ----------------
// A drag from the ball aims, and a drag from anywhere else turns the view
const BALL_GRAB_PIXELS = 80;
const ballOnScreen = new THREE.Vector3();

function isNearBall(x, y) {
  ballOnScreen.set(physics.pos.x, physics.pos.y, physics.pos.z).project(camera);
  const ballX = ((ballOnScreen.x + 1) / 2) * window.innerWidth;
  const ballY = ((1 - ballOnScreen.y) / 2) * window.innerHeight;
  return Math.hypot(x - ballX, y - ballY) < BALL_GRAB_PIXELS;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (gameState !== 'playing') return;
  sound.init();

  if (e.pointerType === 'touch') {
    onTouchDown(e);
    return;
  }

  // So letting go outside the window still counts
  renderer.domElement.setPointerCapture(e.pointerId);
  const isPlainLeft = e.button === 0 && !e.shiftKey && !e.ctrlKey;
  if (isPlainLeft && canStartAim() && isNearBall(e.clientX, e.clientY)) {
    // Full power has to fit between the ball and the bottom of a low window
    beginAim(e.clientX, e.clientY, Math.max(130, Math.min(MAX_DRAG_PIXELS, window.innerHeight * 0.25)));
  } else {
    e.preventDefault(); // The middle button would start the browser's own scrolling
    beginOrbit(e.clientX, e.clientY);
  }
});

function updateDragAimFromScreen(clientX, clientY) {
  const pullDown = clientY - dragStart.y;
  const pullRight = clientX - dragStart.x;
  const pixelDist = Math.hypot(pullDown, pullRight);

  if (pixelDist < MIN_DRAG_PIXELS) {
    aimPower = 0;
    updateAimVisual();
    return;
  }

  // Map 2D screen drag cleanly onto the camera's ground-plane forward & right vectors
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);

  // Dragging down shoots forward; dragging left shoots right (natural slingshot!)
  const dirX = fwdX * pullDown - rightX * pullRight;
  const dirZ = fwdZ * pullDown - rightZ * pullRight;
  const len = Math.hypot(dirX, dirZ);

  if (len > 1e-5) {
    aimDir.x = dirX / len;
    aimDir.z = dirZ / len;
    aimPower = Math.min(1, (pixelDist - MIN_DRAG_PIXELS) / (maxDragPixels - MIN_DRAG_PIXELS));
  } else {
    aimPower = 0;
  }
  updateAimVisual();
}

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    onTouchMove(e);
    return;
  }
  // A second button pressed during a drag arrives as a move
  if (isAiming && e.buttons & 2) cancelAim();
  if (isAiming) {
    updateDragAimFromScreen(e.clientX, e.clientY);
  } else if (isOrbiting) {
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    orbitCamera(dx, dy);
  } else {
    const canGrab = gameState === 'playing' && e.target === renderer.domElement && canStartAim();
    container.classList.toggle('on-ball', canGrab && isNearBall(e.clientX, e.clientY));
  }
});

function releaseShot() {
  const shotPower = aimPower;
  const shotDirX = aimDir.x;
  const shotDirZ = aimDir.z;
  cancelAim();

  if (shotPower >= MIN_AIM_POWER && !physics.moving && !physics.sunk && gameState === 'playing') {
    // Gentle ease-in curve on low power for surgical short putts, full punch at 100%!
    const curvedPower = Math.pow(shotPower, 1.15);
    const speed = 0.9 + curvedPower * (MAX_SHOT_SPEED - 0.9);
    banked = false;
    holeClock.start();
    ghostRecorder.begin(physics.pos);
    physics.shoot(shotDirX, shotDirZ, speed);
    ghostRecorder.sample(physics.pos, true);
    if (partySession) {
      strokes = partySession.recordShotStart();
      partyShotActive = true;
    } else {
      strokes = Math.min(MAX_HOLE_STROKES, strokes + 1);
      if (gameMode === 'daily') ui.setStreak(recordDailyPlay(dailyInfo.date).count);
    }
    sound.playPutt(shotPower);
    haptics.putt(shotPower, sound.muted);
    updateHud();
  }
}

window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') {
    onTouchEnd(e, false);
    return;
  }
  if (isAiming) releaseShot();
  if (isOrbiting) endOrbit();
});

window.addEventListener('pointercancel', (e) => {
  if (e.pointerType === 'touch') {
    onTouchEnd(e, true);
    return;
  }
  cancelAim();
  endOrbit();
});

window.addEventListener('blur', () => {
  touches.clear();
  touchGesture = null;
  pendingTouchAim = null;
  for (const code in keys) keys[code] = false; // The key is let go somewhere else
  cancelAim();
  endOrbit();
});

// Phones keep a page's music going behind a locked screen or another app
if (isTouchDevice) {
  document.addEventListener('visibilitychange', () => sound.setBackgrounded(document.hidden));
}

// Two fingers on a trackpad arrive as a wheel: sideways turns the view, up and down zooms like a
// mouse wheel does, and a pinch comes with ctrlKey set
const WHEEL_PAUSE_MS = 160;
const wheelMove = { at: 0, x: 0, y: 0 };

renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault(); // Or a pinch zooms the page, and a swipe goes back to the last one
    if (gameState !== 'playing' || isAiming) return;
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1; // Firefox counts a mouse wheel in lines
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (e.ctrlKey) {
      setCamDist(camDist * Math.exp(Math.max(-30, Math.min(30, dy)) * 0.01));
      return;
    }
    // Fingers never move perfectly straight, so one swipe does the one thing it's mostly doing
    if (e.timeStamp - wheelMove.at > WHEEL_PAUSE_MS) wheelMove.x = wheelMove.y = 0;
    wheelMove.at = e.timeStamp;
    wheelMove.x += Math.abs(dx);
    wheelMove.y += Math.abs(dy);
    if (wheelMove.x > wheelMove.y) orbitCamera(-dx, 0);
    else setCamDist(camDist + dy * 0.006);
  },
  { passive: false }
);

const keys = {};
window.addEventListener('keydown', (e) => {
  const activeTag = document.activeElement?.tagName;
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
    return;
  }
  // A Mac never says when a key pressed together with Cmd is let go
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  keys[e.code] = true;
  if (e.code === 'Escape') {
    if (isAiming) cancelAim();
    if (overviewMode) setOverviewMode(false);
    pendingLeaveTarget = null;
    ui.showConfirmLeave(false);
    ui.hideLeaderboard();
  }
  if (e.code === 'KeyH' && ['playing', 'scorecard', 'map'].includes(gameState)) {
    uiActions.onRequestMenu();
  }
  if (e.code === 'KeyL') {
    openLeaderboardModal(gameMode);
  }
  if (e.code === 'KeyR' && gameState === 'playing' && !physics.sunk && !splashTimer) {
    uiActions.onResetBall();
  }
  if (e.code === 'KeyC' && gameState === 'playing') {
    uiActions.onResetCam();
  }
  if (e.code === 'KeyV' && gameState === 'playing') {
    uiActions.onToggleOverview();
  }
  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    document.getElementById('icon-sound-on').classList.toggle('hidden', muted);
    document.getElementById('icon-sound-off').classList.toggle('hidden', !muted);
  }
  if ((e.code === 'Space' || e.code === 'Enter') && gameState === 'holeComplete') {
    e.preventDefault(); // Or the same key press goes on to the next screen's button
    document.getElementById('btn-next-hole').click();
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function handleResize() {
  applyViewport();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);
// Some phones report the old size at the moment they rotate
window.addEventListener('orientationchange', () => setTimeout(handleResize, 300));

// On phones that still can't keep up, step the resolution down until the game runs smoothly.
// The limit is under 30 because iPhones in Low Power Mode hold every page at 30
const slowFrames = { time: 0, count: 0 };
function easeResolutionIfSlow(frameTime) {
  if (!isTouchDevice || frameTime > 0.5) return; // Ignore the gap after a tab switch
  slowFrames.time += frameTime;
  slowFrames.count += 1;
  if (slowFrames.time < 2.5) return;
  const averageFps = slowFrames.count / slowFrames.time;
  slowFrames.time = 0;
  slowFrames.count = 0;
  const ratio = renderer.getPixelRatio();
  if (averageFps < 28 && ratio > 1) renderer.setPixelRatio(Math.max(1, ratio - 0.25));
}

// ---------------- Main Animation Loop ----------------
const clock = new THREE.Clock();
let elapsed = 0;
const rollAxis = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const frameTime = clock.getDelta();
  if (gameState === 'map') return; // It covers the course
  const dt = Math.min(frameTime, 0.05);
  easeResolutionIfSlow(frameTime);
  elapsed += dt;

  // Update environment clouds, active hole animations (stream, windmill, flags), and particles
  environment.update(dt);
  scenery.update(dt, camera);
  if (activeHoleMesh) activeHoleMesh.update(dt, elapsed);
  particles.update(dt);

  const hole = holes[currentHoleIdx];

  // Keyboard camera orbit
  if (gameState === 'playing') {
    if (keys['KeyA'] || keys['ArrowLeft']) camYaw += 1.65 * dt;
    if (keys['KeyD'] || keys['ArrowRight']) camYaw -= 1.65 * dt;
    if (keys['KeyW'] || keys['ArrowUp']) camPitch = Math.min(1.18, camPitch + 1.1 * dt);
    if (keys['KeyS'] || keys['ArrowDown']) camPitch = Math.max(0.22, camPitch - 1.1 * dt);

    const prevX = physics.pos.x;
    const prevZ = physics.pos.z;
    const waiting = isAiming || splashTimer;
    if (physics.moving && !waiting) holeClock.roll(Math.min(dt, 0.04)); // The most a physics step takes
    const events = waiting
      ? { bounced: false, bounceSpeed: 0, bounceMat: 'wood', sunk: false, water: false, oob: false }
      : physics.step(hole, dt);

    // Visual ball position + physical rolling rotation
    ballGroup.position.set(physics.pos.x, physics.pos.y, physics.pos.z);
    if (physics.moving) {
      ghostRecorder.sample(physics.pos);
    }
    ghostPlayer.update();

    const moveX = physics.pos.x - prevX;
    const moveZ = physics.pos.z - prevZ;
    const moveDist = Math.hypot(moveX, moveZ);
    if (moveDist > 1e-5) {
      rollAxis.set(moveZ / moveDist, 0, -moveX / moveDist);
      ballGroup.rotateOnWorldAxis(rollAxis, moveDist / BALL_RADIUS);
    }

    // Smoothly lift flagstick when ball gets near the cup
    if (activeHoleMesh && activeHoleMesh.flagGroup) {
      const distToCup = Math.hypot(physics.pos.x - hole.cup.x, physics.pos.z - hole.cup.z);
      const cupY = hole.surfaceAt(hole.cup.x, hole.cup.z).height;
      const desiredLift = distToCup < 1.85 ? 1.15 : 0;
      activeHoleMesh.flagGroup.position.y +=
        (cupY + desiredLift - activeHoleMesh.flagGroup.position.y) * Math.min(1, dt * 8);
    }

    // Handle physics events
    if (events.bounced) {
      sound.playBounce(events.bounceSpeed, events.bounceMat);
      haptics.bounce(events.bounceSpeed, sound.muted);
      if (events.bounceSpeed > 0.8) banked = true;
    }

    if (events.landed) {
      sound.playBounce(events.bounceSpeed, 'wood');
      haptics.bounce(events.bounceSpeed, sound.muted);
    }
    if (events.tunnel) sound.playTunnel(Boolean(physics.tunnel));

    if (events.water || events.oob) {
      haptics.splash(sound.muted);
      loseBall(hole, events.water);
    }

    if (events.sunk) {
      sound.playCupDrop(strokes, hole.par);
      haptics.cupDrop(strokes === 1 || strokes <= hole.par - 1, sound.muted);
      celebrations.play(looks.look.celebration, physics.pos);
      if (partySession) {
        partyShotActive = false;
        ui.showCheer(
          cheerFor({
            strokes,
            par: hole.par,
            distance: Math.hypot(physics.lastSafe.x - hole.cup.x, physics.lastSafe.z - hole.cup.z),
            banked,
          })
        );
        updateHud();
        clearTimeout(partyTurnTimer);
        partyTurnTimer = setTimeout(() => {
          partyTurnTimer = null;
          handlePartyTurnResult(partySession.completeSink());
        }, 950);
      } else {
        scores[currentHoleIdx] = strokes;
        if (!(everyHoleOpen && gameMode === 'map')) {
          playerStats.recordHole({ strokes, par: hole.par });
        }
        const recordedFrames = ghostRecorder.finish({
          x: hole.cup.x,
          y: physics.pos.y,
          z: hole.cup.z,
        });
        roundSaver?.addHole(hole.id, strokes, recordedFrames);
        const { openedId, completesMap } = progress.finish(hole.id, strokes);
        openedHoleId = openedId;
        completedMap = completesMap && gameMode === 'map';
        ui.showCheer(
          cheerFor({
            strokes,
            par: hole.par,
            distance: Math.hypot(physics.lastSafe.x - hole.cup.x, physics.lastSafe.z - hole.cup.z),
            banked,
          })
        );
        const holePts = calculateHolePoints(strokes, hole.par);
        if (!(everyHoleOpen && gameMode === 'map')) {
          saveLocalPbGhost(hole.id, {
            strokes,
            points: holePts,
            durationMs: recordedFrames[recordedFrames.length - 1][0],
            keyframes: recordedFrames,
          });
        }
        prepareHoleShare(hole, strokes, recordedFrames);
        if (holeShare.ghost.beat) uploadHoleShare({ byPlayer: false });
        lastRecord = null;
        if (isMapHole(hole.id) && !everyHoleOpen) saveRecord(hole, strokes, recordedFrames);
        updateHud();
        gameState = 'holeComplete';
        setTimeout(() => {
          if (gameState === 'holeComplete') {
            ui.showHoleComplete(hole, strokes, findNextUnplayedHole(currentHoleIdx) === -1, {
              shareText: holeShare.text,
              rival: activeChallenge?.nickname,
              rivalStrokes: challengeStrokesOn(hole),
              onMap: gameMode === 'map' ? mapButtonLabel() : null,
              isBonus: gameMode === 'map' && !progress.isOnPath(hole.id),
              rollMs: isMapHole(hole.id) ? holeClock.ms : null,
              rivalMs: activeChallenge?.durationMs,
              nickname: playerNickname,
            });
            ui.setHoleRecords(lastRecord && (lastRecord.result || { loading: true }));
          }
        }, 950);
      }
    } else if (partySession && partyShotActive && !physics.moving && !physics.sunk && !splashTimer) {
      partyShotActive = false;
      handlePartyTurnResult(partySession.completeShotRest(physics.pos.x, physics.pos.z));
    }

    // Smooth scenic camera follow (or top-down hole overview when toggled via V / HUD button)
    if (overviewMode) {
      camTarget.lerp(overviewCenter, Math.min(1, dt * 7.5));
      camDesiredPos.set(overviewCenter.x, overviewCenter.y + overviewHeight, overviewCenter.z + 1.4);
      camera.position.lerp(camDesiredPos, Math.min(1, dt * 7.5));
      camera.lookAt(camTarget);
    } else {
      const fwdX = -Math.sin(camYaw);
      const fwdZ = -Math.cos(camYaw);
      const desiredTarget = new THREE.Vector3(
        physics.pos.x + fwdX * 1.8,
        physics.pos.y + 0.9,
        physics.pos.z + fwdZ * 1.8
      );
      camTarget.lerp(desiredTarget, Math.min(1, dt * 7.5));
      const horiz = Math.cos(camPitch) * camDist;
      const vert = Math.sin(camPitch) * camDist;
      camDesiredPos.set(
        physics.pos.x + Math.sin(camYaw) * horiz,
        physics.pos.y + 0.65 + vert,
        physics.pos.z + Math.cos(camYaw) * horiz
      );
      camera.position.lerp(camDesiredPos, Math.min(1, dt * 8.5));
      camera.lookAt(camTarget);
    }

    // Smoothly fade any windmill tower(s) sitting between the camera and the ball!
    if (activeHoleMesh) {
      const fadeGroups = activeHoleMesh.windmillFades
        ? activeHoleMesh.windmillFades
        : hole.windmill && activeHoleMesh.fadeMeshes
        ? [{ centerZ: hole.windmill.z - 1.22, fadeMeshes: activeHoleMesh.fadeMeshes }]
        : [];
      for (const fg of fadeGroups) {
        const ballPastWm = physics.pos.z < fg.centerZ + 0.2;
        const camInFront = camera.position.z > fg.centerZ - 0.6;
        const targetOpacity = ballPastWm && camInFront ? 0.22 : 1.0;
        for (const mat of fg.fadeMeshes) {
          mat.opacity += (targetOpacity - mat.opacity) * Math.min(1, dt * 10);
          const shouldBeTransparent = mat.opacity < 0.98;
          if (mat.transparent !== shouldBeTransparent) {
            mat.transparent = shouldBeTransparent;
            mat.depthWrite = !shouldBeTransparent;
            mat.needsUpdate = true;
          }
        }
      }
    }
  } else if (lookPicker.isOpen) {
    lookPicker.update(dt, elapsed);
  } else if (gameState === 'title') {
    // Cinematic slow alpine fly-around on title screen showing snow-capped peaks & sky
    const a = elapsed * 0.2;
    camera.position.set(Math.sin(a) * 14.5, 4.4 + Math.sin(elapsed * 0.5) * 0.4, Math.cos(a) * 14.5);
    camera.lookAt(0, 2.2, -3.0);
  } else {
    // Gentle celebratory orbit around the cup during Hole Complete / Scorecard
    const a = camYaw + dt * 0.35;
    camYaw = a;
    const cupY = hole.surfaceAt(hole.cup.x, hole.cup.z).height;
    camTarget.lerp(new THREE.Vector3(hole.cup.x, cupY + 0.4, hole.cup.z), Math.min(1, dt * 5));
    camera.position.set(
      camTarget.x + Math.sin(camYaw) * 6.2,
      camTarget.y + 3.4,
      camTarget.z + Math.cos(camYaw) * 6.2
    );
    camera.lookAt(camTarget);
    physics.step(hole, dt);
    ballGroup.position.set(physics.pos.x, physics.pos.y, physics.pos.z);
  }

  looks.update(dt, physics.pos, physics.moving && ballGroup.visible);
  ghostPlayer.updateLook(dt);
  celebrations.update(dt);

  renderer.render(scene, camera);
}

animate();
