import assert from 'node:assert/strict';
import test from 'node:test';
import { isMailTemplateId, MAIL_TEMPLATES, personalize, templateById } from './mailTemplates';

test('admin mail has five ready-to-send templates', () => {
  assert.equal(MAIL_TEMPLATES.length, 5);
  for (const t of MAIL_TEMPLATES) {
    assert.ok(t.id && t.label && t.subject.length > 5 && t.text.length > 50);
    assert.ok(isMailTemplateId(t.id));
    assert.equal(templateById(t.id)?.id, t.id);
  }
  assert.ok(MAIL_TEMPLATES.some((t) => t.id === 'welcome'));
  assert.ok(MAIL_TEMPLATES.some((t) => t.id === 'intro'));
  assert.ok(!isMailTemplateId('not-a-template'));
});

test('placeholders are personalised for each recipient', () => {
  const body = 'Hi {{name}}, visit {{handle}} or {{unknown}}.';
  assert.equal(personalize(body, { name: 'Ananya Sharma', handle: 'ananya' }), 'Hi Ananya, visit @ananya or {{unknown}}.');
  assert.equal(personalize(body, { name: null, handle: null }), 'Hi there, visit your profile or {{unknown}}.');
});
