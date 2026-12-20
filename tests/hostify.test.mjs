import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostify } from '../scripts/hostify.mjs';

test('Alex becomes the Host', () => {
  assert.equal(hostify('Alex will inspect you.'), 'The Host will inspect you.');
  assert.equal(hostify('Give Alex a hug. Alex Horne is watching.'), 'Give the Host a hug. The Host is watching.');
  assert.equal(hostify("Put it in Alex's shoe and Alex’s hat."), "Put it in the Host's shoe and the Host’s hat.");
  assert.equal(hostify('a portrait of Greg and Alex'), 'a portrait of Greg and the Host');
  assert.equal(hostify('Do not move little Alex Horne.'), 'Do not move little Host.');
  assert.equal(hostify('Taskmaster’s Favourite, Alex Pale Ale'), 'Taskmaster’s Favourite, Host Pale Ale');
  assert.equal(hostify('Alexandra Palace'), 'Alexandra Palace');
});
