require('reflect-metadata');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DataSource}=require('typeorm');
const {ContestService}=require('../dist/contest/contest.service');
const entities=['contestant','daily-question','question-attempt','monthly-winner','contest-settings'].map(n=>Object.values(require('../dist/contest/'+n+'.entity'))[0]);
test('live configuration and concurrent winner preserve records',async()=>{
 const db=new DataSource({type:'postgres',url:process.env.TEST_DATABASE_URL,entities,synchronize:true});
 await db.initialize();
 try {
 const [people,questions,attempts,winners,settings]=entities.map(e=>db.getRepository(e));
 const service=new ContestService(people,questions,attempts,winners,settings);
 const a=await people.save({name:'A',email:'a@example.test',phone:'1',imageUrl:'a',points:70});
 const b=await people.save({name:'B',email:'b@example.test',phone:'2',imageUrl:'b',points:70});
 await service.saveConfiguration(80,15000);
 assert.equal((await people.findOneBy({id:a.id})).points,70);
 await questions.save({subject:'Math',questionText:'1+1',correctAnswer:'2',scheduledAt:new Date()});
 await questions.save({subject:'Future',questionText:'2+2',correctAnswer:'4',scheduledAt:new Date(Date.now()+86400000)});
 const results=await Promise.all([service.submitAnswer({answer:'2'},a.id),service.submitAnswer({answer:'2'},b.id)]);
 assert.equal(results.filter(r=>r.won).length,1);
 assert.equal(await winners.count(),1);
 const winner=await winners.findOneByOrFail({points:80});
 assert.equal(winner.prizeCents,15000);
 assert.equal(await people.count(),2);
 assert.equal(await questions.count(),2);
 assert.equal(await attempts.count(),2);
 assert.deepEqual((await people.find()).map(p=>p.points),[0,0]);
 }finally{await db.destroy();}
});
