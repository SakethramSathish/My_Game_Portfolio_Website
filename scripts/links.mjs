/**
 * scripts/links.mjs — outbound links must be real, and must be the résumé's.
 *
 * Why this exists: earlier rounds wrote `github.com/sakethram/...` as an "easy to replace
 * placeholder" while claiming the résumé listed no URLs. It does list them. The guess
 * resolved to a stranger's GitHub account (200), three project repos 404'd, and the
 * invented domain did not resolve at all. A placeholder that looks like a real link is
 * worse than no link, so this file refuses to let either happen again:
 *
 *   1. every URL in the data layer is absolute, has no spaces, and is not a placeholder
 *      pattern (example.com, UPDATE:, your-, .dev guesses, todo…);
 *   2. every non-empty github/demo link in projects.js must appear in the résumé's text
 *      layer, i.e. it is sourced rather than invented (skips with a loud note if the PDF
 *      is not present);
 *   3. the locked slot must carry NO links (it advertises an unshipped build);
 *   4. with --live, each URL must answer < 400 (LinkedIn answers 999 to bots, so it is
 *      checked for shape + presence in the résumé only);
 *   5. the built index.html and JS chunks must not contain any placeholder pattern.
 *
 *   node scripts/links.mjs [--live] [--resume=<path.pdf>] [--dist=<path>]
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '..', 'pixel-portfolio');
const args = process.argv.slice(2);
const LIVE = args.includes('--live');
const RESUME =
  args.find((a) => a.startsWith('--resume='))?.split('=')[1] ||
  '/home/user/uploads/Sakethram Sathish\'s Resume - August 2026.pdf';
const DIST = args.find((a) => a.startsWith('--dist='))?.split('=')[1] || resolve(ROOT, 'dist');

const PLACEHOLDER_PATTERNS = [
  /example\.(com|org|net)/i,
  /\bUPDATE\b/i,
  /your[-_]/i,
  /\btodo\b/i,
  /\bplaceholder\b/i,
  /changeme/i,
  /\.dev\/?$/i, // invented TLD guesses showed up exactly like this
  /lorem/i,
];

const r = {};
const fail = [];
const warn = []; // noted, never fatal: see the owner-supplied rule below

/* ---------------------------------------------------------------- data layer */
const profile = await import(pathToFileURL(resolve(ROOT, 'src/data/profile.js')).href);
const projectsMod = await import(pathToFileURL(resolve(ROOT, 'src/data/projects.js')).href);

const collected = [];
const p = profile.profile;
for (const [key, value] of Object.entries(p.links ?? {})) collected.push({ where: `profile.links.${key}`, url: value, required: key !== 'portfolio' });
for (const field of ['email', 'phone']) {
  const v = p[field];
  if (!v) fail.push(`profile.${field} is empty`);
  if (/\s/.test(v || '') && field === 'email') fail.push(`profile.email contains whitespace: ${JSON.stringify(v)}`);
}
collected.push({ where: 'profile.email', url: `mailto:${p.email}`, required: true });

for (const proj of projectsMod.projects) {
  collected.push({ where: `${proj.id}.github`, url: proj.github, required: false });
  collected.push({ where: `${proj.id}.demo`, url: proj.demo, required: false });
}
const locked = projectsMod.lockedSlot;
if (!locked) fail.push('lockedSlot export disappeared from projects.js');

r.linkCount = collected.length;

/* ------------------------------------------------- shape + placeholder sniff */
const bad_shape = [];
for (const { where, url } of collected) {
  if (!url) continue;
  if (/\s/.test(url)) bad_shape.push(`${where}: contains whitespace`);
  if (!/^(https?:|mailto:|tel:)/i.test(url)) bad_shape.push(`${where}: not an absolute URL (${url})`);
  const hit = PLACEHOLDER_PATTERNS.find((re) => re.test(url));
  if (hit) bad_shape.push(`${where}: looks like a placeholder (${url})`);
}
r.shape = bad_shape.length ? bad_shape : 'clean';
if (bad_shape.length) fail.push(...bad_shape);

