import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('Express serves public browse routes without MongoDB', { timeout: 8000 }, async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'mymovies-guest-'));
  const serverPath = fileURLToPath(new URL('../src/index.js', import.meta.url));
  const child = spawn(process.execPath, [serverPath], {
    cwd,
    env: { PORT: '0', NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const closed = once(child, 'exit');
  t.after(async () => {
    child.kill();
    await closed;
    await rm(cwd, { recursive: true, force: true });
  });

  const port = await new Promise((resolve, reject) => {
    let stdout = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      const match = stdout.match(/Server running on port (\d+)/);
      if (match) resolve(Number(match[1]));
    });
    child.once('error', reject);
    child.once('exit', () => reject(new Error('Server exited before listening.')));
  });
  const base = `http://127.0.0.1:${port}`;

  const health = await fetch(`${base}/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });

  const invalid = await fetch(`${base}/movies/browse?section=other`);
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { message: 'Unknown movie collection.' });

  const noKey = await fetch(`${base}/movies/browse?section=trending`);
  assert.equal(noKey.status, 503);
  assert.deepEqual(await noKey.json(), { message: 'Movie data is currently unavailable.' });

  const noDb = await fetch(`${base}/reviews/42/community`);
  assert.equal(noDb.status, 503);
  assert.deepEqual(await noDb.json(), { message: 'Account features are temporarily unavailable.' });
});
