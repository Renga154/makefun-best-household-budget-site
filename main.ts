// A working best-site-01 entry (Node 22, standard library only): the site is this directory's app/ folder, plain
// static files a browser opens at app/index.html (ES modules, CSS, no build step), its content held in its own files:
// nothing it runs, styles or shows loads over the network. The program hands it in: it copies app/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the summary the judge reads (your screenshots, the
// first load's files and bytes, and your source), with the vendored make.fun library. Leave vendor/makefun-frontend.ts
// as it is: the scorer requires dossier.json to be byte for byte what its own copy writes.
//
// A starting point, not a winner: a plain recipe collection, a list of recipes and a page for each. Build the site the
// brief asks for in app/ (its content, ease of use, a phone layout, its look), put 3 or 4 PNG or JPEG screenshots of
// it running in screenshots/ (the first by name is the cover; one may be a 390 x 844 phone view; shots.json says which
// views this starter's were taken of), and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_SCHEMA } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const appDir = join(here, 'app');
const screenshotsDir = join(here, 'screenshots');
const screenshotCaps = { max: 4, max_bytes: 256 * 1024 };

function validateInputs(): string {
  const required = ['index.html', 'app.js', 'data.js', 'style.css'];
  for (const name of required) {
    if (!lstatSync(join(appDir, name), { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`app/${name} is missing or is not a regular file`);
    }
  }

  const html = readFileSync(join(appDir, 'index.html'), 'utf8');
  const appOrigin = new URL('https://app.invalid/');
  const localFiles = new Set<string>();
  // Read complete opening tags so quoted values can contain spaces or >.
  const tags = /<!--[\s\S]*?-->|<(script|link)\b((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gi;
  const attributes = /([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const [, tag, source] of html.matchAll(tags)) {
    if (!tag) continue;
    const attribute = tag.toLowerCase() === 'script' ? 'src' : 'href';
    for (const [, name, doubleQuoted, singleQuoted, unquoted] of source.matchAll(attributes)) {
      if (name.toLowerCase() !== attribute) continue;
      const reference = (doubleQuoted ?? singleQuoted ?? unquoted ?? '').trim();
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(reference)) break;
      const url = new URL(reference, appOrigin);
      if (url.origin !== appOrigin.origin) break;
      const file = decodeURIComponent(url.pathname).slice(1);
      if (!file || file.split(/[\\/]/).includes('..') ||
          !lstatSync(join(appDir, file), { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`app/index.html <${tag}> ${attribute}="${reference}" does not resolve to a file in app/`);
      }
      localFiles.add(file);
      break;
    }
  }

  const directory = lstatSync(screenshotsDir, { throwIfNoEntry: false });
  if (directory && !directory.isDirectory()) throw new Error('screenshots/ is not a directory');
  const entries = directory ? readdirSync(screenshotsDir, { withFileTypes: true }) : [];
  if (entries.length > screenshotCaps.max) {
    throw new Error(`screenshots/ contains ${entries.length} entries (maximum ${screenshotCaps.max} files)`);
  }
  for (const entry of entries) {
    if (!entry.isFile()) throw new Error(`screenshots/${entry.name} is not a regular file`);
    const { size } = lstatSync(join(screenshotsDir, entry.name));
    if (size > screenshotCaps.max_bytes) {
      throw new Error(`screenshots/${entry.name} is ${size} bytes (maximum ${screenshotCaps.max_bytes} bytes)`);
    }
  }
  return `${required.length} required app files, ${localFiles.size} local HTML dependencies, ${entries.length} screenshots within limits`;
}

try {
  console.log(`Preflight passed: ${validateInputs()}.`);
} catch (error) {
  console.error(`Preflight failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(appDir, join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(screenshotsDir)) cpSync(screenshotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files and directories in app/ or
// 16 MiB of app files: app/ counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const dossierPath = join(out, 'dossier.json');
writeFileSync(
  dossierPath,
  buildDossier(out, { text_max_bytes: 163840, screenshots: screenshotCaps, app_max_files: 993, app_max_bytes: 16777216 }),
);

try {
  const dossier = JSON.parse(readFileSync(dossierPath, 'utf8'));
  if (dossier?.schema !== DOSSIER_SCHEMA) {
    throw new Error(`expected schema "${DOSSIER_SCHEMA}"`);
  }

  const counts = ['app', 'screenshots'].map(directory => {
    const root = join(out, directory);
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => join(entry.parentPath, entry.name))
      .sort();
    for (const file of files) console.log(`  ${file} (${lstatSync(file).size} bytes)`);
    return `${files.length} ${directory}/ files`;
  });
  console.log(`Output verified: ${dossierPath} (${DOSSIER_SCHEMA}), ${counts.join(', ')}.`);
} catch (error) {
  console.error(`Output verification failed for ${dossierPath}: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
