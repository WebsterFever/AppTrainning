require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DataSource } = require('typeorm');
const { ContestService } = require('../dist/contest/contest.service');

const entityNames = [
  'contestant', 'daily-question', 'question-attempt',
  'monthly-winner', 'contest-settings', 'weekly-questionnaire',
];
const entities = entityNames.map(n => Object.values(require('../dist/contest/' + n + '.entity'))[0]);
const [, DailyQuestion, , , , WeeklyQuestionnaire] = entities;

function currentSunday() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric',
    month: 'numeric', day: 'numeric',
  }).formatToParts(new Date());
  const value = k => Number(parts.find(p => p.type === k).value);
  const day = new Date(Date.UTC(value('year'), value('month') - 1, value('day')));
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  return day;
}
function dateString(date) { return date.toISOString().slice(0, 10); }
function weekOffset(date, weeks) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + weeks * 7);
  return dateString(result);
}
function questions(count = 9) {
  return Array.from({length: count}, (_, i) => ({
    id: 'question-' + i, en: 'EN ' + i,
    fr: 'FR ' + i, ht: 'HT ' + i, answer: 'Answer' + i,
  }));
}
const category = {en:'World capitals',fr:'Capitales du monde',ht:'Kapital peyi yo'};
const payload = week => ({week,category,questions:questions(),points:{'0':50,'1':25},published:true});
const manualInput = {
  subjectEn:'Manual', subjectFr:'Manuel', subjectHt:'Manyèl',
  questionTextEn:'Manual question', questionTextFr:'Question manuelle',
  questionTextHt:'Kesyon manyèl', correctAnswerEn:'Answer',
  correctAnswerFr:'Answer', correctAnswerHt:'Answer', pointValue:75,
};
function nyWeek(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year:'numeric',month:'numeric',day:'numeric',
  }).formatToParts(date);
  const value = k => Number(parts.find(p => p.type === k).value);
  const sunday = new Date(Date.UTC(value('year'),value('month')-1,value('day')));
  sunday.setUTCDate(sunday.getUTCDate()-sunday.getUTCDay());
  return dateString(sunday);
}

test('weekly publishing, unique daily selection, bonus and manual fallback', async t => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !['localhost','127.0.0.1'].includes(new URL(url).hostname)) {
    t.skip('A dedicated local Postgres test database is required.');
    return;
  }
  const schema = 'weekly_' + process.pid;
  const db = new DataSource({
    type:'postgres', url, schema, entities, synchronize:false,
  });
  await db.initialize();
  try {
    await db.query('CREATE SCHEMA "' + schema + '"');
    await db.synchronize();
    const repositories = entities.map(entity => db.getRepository(entity));
    const [people,daily,attempts,winners,settings,weekly] = repositories;
    const service = new ContestService(people,daily,attempts,winners,settings);

    const current = currentSunday();
    const thisWeek = weekOffset(current,0);
    const nextWeek = weekOffset(current,1);
    const thirdWeek = weekOffset(current,2);

    const draft = {...payload(thisWeek),questions:questions(2),published:false};
    await service.saveWeekly(thisWeek,draft);
    await assert.rejects(service.saveWeekly(thisWeek,{...draft,published:true}),/seven/);
    await service.saveWeekly(thisWeek,payload(thisWeek));
    await service.saveWeekly(nextWeek,payload(nextWeek));
    assert.equal((await service.publicWeekly()).questions.length,9);
    assert.equal((await service.listWeekly()).length,2);

    const upcoming = await service.getUpcomingQuestion();
    assert.equal(upcoming.weekly,true);
    assert.ok([10,25,50].includes(upcoming.pointValue));

    // The manual queue must skip published weeks, without losing its contents.
    const manual = await service.createQuestion(manualInput);
    assert.notEqual(nyWeek(manual.scheduledAt),thisWeek);
    assert.notEqual(nyWeek(manual.scheduledAt),nextWeek);
    assert.equal(manual.pointValue,75);

    // Publishing the week the manual question currently occupies moves
    // that question, rather than deleting it or overriding the questionnaire.
    const occupiedWeek = nyWeek(manual.scheduledAt);
    await service.saveWeekly(occupiedWeek,payload(occupiedWeek));
    const moved = await daily.findOneByOrFail({id:manual.id});
    assert.notEqual(moved.scheduledAt.getTime(),manual.scheduledAt.getTime());
    assert.ok(moved.scheduledAt > manual.scheduledAt);
    assert.equal(moved.questionText,'Manual question');

    // Validate the seven unique noon selections against a DST transition week
    // without requiring a wall-clock test runner or modifying production data.
    const historicWeek = '2026-11-01'; // New York reverted to EST this morning.
    await weekly.save({...payload(historicWeek),points:{'0':50,'1':25}});
    for (let day=1; day<=7; day++) {
      const noon = new Date(Date.UTC(2026,10,day,17,0,0));
      await db.transaction(m => service.selectWeeklyQuestion(m,noon));
      await db.transaction(m => service.selectWeeklyQuestion(m,noon));
    }
    const selected = await daily.find({where:{studyWeek:historicWeek}});
    assert.equal(selected.length,7);
    assert.equal(new Set(selected.map(q => q.studyQuestionId)).size,7);
    assert.equal(selected.find(q => q.scheduledAt.toISOString()==='2026-11-01T17:00:00.000Z').pointValue,50);
    assert.equal(selected.find(q => q.scheduledAt.toISOString()==='2026-11-02T17:00:00.000Z').pointValue,25);
    assert.ok(selected.every(q => q.correctAnswer === q.correctAnswerFr && q.correctAnswerFr === q.correctAnswerHt));

    assert.equal(await people.count(),0);
    assert.equal(await attempts.count(),0);
    assert.equal(await winners.count(),0);
  } finally {
    await db.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    await db.destroy();
  }
});
