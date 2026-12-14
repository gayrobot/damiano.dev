// The non-Claude half of the weekly link fix: finding files, vetting a
// proposed URL, and applying it. No network and no API calls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyReplacement, checkReplacement, filesWithUrl, isEditable, summarize } from '../scripts/lib/link-fix.mjs';

const DEAD = 'https://example.com/old-post';
const NEW = 'https://example.com/blog/old-post';
const answering = (status) => async () => ({ ok: status >= 200 && status < 300, status });

test('only files under src/ are editable', () => {
  assert.ok(isEditable('src/content/projects/a.md'));
  assert.ok(!isEditable('.github/workflows/ci.yml'));
  assert.ok(!isEditable('src/../package.json'));
  assert.ok(!isEditable('scripts/check-links.mjs'));
});

test('replacement must be a different, working https URL', async () => {
  assert.deepEqual(await checkReplacement(DEAD, NEW, answering(200)), { ok: true });
  assert.equal((await checkReplacement(DEAD, 'http://example.com/x', answering(200))).why, 'not https');
  assert.equal((await checkReplacement(DEAD, DEAD, answering(200))).why, 'same as the dead URL');
  assert.equal((await checkReplacement(DEAD, 'not a url', answering(200))).why, 'not a URL');
  assert.equal((await checkReplacement(DEAD, 'https://u:p@example.com/', answering(200))).why, 'has credentials');
  assert.match((await checkReplacement(DEAD, 'https://example.com/a"onclick', answering(200))).why, /break markup/);
  assert.equal((await checkReplacement(DEAD, NEW, answering(404))).why, 'answered 404');
  const throws = async () => {
    throw Object.assign(new Error('x'), { name: 'TimeoutError' });
  };
  assert.equal((await checkReplacement(DEAD, NEW, throws)).why, 'unreachable (TimeoutError)');
});

test('replaces whole URLs only, leaving longer URLs alone, leaving other files alone', () => {
  const cwd = process.cwd();
  const dir = mkdtempSync(join(tmpdir(), 'link-fix-'));
  try {
    process.chdir(dir);
    mkdirSync('src/content', { recursive: true });
    writeFileSync('src/content/a.md', `[one](${DEAD}) and [two](${DEAD})\n`);
    writeFileSync('src/content/b.md', 'no links here\n');
    writeFileSync('src/content/c.md', `[near miss](${DEAD}-2) and ${DEAD}/sub\n`);
    writeFileSync('src/content/d.ts', `href="${DEAD}#part" see ${DEAD}.\n`);
    const files = filesWithUrl(DEAD);
    assert.deepEqual(files.sort(), ['src/content/a.md', 'src/content/d.ts']);
    const changed = applyReplacement(DEAD, NEW, [...files, 'src/content/c.md']);
    assert.deepEqual(changed.sort(), ['src/content/a.md', 'src/content/d.ts']);
    assert.equal(readFileSync('src/content/a.md', 'utf-8'), `[one](${NEW}) and [two](${NEW})\n`);
    assert.equal(readFileSync('src/content/d.ts', 'utf-8'), `href="${NEW}#part" see ${NEW}.\n`);
    assert.equal(readFileSync('src/content/c.md', 'utf-8'), `[near miss](${DEAD}-2) and ${DEAD}/sub\n`);
    assert.throws(() => applyReplacement(DEAD, NEW, ['package.json']), /outside src/);
  } finally {
    process.chdir(cwd);
  }
});

test('summary lists replacements and what is left', () => {
  const md = summarize(
    [{ old: DEAD, status: 404, new: NEW, reason: 'Moved under /blog.', files: ['src/content/a.md'] }],
    [{ url: 'https://gone.example/', status: 410, why: 'Site shut down.' }],
  );
  assert.match(md, /### Replaced/);
  assert.match(md, new RegExp(`now: ${NEW}`));
  assert.match(md, /### Left for you/);
  assert.match(md, /Site shut down/);
  assert.equal(summarize([], []), '');
});
