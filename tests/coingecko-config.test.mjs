import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coingeckoConfig } from '../lib/coingecko-config.mjs';

// Placeholder only. never a real key. Asserts routing, not credentials.
const DUMMY = 'placeholder';

test('demo plan routes to public host with demo header', () => {
  const c = coingeckoConfig('demo', DUMMY);
  assert.equal(c.base, 'https://api.coingecko.com/api/v3');
  assert.equal(c.headers['x-cg-demo-api-key'], DUMMY);
  assert.equal(c.headers['x-cg-pro-api-key'], undefined);
});

test('analyst plan routes to pro host with pro header', () => {
  const c = coingeckoConfig('analyst', DUMMY);
  assert.equal(c.base, 'https://pro-api.coingecko.com/api/v3');
  assert.equal(c.headers['x-cg-pro-api-key'], DUMMY);
  assert.equal(c.headers['x-cg-demo-api-key'], undefined);
});

test('plan value is case-insensitive; unset plan defaults to demo', () => {
  assert.equal(coingeckoConfig('ANALYST', DUMMY).base, 'https://pro-api.coingecko.com/api/v3');
  assert.equal(coingeckoConfig(undefined, DUMMY).base, 'https://api.coingecko.com/api/v3');
  assert.equal(coingeckoConfig('pro', DUMMY).headers['x-cg-pro-api-key'], DUMMY);
});

test('no key sends no key header; base override wins (mock testing)', () => {
  const bare = coingeckoConfig('analyst', '');
  assert.equal(bare.headers['x-cg-pro-api-key'], undefined);
  const mock = coingeckoConfig('analyst', DUMMY, 'http://127.0.0.1:4010/api/v3/');
  assert.equal(mock.base, 'http://127.0.0.1:4010/api/v3');
  assert.equal(mock.headers['x-cg-pro-api-key'], DUMMY);
});
