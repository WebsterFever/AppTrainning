import { useEffect, useState } from 'react';
import { api, type WeeklyQuestionnaire } from '../lib/api';

const langs = ['ht','fr','en'] as const;
const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const empty = (week = ''): WeeklyQuestionnaire => ({week, category:{ht:'',fr:'',en:''}, questions:[], points:{}, published:false});
export default function WeeklyQuestionnaireAdmin() {
  const [weeks,setWeeks] = useState<WeeklyQuestionnaire[]>([]);
  const [data,setData] = useState(empty());
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const refresh = () => api.listWeekly().then(setWeeks).catch(e=>setMessage(String(e)));
  useEffect(()=>{void refresh()},[]);
  const save = async (published:boolean) => {
    setBusy(true);setMessage('');
    try { const saved = await api.saveWeekly({...data,published});setData(saved);await refresh();setMessage('Saved successfully.'); }
    catch(e){setMessage(String(e));} finally{setBusy(false);}
  };
  const field = 'w-full rounded border border-slate-300 dark:border-slate-600 bg-transparent p-2';
  const goldButton = "rounded px-4 py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
  const goldStyle = { backgroundColor: "#E9A23B", color: "#151B3B", border: "1px solid #E9A23B" };
  return <details className="rounded-xl border border-amber-500/40 p-4">
    <summary className="cursor-pointer font-bold">Weekly questionnaire</summary>
    <div className="space-y-3 mt-4">
      <select className={field} value={data.week} onChange={e=>setData(weeks.find(w=>w.week===e.target.value)??empty())}>
        <option value="">New questionnaire</option>{weeks.map(w=><option key={w.week} value={w.week}>{w.week} — {w.published?'Published':'Draft'}</option>)}
      </select>
      <label>Week starting Sunday<input className={field} type="date" value={data.week} onChange={e=>setData({...data,week:e.target.value})}/></label>
      {langs.map(l=><input key={l} className={field} placeholder={'Category ('+l+')'} value={data.category[l]} onChange={e=>setData({...data,category:{...data.category,[l]:e.target.value}})}/>)}
      {data.questions.map((q,i)=><div key={q.id} className="space-y-2 rounded border p-3">
        <div className="flex justify-between"><strong>Question {i+1}</strong><button type="button" onClick={()=>setData({...data,questions:data.questions.filter(x=>x.id!==q.id)})} style={{color:"#F87171",border:"1px solid currentColor",borderRadius:4,padding:"4px 10px"}}>Remove</button></div>
        {([...langs,'answer'] as const).map(l=><input key={l} className={field} placeholder={l==='answer'?'Shared answer': 'Question ('+l+')'} value={q[l]} onChange={e=>setData({...data,questions:data.questions.map(x=>x.id===q.id?{...x,[l]:e.target.value}:x)})}/>)}
      </div>)}
      <button type="button" className={goldButton} style={goldStyle} onClick={()=>setData({...data,questions:[...data.questions,{id:crypto.randomUUID(),ht:'',fr:'',en:'',answer:''}]})}>Add question ({data.questions.length})</button>
      <p className="text-sm">Add at least 7 questions to publish. You can add 20 or more.</p>
      <h4 className="font-bold">Daily points</h4>
      <div className="grid grid-cols-2 gap-2">{days.map((day,i)=><label key={day}>{day}<input className={field} type="number" min={1} step={1} value={data.points[i]??10} onChange={e=>setData({...data,points:{...data.points,[i]:Number(e.target.value)}})}/></label>)}</div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!data.week||data.published} onClick={()=>void save(false)} className="rounded border px-3 py-2">Save draft</button><button type="button" disabled={busy||!data.week||data.questions.length<7} onClick={()=>void save(true)} className={goldButton} style={busy||!data.week||data.questions.length<7?{...goldStyle,opacity:0.65,cursor:"not-allowed"}:goldStyle}>{data.published?'Save changes':'Publish'}</button></div>
      <p role="status">{message}</p>
    </div>
  </details>;
}
