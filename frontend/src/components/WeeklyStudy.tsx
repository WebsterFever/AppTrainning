import { useEffect, useState } from 'react';
import { api, type WeeklyQuestionnaire } from '../lib/api';
import { useLanguage } from '../lib/i18n';

const copy = {
 ht: ['Kesyon pou semèn nan','Men lis kesyon pou semèn nan. N ap chwazi 7 kesyon ladan yo o aza, youn chak jou. Pran tan w pou w etidye epi pratike.','Etidye, prepare w, patisipe epi genyen!','Etidye','Pratike','Montre repons','Verifye','Kòrèk!','Eseye ankò','Repons ou'],
 fr: ['Questions de la semaine','Voici la liste des questions de la semaine. Sept questions seront sélectionnées au hasard, à raison d’une par jour. Prenez le temps d’étudier et de vous entraîner.','Étudiez, préparez-vous, participez et gagnez !','Étudier','Pratiquer','Afficher la réponse','Vérifier','Correct !','Réessayez','Votre réponse'],
 en: ['Weekly questions','Here is the list of questions for the week. Seven questions will be randomly selected, one each day. Take time to study and practice.','Study, prepare, participate and win!','Study','Practice','Reveal answer','Check','Correct!','Try again','Your answer']
};
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
export default function WeeklyStudy(){
 const {language}=useLanguage();
 const lang=language==='ht'||language==='fr'?language:'en';
 const t=copy[lang];
 const [data,setData]=useState<WeeklyQuestionnaire|null>(null);
 const [practice,setPractice]=useState(false);
 const [upcoming,setUpcoming]=useState<{scheduledAt:string;pointValue:number;weekly?:boolean}|null>(null);
 const [index,setIndex]=useState(0);
 const [order,setOrder]=useState<number[]>([]);
 const [revealed,setRevealed]=useState(false);
 const [answer,setAnswer]=useState('');
 const [feedback,setFeedback]=useState<'correct'|'wrong'|null>(null);
 const [finished,setFinished]=useState(false);
 const shuffle=(n:number)=>{const ids=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}return ids;};
 const reset=(mode:boolean,n:number)=>{setPractice(mode);setIndex(0);setOrder(mode?shuffle(n):[]);setRevealed(false);setAnswer('');setFeedback(null);setFinished(false);};
 const week=data?.week;
 const count=data?.questions.length??0;
 useEffect(()=>{setIndex(0);setOrder([]);setPractice(false);setRevealed(false);setAnswer('');setFeedback(null);setFinished(false);},[week,count]);
 useEffect(()=>{if(!practice||feedback!=='correct')return;const timer=window.setTimeout(()=>{if(index+1>=count)setFinished(true);else setIndex(i=>i+1);setAnswer('');setFeedback(null);},900);return()=>window.clearTimeout(timer);},[practice,feedback,index,count]);
 useEffect(()=>{let active=true;const load=()=>{void api.getWeekly().then(d=>{if(active)setData(d)}).catch(()=>{});void api.getUpcomingQuestion().then(d=>{if(active)setUpcoming(d)}).catch(()=>{});};load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}},[]);
 if(!data)return null;
 return <section className="rounded-2xl border border-amber-500/40 bg-white dark:bg-slate-900 p-4 space-y-4">
 <h2 className="text-xl font-bold text-amber-600 dark:text-amber-400">{t[0]}</h2>
 <h3 className="font-semibold">{data.category[lang]} · {data.questions.length}</h3>
 <p>{t[1]}</p><p className="font-bold">{t[2]}</p>
 {upcoming?.weekly && <p className="rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 font-semibold text-amber-950 dark:bg-amber-400/10 dark:text-amber-200" role="status">
   {lang==='ht'? `Pwochen kesyon an vo ${upcoming.pointValue} pwen. Prepare w!` : lang==='fr' ? `La prochaine question vaut ${upcoming.pointValue} points. Préparez-vous !` : `The next question is worth ${upcoming.pointValue} points. Get ready!`}
 </p>}
 <div className="flex gap-2">{[false,true].map((mode,i)=><button key={i} type="button" aria-pressed={practice===mode} onClick={()=>reset(mode,count)} className="rounded-lg px-4 py-2 font-semibold border" style={practice===mode?{background:'#E9A23B',color:'#151B3B',borderColor:'#E9A23B'}:{borderColor:'#94a3b8'}}>{t[3+i]}</button>)}</div>
 {count>0 && (finished?<div role="status" className="rounded-lg border p-4 space-y-3"><p>{lang==='ht'?'Bravo! Ou fini tout kesyon yo.':lang==='fr'?'Bravo ! Vous avez terminé toutes les questions.':'Great job! You completed all questions.'}</p><button type="button" style={{background:'#E9A23B',color:'#151B3B'}} className="rounded-lg px-4 py-2 font-semibold" onClick={()=>reset(true,count)}>{lang==='ht'?'Rekòmanse':lang==='fr'?'Recommencer':'Restart'}</button></div>:(()=>{
 const q=data.questions[practice?(order[index]??0):index]??data.questions[0];
 const gold={background:'#E9A23B',color:'#151B3B'};
 const move=(next:number)=>{setIndex(next);setRevealed(false);setAnswer('');setFeedback(null);};
 return <article key={q.id} className="rounded-lg border border-slate-400 p-4 space-y-3">
 <div className="flex justify-between text-sm"><span>{lang==='ht'?'Kesyon':lang==='fr'?'Question':'Question'} {index+1} / {count}</span><span>{Math.round((index+1)/count*100)}%</span></div>
 <progress className="w-full" value={index+1} max={count} style={{accentColor:'#E9A23B'}}/>
 <p className="font-semibold text-lg">{q[lang]}</p>
 {practice?<form className="space-y-3" onSubmit={e=>{e.preventDefault();if(answer.trim()&&feedback!=='correct')setFeedback(normalize(answer)===normalize(q.answer)?'correct':'wrong');}}>
 <input aria-label={t[9]} className="w-full rounded border bg-transparent p-3" placeholder={t[9]} value={answer} disabled={feedback==='correct'} onChange={e=>{setAnswer(e.target.value);setFeedback(null);}}/>
 <button type="submit" disabled={!answer.trim()||feedback==='correct'} className="rounded-lg px-4 py-2 font-semibold" style={{...gold,opacity:!answer.trim()||feedback==='correct'?0.65:1}}>{t[6]}</button>
 {feedback&&<p role="status" style={{color:feedback==='correct'?'#22c55e':'#ef4444'}}>{feedback==='correct'?t[7]:t[8]}</p>}
 </form>:<>
 <button type="button" className="rounded-lg px-4 py-2 font-semibold" style={gold} onClick={()=>setRevealed(v=>!v)}>{revealed?(lang==='ht'?'Kache repons':lang==='fr'?'Masquer la réponse':'Hide answer'):t[5]}</button>
 {revealed&&<p className="font-semibold">{q.answer}</p>}
 <div className="flex justify-between gap-2"><button type="button" disabled={index===0} className="rounded-lg border px-3 py-2" style={{opacity:index===0?0.45:1}} onClick={()=>move(index-1)}>← {lang==='ht'?'Anvan':lang==='fr'?'Précédent':'Previous'}</button><button type="button" className="rounded-lg px-3 py-2 font-semibold" style={gold} onClick={()=>move((index+1)%count)}>{lang==='ht'?'Pwochen':lang==='fr'?'Suivant':'Next'} →</button></div>
 </>}
 </article>;
 })())}</section>
}