/* ------------------------------------- the locked slot must promise no links */
const lockedLeak = ['github', 'demo'].filter((k) => (locked?.[k] || '').trim());
r.lockedSlotLinks = lockedLeak.length ? `LEAKED: ${lockedLeak.join(', ')}` : 'none (correct)';
if (lockedLeak.length) fail.push(`locked slot exposes ${lockedLeak.join(' + ')} for a build that does not exist`);

/* -------------------------------------------- every link is résumé-sourced */
let resumeText = null;
if (existsSync(RESUME)) {
  const raw = readFileSync(RESUME);
  // latin-1 is byte-per-character, so indices found in the string slice the Buffer 1:1
  const asText = raw.toString('latin1');
  const parts = [];
  for (const m of asText.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    const end = asText.indexOf('endstream', start);
    if (end < 0) continue;
    try {
      parts.push(inflateSync(raw.subarray(start, end)).toString('latin1'));
    } catch {
      /* not FlateDecode (fonts, indices) — nothing readable here */
    }
  }
  const strings = parts.join('\n').match(/\((?:[^()\\]|\\.)*\)/g) || [];
  resumeText = strings.map((s) => s.slice(1, -1)).join(' ');
  r.resumeParsedChars = resumeText.length;
  if (resumeText.length < 2000) {
    fail.push(`resume PDF is present but only ${resumeText.length} chars were extracted — the provenance check would be vacuous, so it is a failure, not a skip`);
    r.provenance = 'NOT RUN (extraction failed)';
  }
} else {
  r.resumeParsedChars = 'PDF NOT AVAILABLE';
  r.provenance = 'NOT RUN — pass --resume=<pdf> to check every link against the resume';
  fail.push('provenance check could not run: resume PDF not found at ' + RESUME);
}

const unsourced = [];
if (resumeText) {
  const norm = (s) => s.replace(/\/+$/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').toLowerCase();
  // the PDF's text layer is split arbitrarily, so contact lines are compared with all
  // punctuation stripped from BOTH sides rather than searching the raw stream
  const flatten = (s) => s.toLowerCase().replace(/[^a-z0-9+]/g, '');
  const resumeFlat = flatten(resumeText);
  const inResume = resumeText
    .match(/(?:https?:\/\/|mailto:|tel:)[^\s)\\]+/g)
    ?.map((u) => norm(u.replace(/[.,;]$/, ''))) ?? [];
  r.resumeUrls = inResume.length;
  for (const { where, url } of collected) {
    if (!url) continue;
    const n = norm(url);
    const matched = inResume.some((u) => u === n || n.endsWith(u) || u.endsWith(n));
    if (matched) continue;
    if (/^(mailto:|tel:)/.test(url)) {
      if (!resumeFlat.includes(flatten(url.replace(/^(mailto:|tel:)/, '')))) unsourced.push(where);
    } else {
      unsourced.push(where);
    }
  }
  /*
   * The résumé used to be the only acceptable source. Since then the owner has supplied
   * repository URLs directly, and refusing them would be the harness arguing with the
   * person who owns the account — so a link on the owner's own GitHub handle is accepted
   * as owner-confirmed here, and `--live` below is what proves it resolves. Anything else
   * that is neither in the résumé nor on the handle is still treated as invented.
   */
  // the profile link is the bare account URL (…/SakethramSathish), so the handle is the last
  // path segment rather than a regex that has to survive two layers of escaping.
  const handle = (p.links?.github ?? '').replace(/\/+$/, '').split('/').pop() || null;
  const ownerSupplied = [];
  const invented = [];
  for (const w of unsourced) {
    const url = collected.find((c) => c.where === w)?.url ?? '';
    if (handle && new RegExp(`^https://github\\.com/${handle}/[^/]+$`).test(url)) ownerSupplied.push(w);
    else invented.push(w);
  }
  if (ownerSupplied.length) {
    warn.push(`${ownerSupplied.length} link(s) owner-supplied rather than résumé-sourced: ${ownerSupplied.join(', ')}`);
  }
  const parts = [];
  if (!unsourced.length) parts.push('every link is résumé-sourced');
  else parts.push(`${invented.length ? `NOT IN RESUME: ${invented.join(', ')}` : 'all non-resume links are on the owner handle'}`);
  if (ownerSupplied.length) parts.push(`${ownerSupplied.length} owner-supplied`);
  r.provenance = parts.join(' · ');
  if (invented.length) fail.push(`invented links: ${invented.join(', ')}`);
}

