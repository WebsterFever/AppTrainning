const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ContestService } = require('../dist/contest/contest.service');
function fixture() {
  const settings = { id: 1, currentPeriodMonth: new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit'}).format(new Date()).split('-').join('-'), targetPoints: 500, prizeCents: 15000 };
  const participants = [{ points: 70 }, { points: 30 }];
  const manager = { getRepository: () => ({ findOne: async () => settings }), findOneOrFail: async () => settings, find: async () => participants, save: async x => x };
  const service = new ContestService(null,null,null,null,{manager:{transaction: fn => fn(manager)}});
  return {service,settings,participants};
}
test('live changes preserve existing scores', async () => {
  const {service,settings,participants} = fixture();
  await service.saveConfiguration(600,20000);
  assert.equal(settings.targetPoints,600);
  assert.equal(settings.prizeCents,20000);
  assert.deepEqual(participants.map(p=>p.points),[70,30]);
});
test('reject target below or equal to leader and reduced prize', async () => {
  const {service,settings} = fixture();
  await assert.rejects(service.saveConfiguration(70,20000));
  await assert.rejects(service.saveConfiguration(600,10000));
  assert.equal(settings.targetPoints,500);
  assert.equal(settings.prizeCents,15000);
});
test('reject manual reset during configured round', async () => {
  const {service} = fixture();
  await assert.rejects(service.resetContest());
});
