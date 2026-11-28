// Build smoke check:
//  - audio files in dist/ only when src/audio/audioManifest.ts declares them
//  - no storage APIs anywhere in the bundle
//  - no network APIs in the game's own code (src/ and dist/index.html); third-party
//    PixiJS code in the bundle is allowed to mention fetch (it is never called for the game)
//  - every art or video file declared by src/render/assetManifest.ts exists in dist/, or is marked as a placeholder fallback
//  - font files (.woff) are allowed only under fonts/ and must be at most 150 KB
//  - dist/ has no biggerfiles/ folder, no Path_through_dark_forest_*.png reference image,
//    no image over 1 MB and no video over 5 MB
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname, posix } from 'node:path';

const DIST = process.env.CHECK_DIST || 'dist';
const SRC = 'src';
const MANIFEST = join('src', 'render', 'assetManifest.ts');
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.flac', '.opus', '.weba', '.webm', '.mid', '.midi']);
const AUDIO_MANIFEST_FILE = join('src', 'audio', 'audioManifest.ts');
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'];
const VIDEO_EXT = ['mp4'];
const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_VIDEO_BYTES = 5 * 1024 * 1024;
const FONT_EXT = ['woff', 'woff2'];
const MAX_FONT_BYTES = 150 * 1024;
const REFERENCE_IMAGE_RE = /^Path_through_dark_forest_.*\.png$/i;
const TEXT_EXT = new Set(['.js', '.mjs', '.html', '.css']);
const STORAGE_APIS = ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie'];
const NETWORK_APIS = ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource'];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function hasWord(text, word) {
  const escaped = word.replace(/\./g, '\\.');
  return new RegExp(`(?<![\\w$])${escaped}(?![\\w$])`).test(text);
}

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

if (!existsSync(DIST)) {
  console.error('check:build failed: dist/ not found. Run "npm run build" first.');
  process.exit(1);
}

const problems = [];

// Audio files the author declared in AUDIO_MANIFEST (comments ignored).
const declaredAudio = new Set();
if (existsSync(AUDIO_MANIFEST_FILE)) {
  const code = stripComments(readFileSync(AUDIO_MANIFEST_FILE, 'utf8'));
  for (const m of code.matchAll(/['"`]([^'"`\s]+)['"`]/g)) {
    if (AUDIO_EXT.has(extname(m[1]).toLowerCase())) declaredAudio.add(posix.normalize(m[1].replace(/^(\.\/|\/)+/, '')));
  }
}

// Dist: audio files and storage APIs.
for (const file of walk(DIST)) {
  const ext = extname(file).toLowerCase();
  const parts = file.split(/[\\/]/);
  const rel = parts.slice(1).join('/');
  const base = parts[parts.length - 1];
  if (AUDIO_EXT.has(ext) && !declaredAudio.has(rel)) problems.push(`audio file in dist not declared in AUDIO_MANIFEST: ${file}`);
  if (parts.slice(1, -1).includes('biggerfiles')) problems.push(`biggerfiles/ content in dist: ${file}`);
  if (REFERENCE_IMAGE_RE.test(base)) problems.push(`reference image in dist: ${file}`);
  const size = statSync(file).size;
  if (IMAGE_EXT.includes(ext.slice(1)) && size > MAX_IMAGE_BYTES) problems.push(`image over 1 MB in dist: ${file} (${size} bytes)`);
  if (VIDEO_EXT.includes(ext.slice(1)) && size > MAX_VIDEO_BYTES) problems.push(`video over 5 MB in dist: ${file} (${size} bytes)`);
  if (FONT_EXT.includes(ext.slice(1))) {
    if (!/^(assets|fonts)\/$/.test(rel.split('/')[0] + '/')) problems.push('font file outside fonts/ in dist: ' + file);
    if (size > MAX_FONT_BYTES) problems.push('font over 150 KB in dist: ' + file + ' (' + size + ' bytes)');
  }
  if (!TEXT_EXT.has(ext)) continue;
  const text = readFileSync(file, 'utf8');
  for (const word of STORAGE_APIS) {
    if (hasWord(text, word)) problems.push(`"${word}" found in ${file}`);
  }
}

// App code: network APIs (source files and the HTML entry).
const appFiles = [
  ...(existsSync(SRC) ? walk(SRC).filter((f) => ['.ts', '.js', '.mjs', '.css'].includes(extname(f))) : []),
  ...(existsSync(join(DIST, 'index.html')) ? [join(DIST, 'index.html')] : []),
];
for (const file of appFiles) {
  const text = stripComments(readFileSync(file, 'utf8'));
  for (const word of NETWORK_APIS) {
    if (hasWord(text, word)) problems.push(`network API "${word}" found in game code ${file}`);
  }
}

// Art manifest: declared files must exist in dist/ unless marked as placeholder fallback.
if (existsSync(MANIFEST)) {
  const lines = readFileSync(MANIFEST, 'utf8').split(/\r?\n/);
  // Matches `art: '<any path>'` or any quoted string ending in an image extension.
  const pathRe = new RegExp(
    `\\bart:\\s*['"\`]([^'"\`\\s]+)['"\`]|['"\`]([^'"\`\\s]+\\.(?:${[...IMAGE_EXT, ...VIDEO_EXT].join('|')}))['"\`]`,
    'gi',
  );
  const distFiles = new Set(walk(DIST).map((f) => f.split(/[\\/]/).join('/')));
  let declared = 0;
  lines.forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const m of line.matchAll(pathRe)) {
      declared++;
      const artPath = m[1] ?? m[2];
      const rel = posix.normalize(artPath.replace(/^(\.\/|\/)+/, '').replace(/^(\.\.\/)+/, ''));
      const exists = [rel, rel.replace(/^public\//, '')].some((r) => distFiles.has(`${DIST.split(/[\\/]/).join('/')}/${r}`));
      // Fallback marker: a "placeholder-fallback" comment on the same line or the line before.
      const near = [lines[i - 1], line].join(' ');
      if (!exists && !/placeholder-fallback/i.test(near)) {
        problems.push(`art file declared in manifest is missing from dist and not marked placeholder-fallback: ${artPath} (${MANIFEST}:${i + 1})`);
      }
    }
  });
  console.log(`art manifest: ${declared} declared file(s) checked.`);
} else {
  console.log('art manifest not found yet; skipping art file check.');
}

if (problems.length) {
  console.error('check:build failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log('check:build passed.');
