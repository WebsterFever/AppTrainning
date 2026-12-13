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
 const [revealed,setRevealed]=useState<Record<string,boolean>>({});
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [checked,setChecked]=useState<Record<string,boolean>>({});
 useEffect(()=>{let active=true;const load=()=>{void api.getWeekly().then(d=>{if(active)setData(d)}).catch(()=>{});void api.getUpcomingQuestion().then(d=>{if(active)setUpcoming(d)}).catch(()=>{});};load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}},[]);
 if(!data)return null;
 return <section className="rounded-2xl border border-amber-500/40 bg-white dark:bg-slate-900 p-4 space-y-4">
 <h2 className="text-xl font-bold text-amber-600 dark:text-amber-400">{t[0]}</h2>
 <h3 className="font-semibold">{data.category[lang]} · {data.questions.length}</h3>
 <p>{t[1]}</p><p className="font-bold">{t[2]}</p>
 {upcoming?.weekly && <p className="rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 font-semibold text-amber-950 dark:bg-amber-400/10 dark:text-amber-200" role="status">
   {lang==='ht'? `Pwochen kesyon an vo ${upcoming.pointValue} pwen. Prepare w!` : lang==='fr' ? `La prochaine question vaut ${upcoming.pointValue} points. Préparez-vous !` : `The next question is worth ${upcoming.pointValue} points. Get ready!`}
 </p>}
 <div className="flex gap-2">{[false,true].map((mode,i)=><button key={i} type="button" aria-pressed={practice===mode} onClick={()=>{setPractice(mode);setChecked({});setRevealed({})}} className={'rounded-lg px-4 py-2 '+(practice===mode?'bg-amber-400 text-slate-900':'border border-slate-400')}>{t[3+i]}</button>)}</div>
 <div className="space-y-3 max-h-[36rem] overflow-y-auto">{data.questions.map((q,i)=><article key={q.id} className="rounded-lg border border-slate-300 dark:border-slate-700 p-3 space-y-2">
 <p className="font-medium">{i+1}. {q[lang]}</p>
 {practice?<><input className="w-full rounded border bg-transparent p-2" placeholder={t[9]} value={answers[q.id]??''} onChange={e=>{setAnswers({...answers,[q.id]:e.target.value});setChecked({...checked,[q.id]:false})}}/><button type="button" className="text-amber-600 dark:text-amber-400 font-semibold" onClick={()=>setChecked({...checked,[q.id]:true})}>{t[6]}</button>{checked[q.id]&&<p role="status">{normalize(answers[q.id]??'')===normalize(q.answer)?t[7]:t[8]}</p>}</>:<><button type="button" className="text-amber-600 dark:text-amber-400 font-semibold" onClick={()=>setRevealed({...revealed,[q.id]:!revealed[q.id]})}>{t[5]}</button>{revealed[q.id]&&<p className="font-semibold">{q.answer}</p>}</>}
 </article>)}</div></section>
}