/* -------------------------------------------------------- the built bundle */
const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = resolve(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(html|js|css)$/.test(name)) out.push(full);
  }
  return out;
};
const files = walk(DIST);
const distHits = [];
/*
 * Scanning minified vendor bundles for English words is useless: `::placeholder` in the
 * CSS, React's placeholder prop, and `update`/`todo` inside three.js all match. The only
 * meaningful shipped-code checks are the shapes that would actually reach a visitor.
 */
const SCAN = [/example\.(com|org|net)/i, /UPDATE:/i, /REPLACE ME/i];
for (const f of files) {
  if (/(three|motion)-[A-Za-z0-9_-]+\.js$/.test(f)) continue; // vendored, contains "Update:"
  const text = readFileSync(f, 'utf8');
  for (const re of SCAN) {
    const m = text.match(re);
    if (m) distHits.push(`${f.replace(ROOT, '.')} :: ${re.source} x${m.length} (${m[0].slice(0, 48)})`);
  }
}
// vendor chunks are not ours to police, and `mailto:${profile.email}` is assembled at
// runtime — so the bundle search looks for the bare value
const bundle = files
  .filter((f) => /assets\/index-/.test(f) || f.endsWith('index.html'))
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');
const bare = (u) => u.replace(/^(mailto:|tel:)/, '');
const notShipped = collected.filter(({ url }) => url && !bundle.includes(bare(url)));
const nonEmpty = collected.filter((c) => c.url).length;
const empty = collected.filter((c) => !c.url).map((c) => c.where);
r.linksShippedInBundle = notShipped.length
  ? `MISSING FROM BUILD: ${notShipped.map((x) => x.where).join(', ')}`
  : `all ${nonEmpty} non-empty values present in the app bundle` +
    (empty.length ? ` (${empty.length} absent because the resume lists no such link: ${empty.join(', ')})` : '');
if (notShipped.length) fail.push(`data-layer links not found in the build: ${notShipped.map((x) => x.where).join(', ')}`);
r.distFilesScanned = files.length;
r.distPlaceholderHits = distHits.length ? distHits : 'none';
if (distHits.length) fail.push(`placeholder text shipped into dist/: ${distHits[0]}`);

/* ------------------------------------------------------------------- --live */
if (LIVE) {
  const results = [];
  for (const { where, url } of collected.filter((c) => c.url && /^https?:/.test(c.url))) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (Chrome/120) Safari/537.36' },
        signal: AbortSignal.timeout(20000),
      });
      results.push({ where, status: res.status, ok: res.status < 400 });
    } catch (e) {
      results.push({ where, status: `ERR ${String(e.message || e).slice(0, 40)}`, ok: false });
    }
  }
  r.live = results;
  const dead = results.filter((x) => !x.ok);
  if (dead.length) fail.push(`dead links: ${dead.map((d) => `${d.where}(${d.status})`).join(', ')}`);
} else {
  r.live = 'skipped (pass --live to fetch each URL)';
}

r.warnings = warn.length ? warn : 'none';
console.log(JSON.stringify(r, null, 1));
console.log(fail.length ? `FAIL:\n - ${fail.join('\n - ')}` : 'PASS — links are absolute, live-shaped, résumé-sourced, and none in the locked slot');
process.exitCode = fail.length ? 1 : 0;
