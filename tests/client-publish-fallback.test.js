'use strict';
// The publish handler's fallback posts straight to /api/publish-now when the saved draft
// cannot be used (a different serverless instance, a stale record). That fallback builds its
// own payload, and on 18 December it built one without the image source: the route then
// refused every post with a hero image for having no recorded credit, so the retry could
// never succeed and the editor saw a publish that appeared to do nothing.
//
// This is a source-level test because the client has no DOM harness. It pins the one field
// whose absence is invisible until a real publish is refused.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');

test('the publish-now fallback sends the image source with the body', () => {
  const at = SRC.indexOf("res = await apiWithTimeout('/publish-now'");
  assert.ok(at > 0, 'the fallback publish call is still there');
  const block = SRC.slice(at, at + 900);
  assert.match(block, /imageSource:\s*editorImageSource\(\)/,
    'the fallback payload must carry imageSource, or the image rule refuses it');
});

test('the primary publish path sends the image source too', () => {
  const at = SRC.indexOf('const payload = { mode, scheduledAt: when, sources');
  assert.ok(at > 0, 'the primary publish payload is still there');
  assert.match(SRC.slice(at, at + 300), /imageSource:\s*editorImageSource\(\)/);
});
