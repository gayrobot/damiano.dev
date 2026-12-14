// Run after `npm run build` with: npm run test:build. Checks the built site
// still ships its security headers, and that nothing inline would be blocked
// by the CSP (script-src and style-src are 'self' only, with no hashes).
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const HEADERS = 'dist/_headers';

// The header lines under the `/*` rule, as { name: value }.
const rootRule = () => {
  const lines = readFileSync(HEADERS, 'utf-8').split('\n');
  const start = lines.findIndex((l) => l.trim() === '/*');
  assert.notEqual(start, -1, `${HEADERS} has no /* rule`);
  const rule = {};
  for (const line of lines.slice(start + 1)) {
    if (!/^\s+\S/.test(line)) break;
    const i = line.indexOf(':');
    rule[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return rule;
};

test('dist/_headers exists', () => {
  assert.ok(existsSync(HEADERS), `${HEADERS} is missing: is public/_headers still there?`);
});

test('every page gets the CSP', () => {
  const csp = rootRule()['content-security-policy'];
  assert.ok(csp, 'no Content-Security-Policy line under /*');
  for (const d of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "frame-ancestors 'none'"]) {
    assert.ok(csp.split(';').map((s) => s.trim()).includes(d), `CSP lacks ${d}`);
  }
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});

test('every page gets HSTS', () => {
  const hsts = rootRule()['strict-transport-security'];
  assert.ok(hsts, 'no Strict-Transport-Security line under /*');
  assert.match(hsts, /max-age=31536000/);
  assert.match(hsts, /includeSubDomains/);
});

test('no built page has inline script or style', () => {
  const html = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? html(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : []);
  const found = [];
  for (const file of html('dist')) {
    const src = readFileSync(file, 'utf-8');
    if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(src)) found.push(`${file}: inline <script>`);
    if (/<style[\s>]/i.test(src)) found.push(`${file}: inline <style>`);
    if (/\sstyle="/i.test(src)) found.push(`${file}: style attribute`);
    if (/\son[a-z]+="/i.test(src)) found.push(`${file}: inline event handler`);
  }
  assert.deepEqual(found, []);
});
