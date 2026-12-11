const {test}=require('node:test');
const assert=require('node:assert/strict');
const {dueContestPush}=require('../dist/contest/push-schedule');
const {contestPushMessage}=require('../dist/contest/push-messages');
test('reminders and publication use scheduled time',()=>{
 const q=new Date('2026-12-11T17:00:00Z');
 for(const [offset,expected] of [[-600001,null],[-600000,'reminder'],[-540000,null],[-1,null],[0,'published'],[60000,null]]) assert.equal(dueContestPush(q,new Date(+q+offset)),expected);
});
test('normal and bonus notifications in all languages',()=>{
 for(const lang of ['ht','fr','en']) for(const points of [10,50]) for(const kind of ['reminder','published']){
 const m=contestPushMessage(lang,points,kind,'test');
 assert.ok(m.body.includes(String(points)));
 assert.equal(m.tag,'contest-test-'+kind);
 }
});
