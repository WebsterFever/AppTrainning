import { useEffect, useState } from 'react';
import { participantToken } from '../lib/api';
import { useLanguage } from '../lib/i18n';

const base = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
async function request(path: string, body?: unknown) {
  const response = await fetch(base + '/contest/push/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + participantToken.get(), 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error('Push unavailable');
  return response.json();
}
export default function ContestNotifications({signedIn}:{signedIn:boolean}) {
  const {language} = useLanguage();
  const [enabled,setEnabled] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const [showHelp,setShowHelp] = useState(false);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & {standalone?:boolean}).standalone;
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const tr = (ht:string,fr:string,en:string) => language==='ht'?ht:language==='fr'?fr:en;
  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker.getRegistration('/').then(async r => {
      const s = await r?.pushManager.getSubscription();
      setEnabled(!!s);
      if (s && signedIn) await request('subscribe',{...s.toJSON(),language});
    }).catch(()=>{});
  },[language,signedIn,supported]);
  async function toggle() {
    if ((ios && !standalone) || !supported || !signedIn) { setShowHelp(true); return; }
    setShowHelp(false);
    setBusy(true); setError(false);
    try {
      if (enabled) {
        const r = await navigator.serviceWorker.getRegistration('/');
        const s = await r?.pushManager.getSubscription();
        if(s) { await request('unsubscribe',{endpoint:s.endpoint,auth:s.toJSON().keys?.auth}); await s.unsubscribe(); }
        setEnabled(false);
      } else {
        if(await Notification.requestPermission() !== 'granted') throw new Error('Permission denied');
        const {publicKey} = await request('key');
        await navigator.serviceWorker.register('/contest-sw.js');
        const r = await navigator.serviceWorker.ready;
        const key = Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(publicKey.length/4)*4,'=')), c=>c.charCodeAt(0));
        const s = await r.pushManager.getSubscription() ?? await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        await request('subscribe',{...s.toJSON(),language});
        setEnabled(true);
      }
    } catch {setError(true);} finally {setBusy(false);}
  }
  return <section className="my-4 rounded-xl border border-amber/50 bg-amber/5 p-4 text-center">
    <p className="font-bold text-ink">🔔 {tr('Pa rate okenn kesyon!','Ne manquez aucune question !','Never miss a question!')}</p>
    <p className="my-2 text-sm text-ink/80">{tr('Resevwa yon rapèl 10 minit anvan chak kesyon.','Recevez un rappel 10 minutes avant chaque question.','Get a reminder 10 minutes before every question.')}</p>
    <button type="button" disabled={busy} onClick={toggle} className="rounded-lg bg-amber px-4 py-2 font-bold text-midnight disabled:opacity-50">{enabled?tr('Dezaktive notifikasyon','Désactiver les notifications','Disable notifications'):tr('🔔 Aktive notifikasyon yo','🔔 Activer les notifications','🔔 Enable notifications')}</button>
    {enabled && <p className="mt-2 text-sm">{tr('✅ Notifikasyon yo aktive.','✅ Notifications activées.','✅ Notifications enabled.')}</p>}
    {showHelp && <p role="status" className="mt-3 text-sm">{ios && !standalone ? tr('Sou iPhone, peze Share → Add to Home Screen, epi ouvri aplikasyon an sou ekran akèy ou.','Sur iPhone : Partager → Sur l’écran d’accueil, puis ouvrez l’application.','On iPhone, tap Share → Add to Home Screen, then open the app from your Home Screen.') : !supported ? tr('Navigatè sa a pa sipòte notifikasyon.','Navigateur incompatible.','This browser does not support notifications.') : !signedIn ? tr('Konekte pou aktive notifikasyon yo.','Connectez-vous pour activer les notifications.','Sign in to enable notifications.') : null}</p>}

    {error && <p role="alert" className="mt-2 text-sm text-ink">{tr('Tcheke pèmisyon notifikasyon yo epi eseye ankò.','Vérifiez les autorisations et réessayez.','Check notification permissions and try again.')}</p>}
  </section>;
}
