'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { decodeImagePath } = require('../image');

test('decodeImagePath decodes a percent-encoded packed binary path with spaces', () => {
  assert.equal(
    decodeImagePath('/tmp/x/My%20App.app/Contents/MacOS/My%20App'),
    '/tmp/x/My App.app/Contents/MacOS/My App',
  );
});

test('decodeImagePath opens the packed binary with spaces (no ENOENT)', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'image-path-'));
  const binaryPath = path.join(base, 'My App.app', 'Contents', 'MacOS', 'My App');
  fs.mkdirSync(path.dirname(binaryPath), { recursive: true });
  fs.writeFileSync(binaryPath, 'packed-binary');

  const encoded = binaryPath.replace(/ /g, '%20');
  const fromEncoded = fs.readFileSync(decodeImagePath(encoded), 'utf8');
  assert.equal(fromEncoded, 'packed-binary');

  const fromFileUrl = fs.readFileSync(decodeImagePath('file://' + encoded), 'utf8');
  assert.equal(fromFileUrl, 'packed-binary');

  const fromQuoted = fs.readFileSync(decodeImagePath(`"${binaryPath}"`), 'utf8');
  assert.equal(fromQuoted, 'packed-binary');
});

test('decodeImagePath leaves a plain path with spaces unchanged', () => {
  const plain = '/tmp/x/My App.app/Contents/MacOS/My App';
  assert.equal(decodeImagePath(plain), plain);
  assert.equal(decodeImagePath(`${plain}\n`), plain);
  assert.equal(decodeImagePath(`/tmp/x/My\\ App.app/Contents/MacOS/My\\ App`), plain);
});

test('decodeImagePath decodes a file:// URL', () => {
  assert.equal(
    decodeImagePath('file:///tmp/My%20App.app/Contents/MacOS/My%20App'),
    '/tmp/My App.app/Contents/MacOS/My App',
  );
});
