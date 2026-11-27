import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (relative) => readFileSync(join(root, relative), 'utf8');
const exists = (relative) => existsSync(join(root, relative));

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push({ name, error });
  }
}

const manifest = JSON.parse(read('package.json'));

test('manifest is a bundle with a client half', () => {
  assert.equal(manifest.name, 'dsh-chemical-structure-editor');
  assert.equal(manifest.type, 'module');
  assert.ok(manifest.exports['.'], 'host export');
  assert.ok(manifest.exports['./client'], 'client export');
  assert.ok(manifest.exports['./locale/*.json'], 'locale export');
  assert.ok(manifest.exports['./icon'], 'icon export');
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.dsh.client.immediately, true);
});

test('files lists every runtime resource', () => {
  const files = manifest.files;
  for (const entry of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg']) {
    assert.ok(files.includes(entry), entry);
  }
});

test('the patch inserts one row named after the package', () => {
  const patch = read('cordis.patch.yml');
  assert.ok(patch.includes('- insert:'));
  assert.ok(patch.includes('id: chemical-structure-editor'));
  assert.ok(patch.includes('name: dsh-chemical-structure-editor'));
});

test('the host half exports apply', () => {
  const source = read('index.js');
  assert.ok(source.includes('export function apply'));
  assert.ok(!source.includes('require('));
});

test('client bundle registers the module under the package name', () => {
  const source = read('client.js');
  assert.ok(source.includes("window.__ModuleLoader__.load({"));
  assert.ok(source.includes("id: 'dsh-chemical-structure-editor'"));
  assert.ok(source.includes('return { inject: ['));
  // Only the browser module table may be required: no Harness client package.
  assert.ok(!source.includes('@deepseek-ai/dsh-client'));
  assert.ok(!/require\(['"]@deepseek-ai/.test(source));
  assert.ok(statSync(join(root, 'client.js')).size > 10000);
});

test('locales carry display metadata and a detail document', () => {
  for (const [locale, detail] of [['en', 'docs/DETAIL.md'], ['zh', 'docs/DETAIL.zh.md']]) {
    const data = JSON.parse(read('locale/' + locale + '.json'));
    assert.ok(data.meta.title && data.meta.title.length > 3, locale + ' title');
    assert.ok(data.meta.description && data.meta.description.length > 60, locale + ' description');
    assert.equal(data.meta.detail, detail);
    assert.ok(exists(detail), detail + ' exists');
    const lines = read(detail).trim().split('\n');
    assert.equal(lines.length, 1, detail + ' is one image line');
    assert.ok(/^!\[[^\]]+\]\(preview\.svg\)$/.test(lines[0].trim()), detail + ' references the preview');
  }
});

test('the package declares the MIT license', () => {
  assert.equal(manifest.license, 'MIT');
  assert.ok(manifest.files.includes('LICENSE'));
  const license = read('LICENSE');
  assert.ok(license.includes('MIT License'));
  assert.ok(license.includes('Copyright (c) 2026'));
  assert.ok(read('README.md').includes('[LICENSE](LICENSE)'));
  assert.ok(read('README.en.md').includes('[LICENSE](LICENSE)'));
});

test('the changelog carries the v0.1.0 release notes', () => {
  assert.ok(exists('CHANGELOG.md'));
  assert.ok(manifest.files.includes('CHANGELOG.md'));
  const notes = read('CHANGELOG.md');
  assert.ok(notes.includes('## v0.1.0'));
  assert.ok(notes.includes('### 中文'));
  assert.ok(notes.includes('### English'));
  assert.ok(notes.includes('MIT'));
});

test('icon is a small valid svg', () => {
  const icon = read('icon.svg').trim();
  assert.ok(icon.startsWith('<svg'));
  assert.ok(icon.includes('viewBox="0 0 36 36"'));
  assert.ok(icon.endsWith('</svg>'));
  assert.ok(!/<script|<image|foreignObject|<style/.test(icon));
  assert.ok(statSync(join(root, 'icon.svg')).size < 256 * 1024);
});

test('preview has the documented size and no active content', () => {
  const preview = read('docs/preview.svg').trim();
  assert.ok(preview.includes('width="640" height="300"'));
  assert.ok(preview.includes('viewBox="0 0 640 300"'));
  assert.ok(!/<script|<image|foreignObject|<style|<text/.test(preview));
  assert.ok(statSync(join(root, 'docs/preview.svg')).size < 1024 * 1024);
});

test('the README ships in Chinese and English with a switcher', () => {
  assert.ok(exists('README.md'), 'Chinese README');
  assert.ok(exists('README.en.md'), 'English README');
  assert.ok(manifest.files.includes('README.md'));
  assert.ok(manifest.files.includes('README.en.md'));

  const zh = read('README.md');
  const en = read('README.en.md');
  assert.ok(zh.includes('[English](README.en.md)'), 'Chinese links to English');
  assert.ok(en.includes('[简体中文](README.md)'), 'English links to Chinese');
  assert.ok(!zh.includes('中文说明'), 'no trailing Chinese summary section');
  assert.ok(zh.includes('立体化学') && zh.includes('V3000') && zh.includes('localStorage'));
  assert.ok(en.includes('Stereochemistry') && en.includes('V3000') && en.includes('localStorage'));
  assert.ok(zh.includes('docs/preview.svg') && en.includes('docs/preview.svg'));
  assert.ok(exists('docs/preview.svg'));
});

if (failures.length) {
  for (const failure of failures) {
    console.error('FAIL ' + failure.name);
    const message = failure.error && failure.error.stack ? failure.error.stack.split('\n').slice(0, 4).join('\n  ') : String(failure.error);
    console.error('  ' + message);
  }
  console.error(`\n${passed} passed, ${failures.length} failed`);
  process.exit(1);
}
console.log(`bundle: ${passed} tests passed`);
