// Test versions live at <branch>-cokegolf.<account>.workers.dev; the live game has no branch in front
export function isTestVersion(hostname) {
  return /^.+-cokegolf\./.test(hostname) || hostname === 'localhost';
}

// Opens every hole on the map, for looking around: ?open=all, in test versions only. What's played on
// the map then isn't saved, so nobody ends up with stars or holes they didn't earn
export const everyHoleOpen =
  isTestVersion(window.location.hostname) &&
  new URLSearchParams(window.location.search).get('open') === 'all';
