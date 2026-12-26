import test from 'node:test'; import assert from 'node:assert/strict';
import { attach, group, nameOf, stretches, talkTime, unit } from '../src/services/local/speakers.js';
import { decisions, jobs, joinSentences } from '../src/services/local/analyze.js';
import { forMeenmora, markdown, told } from '../src/notes.js';
const A = unit([1, .1, 0]), A2 = unit([1, .2, .1]), B = unit([0, 1, .1]), B2 = unit([.1, 1, 0]);
test('voices are grouped and numbered in the order they speak', () => assert.deepEqual(group([B, A, B2, A2], [3, 3, 3, 3]), [0, 1, 0, 1]));
test('a very short sound joins the nearest voice instead of becoming a new person', () => assert.deepEqual(group([A, B, unit([.7, .5, .6])], [3, 3, .4]), [0, 1, 0]));
test('silence and overlap are not turns', () => assert.deepEqual(stretches([{ from: 10, runs: [{ id: 0, start: 0, end: 1 }, { id: 2, start: 1, end: 3 }, { id: 5, start: 3, end: 3.2 }, { id: 2, start: 3.2, end: 4 }, { id: 1, start: 5, end: 5.1 }] }]), [{ start: 11, end: 14, local: 2 }]));
test('a line spoken by two people is cut between them', () => { const r = attach([{ start: 0, end: 6, text: 'Is it ready? Yes, it is done.' }], [{ start: 0, end: 2.8, speaker: 0 }, { start: 3, end: 6, speaker: 1 }]); assert.deepEqual(r.map(x => [x.speaker, x.text]), [[0, 'Is it ready?'], [1, 'Yes, it is done.']]); });
test('lines from different people are never joined', () => assert.equal(joinSentences([{ start: 0, end: 1, text: 'So then', speaker: 0 }, { start: 1, end: 2, text: 'wait', speaker: 1 }]).length, 2));
const segments = [{ start: 0, end: 4, speaker: 0, text: 'We decided to launch in June. I think I will like it.' }, { start: 4, end: 10, speaker: 1, text: 'I will send the report by Friday.' }];
test('"I will" belongs to the person speaking', () => { const j = jobs(segments); assert.deepEqual(j.map(x => [x.speaker, x.deadline]), [[1, 'Friday']]); });
test('decisions are quoted, questions are not decisions', () => { assert.deepEqual(decisions(segments).map(d => d.text), ['We decided to launch in June.']); assert.equal(decisions([{ text: 'Have we agreed on this?' }]).length, 0); });
test('renaming a speaker flows into tasks, notes and Meenmora', () => {
  const m = { id: 1, title: 'Sync', when: '2026-12-20T10:00:00Z', names: { 1: 'Hazel' }, me: '', summary: { summary: 'S.' }, action_items: jobs(segments), decisions: decisions(segments), transcription: { segments } };
  assert.match(markdown(m), /\(Hazel\), Friday/); assert.match(markdown(m), /\] Hazel: I will send/); assert.equal(told(m.action_items[0], m), 'Hazel will send the report by Friday.'); assert.equal(told(m.action_items[0], { ...m, me: 'hazel' }), 'I will send the report by Friday.');
  const f = forMeenmora(m); assert.equal(f.notes.length, 3); assert.ok(f.notes.every(n => n.created_at === m.when)); assert.equal(new Set(f.notes.map(n => n.id)).size, 3);
});
test('talk time adds up', () => { const t = talkTime(segments); assert.deepEqual(t.map(x => +x.share.toFixed(1)), [.4, .6]); assert.equal(nameOf({}, 2), 'Speaker 3'); assert.equal(nameOf(null, null), null); });
test("nobody else's words become your promise in Meenmora", () => {
  const segments = [{ start: 0, end: 5, speaker: 0, text: 'I will fix the bug today. I found the cause.' }, { start: 5, end: 9, speaker: 1, text: 'I will finish it by Wednesday.' }, { start: 9, end: 12, speaker: 0, text: 'Hazel will finish the page by Wednesday.' }], m = { id: 2, title: 'S', names: { 0: 'Zira', 1: 'Hazel' }, summary: { summary: 'I will fix the bug today. I found the cause.' }, action_items: jobs(segments), decisions: [], transcription: { segments } }, notes = c => forMeenmora({ ...m, ...c }).notes.map(n => n.content);
  assert.ok(notes().every(t => !/^I\b/.test(t))); assert.ok(notes().includes('Zira will fix the bug today.')); assert.ok(notes().some(t => t.startsWith('Zira said: “I found'))); assert.equal(notes().filter(t => /Hazel/.test(t)).length, 1);
  assert.ok(notes({ me: 'Zira' }).includes('I will fix the bug today.')); assert.ok(notes({ names: {} }).every(t => !/^I\b/.test(t)));
});
