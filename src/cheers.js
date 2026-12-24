const LONG_PUTT = 5.5; // Course units; most fairways are about 16 long

const BY_SCORE = {
  ace: ['Hole in one!', 'Straight in!'],
  eagle: ['Unreal!', 'What a shot!'],
  birdie: ['Great putt!', 'Beautiful!'],
  par: ['Nicely done!', 'Right on par!'],
  bogey: ['So close to par!', 'You got it!'],
  over: ['You stuck with it!', 'Never gave up!'],
};

function scoreKind(strokes, par) {
  if (strokes === 1) return 'ace';
  const diff = strokes - par;
  if (diff <= -2) return 'eagle';
  return { '-1': 'birdie', 0: 'par', 1: 'bogey' }[diff] ?? 'over';
}

// What to call out as the ball drops. A putt that was special in itself beats the score, except for a
// hole in one. distance is how far away the last shot was played, banked if it came in off a wall
export function cheerFor({ strokes, par, distance, banked }) {
  const kind = scoreKind(strokes, par);
  let lines = BY_SCORE[kind];
  if (kind !== 'ace' && distance >= LONG_PUTT) lines = ['From way out there!', 'What a long putt!'];
  else if (kind !== 'ace' && banked) lines = ['Off the wall and in!', 'Lovely bank shot!'];
  return lines[Math.floor(Math.random() * lines.length)];
}
