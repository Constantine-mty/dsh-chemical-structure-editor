// Build the shipped Client module from src/.
//
//   node scripts/build.mjs
//
// The Web page loads one module per plugin, so the pure chemistry modules are
// inlined into the factory body with their import/export keywords removed. The
// result is syntax-checked before it is written, because a parse error would
// blank the sidebar entry.

import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const CORE = ['elements', 'model', 'rings', 'properties', 'smiles', 'molfile', 'layout'];

function read(relative) {
  return readFileSync(join(root, relative), 'utf8');
}

/** Turn an ES module into code that can live inside the Client factory body. */
function inlineModule(source) {
  return source
    .replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?\s*/gm, '')
    .replace(/^export\s+(?=(const|let|var|function|class|async)\b)/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const sections = [
  read('src/client/00-head.js'),
  ...CORE.map((name) => `// --- core: ${name} ---------------------------------------------------------\n` + inlineModule(read('src/core/' + name + '.mjs'))),
  read('src/client/10-i18n.js'),
  read('src/client/20-store.js'),
  read('src/client/30-scene.js'),
  read('src/client/40-canvas.js'),
  read('src/client/50-page.js'),
  read('src/client/60-apply.js'),
  read('src/client/99-foot.js'),
];

const source = sections.join('\n\n');
try {
  // eslint-disable-next-line no-new-func
  new Function(source);
} catch (error) {
  console.error('client.js does not parse: ' + error.message);
  process.exit(1);
}
writeFileSync(join(root, 'client.js'), source);
const bytes = statSync(join(root, 'client.js')).size;
console.log('client.js: ' + (bytes / 1024).toFixed(1) + ' KiB from ' + sections.length + ' sections');
