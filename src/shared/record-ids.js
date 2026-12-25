// The public name of something that belongs to a secret key: anyone may see it, and nobody can get the key
// out of it. The game and the server both work it out, so it's written down only here
export async function publicId(secret) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}

// One per player and hole: the ID comes from the secret key on the player's device, so only that device
// can better it, and playing a hole again never adds a second line to the list
export function recordId(playerKey, holeId) {
  return publicId(`record:${playerKey}:${holeId}`);
}

// The player's line on a map's leaderboard
export function mapTotalId(playerKey, mapId) {
  return publicId(`map:${playerKey}:${mapId}`);
}
