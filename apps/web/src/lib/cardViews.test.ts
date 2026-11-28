import test from 'node:test';
import assert from 'node:assert/strict';

import { CARD_VIEW_LIMIT, markPromptShown, readCardViews, recordCardView, resetCardViews } from './cardViews';

/** node:test has no DOM, so give the storage module a minimal localStorage. */
function stubStorage() {
  const data = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
  };
  Object.defineProperty(globalThis, 'window', { value: { localStorage }, configurable: true });
  return data;
}

test('a signed-out visitor is prompted on the third distinct listing only', () => {
  stubStorage();
  resetCardViews();

  assert.equal(recordCardView('alpha').shouldPrompt, false);
  assert.equal(recordCardView('beta').shouldPrompt, false);
  assert.equal(recordCardView('gamma').shouldPrompt, true);
  assert.equal(CARD_VIEW_LIMIT, 3);
  assert.equal(readCardViews().slugs.length, 3);
});

test('reopening the same listing does not use up the allowance', () => {
  stubStorage();
  resetCardViews();

  recordCardView('alpha');
  recordCardView('alpha');
  recordCardView('beta');
  assert.equal(recordCardView('beta').shouldPrompt, false);
  assert.equal(recordCardView('gamma').shouldPrompt, true);
  assert.deepEqual(readCardViews().slugs, ['alpha', 'beta', 'gamma']);
});

test('the prompt stays dismissed across later clicks and a fresh read', () => {
  stubStorage();
  resetCardViews();

  recordCardView('alpha');
  recordCardView('beta');
  assert.equal(recordCardView('gamma').shouldPrompt, true);
  markPromptShown();

  assert.equal(readCardViews().promptShown, true);
  assert.equal(recordCardView('delta').shouldPrompt, false);
  assert.equal(recordCardView('epsilon').shouldPrompt, false);
});

test('corrupt storage is ignored and reset starts over', () => {
  const data = stubStorage();
  data.set('hf_card_views_v1', '{not json');

  assert.deepEqual(readCardViews(), { slugs: [], promptShown: false });
  recordCardView('alpha');
  resetCardViews();
  assert.deepEqual(readCardViews(), { slugs: [], promptShown: false });
});
