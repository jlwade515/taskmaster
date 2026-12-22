import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hostify } from '../scripts/hostify.mjs';

test('Alex becomes the Host', () => {
  assert.equal(hostify('Alex will inspect you.'), 'The Host will inspect you.');
  assert.equal(hostify('Give Alex a hug. Alex Horne is watching.'), 'Give the Host a hug. The Host is watching.');
  assert.equal(hostify("Put it in Alex's shoe and Alex’s hat."), "Put it in the Host's shoe and the Host’s hat.");
  assert.equal(hostify('a portrait of Alex and Greg'), 'a portrait of the Host');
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

test("the judge in task text becomes the Host; the show's name stays", () => {
  assert.equal(hostify('create the best image for Taskmaster.'), 'create the best image for the Host.');
  assert.equal(hostify('Paint the most flattering portrait of Taskmaster on the canvas'), 'Paint the most flattering portrait of the Host on the canvas');
  assert.equal(hostify("say 'Good evening, Mr Taskmaster'"), "say 'Good evening, Mr Host'");
  assert.equal(hostify('Make a trailer for Taskmaster: The Movie.'), 'Make a trailer for Taskmaster: The Movie.');
  assert.equal(hostify('Perform the Taskmaster theme.'), 'Perform the Taskmaster theme.');
  assert.equal(hostify('who you think will win the Host.'), 'who you think will win the game.');
  assert.equal(hostify("Obey Greg's instructions."), "Obey the Host's instructions.");
  assert.equal(hostify('Deliver a cocktail to Greg.'), 'Deliver a cocktail to the Host.');
  assert.equal(hostify('Greg says the person who obeys wins.'), 'The Host says the person who obeys wins.');
});
