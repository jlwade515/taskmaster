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

test("the Taskmaster becomes the Host; the show's name stays", () => {
  assert.equal(hostify('Buy a gift for the Taskmaster.'), 'Buy a gift for the Host.');
  assert.equal(hostify('The Taskmaster will guess.'), 'The Host will guess.');
  assert.equal(hostify("on the Taskmaster's signal"), "on the Host's signal");
  assert.equal(hostify('around the Taskmaster retreat'), "around the Host's retreat");
  assert.equal(hostify('lyrics for the Taskmaster theme tune'), 'lyrics for the Taskmaster theme tune');
  assert.equal(hostify('Do not mention television or Taskmaster.'), 'Do not mention television or Taskmaster.');
});
