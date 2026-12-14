// The parts of the weekly link fix that don't call Claude: which files hold a
// dead URL, whether a proposed replacement is acceptable, and applying it.
// Kept separate so tests/link-fix.test.mjs can cover them without the API.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

const EXTS = new Set(['.astro', '.md', '.mdx', '.ts', '.js', '.mjs', '.yaml', '.yml', '.json']);

const walk = (dir) => {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries.flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : EXTS.has(extname(p)) ? [p] : [];
  });
};

// Matches the URL only where it ends: before a quote, bracket, space, comma,
// fragment, or a sentence-ending period. So https://x/a doesn't match inside
// https://x/a-2 or https://x/a/b.
export const urlPattern = (url) =>
  new RegExp(`${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s)"'\`>\\],;#]|\\.(?:\\s|$))`, 'g');

// Only files under src/ are ever edited.
export const isEditable = (file) => {
  const n = normalize(file);
  return n.startsWith(`src${sep}`) && !n.split(sep).includes('..');
};

// Files under root (default src/) that contain the URL as a whole URL.
export const filesWithUrl = (url, root = 'src') =>
  walk(root).filter((f) => isEditable(f) && urlPattern(url).test(readFileSync(f, 'utf-8')));

// A replacement must be a different https URL that answers 2xx (after redirects).
export const checkReplacement = async (oldUrl, newUrl, fetchImpl = fetch) => {
  let parsed;
  try {
    parsed = new URL(newUrl);
  } catch {
    return { ok: false, why: 'not a URL' };
  }
  if (parsed.protocol !== 'https:') return { ok: false, why: 'not https' };
  if (parsed.username || parsed.password) return { ok: false, why: 'has credentials' };
  if (newUrl === oldUrl) return { ok: false, why: 'same as the dead URL' };
  if (/[\s"'<>`]/.test(newUrl)) return { ok: false, why: 'has characters that would break markup' };
  try {
    const res = await fetchImpl(newUrl, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
    if (!res.ok) return { ok: false, why: `answered ${res.status}` };
  } catch (e) {
    return { ok: false, why: `unreachable (${e.name})` };
  }
  return { ok: true };
};

// Replaces every whole occurrence of oldUrl with newUrl in the given files.
// Returns the files that changed.
export const applyReplacement = (oldUrl, newUrl, files) =>
  files.filter((f) => {
    if (!isEditable(f)) throw new Error(`refusing to edit ${f}: outside src/`);
    const before = readFileSync(f, 'utf-8');
    const after = before.replace(urlPattern(oldUrl), () => newUrl);
    if (after === before) return false;
    writeFileSync(f, after);
    return true;
  });

// Markdown for the PR body and the job summary.
export const summarize = (fixed, unresolved) => {
  const lines = [];
  if (fixed.length) {
    lines.push('### Replaced', '');
    for (const f of fixed) {
      lines.push(`- ${f.old} (${f.status})`, `  - now: ${f.new}`, `  - why: ${f.reason}`, `  - in: ${f.files.join(', ')}`);
    }
    lines.push('');
  }
  if (unresolved.length) {
    lines.push('### Left for you', '');
    for (const u of unresolved) lines.push(`- ${u.url} (${u.status}): ${u.why}`);
    lines.push('');
  }
  return lines.join('\n');
};
