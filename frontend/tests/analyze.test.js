import test from 'node:test';
import assert from 'node:assert/strict';
import { actionItems, joinSentences, sentences, summarize, trackMentions } from '../src/services/local/analyze.js';
const TALK = "Good morning team let's quickly review the project status. First development updates, John please go ahead. Sure the back end API integration is almost complete. I will finish authentication and testing by Thursday evening. After that I will deploy it straight to the staging server. Perfect action items are here. John will complete back end integration by Thursday and Sara will finish UI updates by Friday. Our next meeting will be on Monday at 10 a.m. Thanks everyone.";

test('sentences keep "10 a.m." together', () => { const s = sentences(TALK); assert.equal(s.at(-1), 'Thanks everyone.'); assert.match(s.at(-2), /10 a\.m\.$/); });
test('two people in one sentence become two jobs', () => {
  const a = actionItems(TALK), of = n => a.find(i => i.assignee === n);
  assert.match(of('John').task, /back end integration/); assert.equal(of('John').deadline, 'Thursday');
  assert.match(of('Sara').task, /UI updates/); assert.equal(of('Sara').deadline, 'Friday');
});
test('the next meeting is not a job, and "I" is not a name', () => { const a = actionItems(TALK); assert.ok(!a.some(i => /meeting will be/.test(i.context))); assert.ok(!a.some(i => i.assignee === 'I')); });
test('urgent jobs come first', () => assert.equal(actionItems('Ravi will send the notes by Friday. Priya must fix the urgent login bug today.')[0].assignee, 'Priya'));
test('summary only uses sentences that were said', () => { const { summary } = summarize(TALK); assert.ok(summary.length < TALK.length); sentences(summary).forEach(s => assert.ok(TALK.includes(s))); });
test('mentions', () => { const m = trackMentions('john', TALK); assert.equal(m.mention_count, 2); assert.deepEqual(m.assigned_tasks.map(t => t.task), ['Complete back end integration by Thursday']); assert.equal(trackMentions('Zoe', TALK), null); assert.equal(trackMentions('Jo', TALK), null); });
test('names with special characters are safe', () => assert.equal(trackMentions('a(b', TALK), null));
test('lines cut mid-sentence are joined', () => assert.deepEqual(joinSentences([{ start: 0, end: 5, text: 'Updates, John' }, { start: 5, end: 6, text: 'please go ahead.' }, { start: 6, end: 9, text: 'Sure.' }]), [{ start: 0, end: 6, text: 'Updates, John please go ahead.' }, { start: 6, end: 9, text: 'Sure.' }]));
