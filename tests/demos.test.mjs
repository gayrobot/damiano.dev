// The demo list on /work is validated when src/data/demos.ts is imported, so a
// bad entry fails the build. These tests feed the validator good and bad
// entries directly. Node runs the .ts file with built-in type stripping.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demos, parseDemos } from '../src/data/demos.ts';

const good = {
  id: 'test-demo',
  name: 'Test demo',
  summary: 'One line.',
  proves: 'One line.',
  status: 'live',
  real: ['model'],
  simulated: ['company'],
  links: { try: 'https://example.com', project: '/projects/example' },
  stack: ['TypeScript'],
};

test('the shipped demo list is valid', () => {
  assert.deepEqual(parseDemos(demos), demos);
});

test('a good entry passes', () => {
  assert.equal(parseDemos([good]).length, 1);
});

test('an entry with a bad status fails', () => {
  assert.throws(() => parseDemos([{ ...good, status: 'planned' }]), /status must be one of/);
  assert.throws(() => parseDemos([{ ...good, status: undefined }]), /status must be one of/);
});

test('a real-system entry must have nothing simulated', () => {
  assert.throws(() => parseDemos([{ ...good, status: 'real-system' }]), /nothing simulated/);
  assert.equal(parseDemos([{ ...good, status: 'real-system', simulated: [] }]).length, 1);
});

test('missing fields, duplicates and bad links fail', () => {
  const { summary, ...noSummary } = good;
  assert.throws(() => parseDemos([noSummary]), /summary must be one non-empty line/);
  assert.throws(() => parseDemos([{ ...good, proves: 'two\nlines' }]), /proves must be one non-empty line/);
  assert.throws(() => parseDemos([good, good]), /duplicate id/);
  assert.throws(() => parseDemos([{ ...good, links: { try: 'http://example.com' } }]), /https URL/);
  assert.throws(() => parseDemos([{ ...good, links: { demo: 'https://example.com' } }]), /unknown link/);
  assert.throws(() => parseDemos([{ ...good, extra: true }]), /unknown field/);
});
