import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../../src/worker.js';

// The real server on an empty database in memory, set up by the real migrations
export function startServer() {
  const db = new DatabaseSync(':memory:');
  const folder = new URL('../../migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), 'utf8'));

  const statement = (sql, values = []) => ({
    isRead: /^\s*SELECT/i.test(sql),
    bind: (...next) => statement(sql, next),
    first: async () => db.prepare(sql).get(...values) ?? null,
    allNow: () => ({ results: db.prepare(sql).all(...values) }),
    runNow: () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  const DB = {
    prepare: (sql) => statement(sql),
    // All or nothing, with nothing else in between, as D1 does it
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map((s) => (s.isRead ? s.allNow() : s.runNow()));
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };

  async function call(method, path, body) {
    db.exec('DELETE FROM rate_limits'); // The tests are quicker than any player
    const request = new Request(`https://game.test${path}`, { method, body: body && JSON.stringify(body) });
    const response = await worker.fetch(request, { DB }, { waitUntil() {} });
    return { status: response.status, data: await response.json() };
  }
  return { db, get: (path) => call('GET', path), post: (path, body) => call('POST', path, body) };
}

export const playerKey = (letter) => letter.repeat(32);
