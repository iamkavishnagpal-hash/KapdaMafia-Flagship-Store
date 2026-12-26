const { test } = require('node:test');
const assert = require('node:assert/strict');
const { targetOrigin, integer, percentile } = require('../scripts/load-public-catalog.cjs');

test('load targets require local loopback or explicit staging authorization', () => {
  assert.equal(targetOrigin('http://127.0.0.1:33220'), 'http://127.0.0.1:33220');
  assert.throws(() => targetOrigin('https://kapdamafia.vercel.app','https://kapdamafia.vercel.app','true'));
  assert.throws(() => targetOrigin('https://stage.example/path','https://stage.example','true'));
  assert.throws(() => targetOrigin('https://stage.example','https://other.example','true'));
  assert.equal(targetOrigin('https://stage.example','https://stage.example','true'),'https://stage.example');
  assert.throws(() => integer(101,10,1,100));
  assert.equal(percentile([1,2,3,4],.95),4);
});
