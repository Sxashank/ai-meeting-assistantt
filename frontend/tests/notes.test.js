import test from 'node:test'; import assert from 'node:assert/strict';
import { clock, markdown, momentOf, parts } from '../src/notes.js';
const m = { title: 'Standup', summary: { summary: 'John will test.' }, action_items: [{ task: 'John will test.', assignee: 'John', deadline: 'Friday' }, { task: 'Write docs', assignee: 'Unassigned', deadline: 'No deadline specified' }], transcription: { segments: [{ start: 0, end: 4, text: 'Hello all.' }, { start: 4, end: 14, text: 'Right. John will test. Thanks.' }] } };
test('times read as minutes and seconds', () => { assert.equal(clock(65.9), '1:05'); assert.equal(clock(3661), '1:01:01'); assert.equal(clock(-1), '0:00'); });
test('a sentence maps to the moment it was said', () => { const t = momentOf('John will test.', m.transcription.segments); assert.ok(t > 4 && t < 8); assert.equal(momentOf('Never said', m.transcription.segments), null); });
test('copied notes keep ticks, names and dates', () => { const s = markdown(m, { 0: true }); assert.match(s, /- \[x\] John will test\. \(John\), Friday/); assert.match(s, /- \[ \] Write docs\n/); assert.match(s, /\[0:04\] Right/); });
test('search text with symbols is matched literally', () => { assert.deepEqual(parts('cost (net) ok', ['(net)']).map(p => p.hit), [false, true, false]); assert.equal(parts('abc', ['']).length, 1); });
