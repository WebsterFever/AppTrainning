import { useState, useEffect } from 'react';
import { api, participantToken, contestIdentity, type ParticipantProfile, type ParticipantSession } from '../lib/api';
import { useLanguage } from '../lib/i18n';

type Mode = 'login' | 'register' | 'claim' | 'edit';
export default function ParticipantAccount({ profile, onChange }: { profile: ParticipantProfile | null; onChange: (p: ParticipantProfile | null) => void }) {
  const { language } = useLanguage();
  const tr = (en: string, fr: string, ht: string) => language === 'fr' ? fr : language === 'ht' ? ht : en;
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState(() => contestIdentity.get()?.email ?? '');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [current, setCurrent] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (profile) { setEmail(profile.email); setName(profile.name); setPhone(profile.phone); } }, [profile]);
  const switchMode = (next: Mode) => { setMode(next); setError(''); setPassword(''); setConfirm(''); setCurrent(''); setFile(null); };
  const accept = (session: ParticipantSession) => { participantToken.set(session.token); contestIdentity.clear(); onChange(session.participant); switchMode('login'); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'login') {
        const result = await api.loginContest(email, password);
        if ('requiresPassword' in result) switchMode('claim'); else accept(result);
      } else if (mode === 'claim') {
        accept(await api.claimContest(email, password, confirm));
      } else {
        if (mode === 'register' && !file) throw new Error(tr('Choose a photo.', 'Choisissez une photo.', 'Chwazi yon foto.'));
        if (password !== confirm) throw new Error(tr('Passwords do not match.', 'Les mots de passe diffèrent.', 'Modpas yo pa menm.'));
        const imageUrl = file ? (await api.uploadContestPhoto(file)).url : profile?.imageUrl ?? '';
        if (mode === 'register') {
          try { accept(await api.subscribeContest(name, email, phone, imageUrl, password, confirm)); }
          catch (err) {
            if (!(err instanceof Error) || !/already registered/i.test(err.message)) throw err;
            const result = await api.loginContest(email, password);
            if ('requiresPassword' in result) accept(await api.claimContest(email, password, confirm));
            else accept(result);
          }
        }
        else {
          const result = await api.updateContestProfile({ name, email, phone, imageUrl, currentPassword: current, ...(password ? { password, confirmPassword: confirm } : {}) });
          if (result.requiresLogin) { participantToken.clear(); onChange(null); } else onChange(result.participant);
          switchMode('login');
        }
      }
    } catch (err) { setError(err instanceof Error ? err.message : tr('Request failed.', 'Échec de la demande.', 'Demann nan echwe.')); }
    finally { setBusy(false); }
  };
  const logout = async () => {
    setBusy(true);
    try { await api.logoutContest(); } catch { /* clear local session even if expired */ }
    finally { participantToken.clear(); contestIdentity.clear(); onChange(null); switchMode('login'); setBusy(false); }
  };
  return <section className="mt-4 space-y-3">
    {profile ? <div className="flex flex-wrap items-center gap-2">
      <img src={profile.imageUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
      <strong className="min-w-0 break-words text-ink">{profile.name}</strong>
      <button type="button" disabled={busy} className="btn-outline text-xs" onClick={() => switchMode(mode === 'edit' ? 'login' : 'edit')}>{tr('Edit profile','Modifier le profil','Modifye pwofil')}</button>
      <button type="button" disabled={busy} className="btn-outline text-xs" onClick={logout}>{tr('Logout','Déconnexion','Dekonekte')}</button>
    </div> : <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={busy} className={`w-full py-3 text-sm font-semibold ${mode === 'login' || mode === 'claim' ? 'btn-primary' : 'btn-outline'}`} onClick={() => switchMode('login')}>{tr('Login','Connexion','Konekte')}</button>
      <button type="button" disabled={busy} className={`w-full py-3 text-sm font-semibold ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`} onClick={() => switchMode('register')}>{tr('Register','Inscription','Enskri')}</button>
    </div>}
    {(!profile || mode === 'edit') && <form onSubmit={submit} className="space-y-3">
      {mode === 'claim' && <p className="text-sm text-ink">{tr('Create a password for your existing account. Your points will remain.','Créez un mot de passe pour votre compte existant. Vos points seront conservés.','Kreye yon modpas pou kont ou deja genyen an. W ap kenbe pwen ou yo.')}</p>}
      {(mode === 'register' || mode === 'edit') && <><label className="block text-xs text-ink">{tr('Full name','Nom complet','Non konplè')}<input required className="input w-full text-sm py-3" value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="block text-xs text-ink">{tr('Phone number','Téléphone','Nimewo telefòn')}<input required type="tel" className="input w-full text-sm py-3" value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label className="block text-xs text-ink">{tr('Profile picture','Photo de profil','Foto pwofil')}<input required={mode === 'register'} type="file" accept="image/*" className="input w-full text-sm py-3" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label></>}
      <label className="block text-xs text-ink">{tr('Email','Courriel','Imèl')}<input required type="email" autoComplete="email" className="input w-full text-sm py-3" placeholder={tr('Your email','Votre courriel','Imèl ou')} value={email} onChange={e => setEmail(e.target.value)} /></label>
      {mode === 'edit' && <label className="block text-xs text-ink">{tr('Current password','Mot de passe actuel','Modpas aktyèl')}<input required type="password" autoComplete="current-password" className="input w-full text-sm py-3" value={current} onChange={e => setCurrent(e.target.value)} /></label>}
      <label className="block text-xs text-ink">{mode === 'edit' ? tr('New password (optional)','Nouveau mot de passe (facultatif)','Nouvo modpas (si ou vle)') : tr('Password','Mot de passe','Modpas')}<input required={mode !== 'edit'} minLength={mode === 'login' ? undefined : 8} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input w-full text-sm py-3" placeholder={tr('Your password','Votre mot de passe','Modpas ou')} value={password} onChange={e => setPassword(e.target.value)} /></label>
      {mode !== 'login' && <label className="block text-xs text-ink">{tr('Confirm password','Confirmer le mot de passe','Konfime modpas')}<input required={mode !== 'edit' || !!password} type="password" autoComplete="new-password" className="input w-full text-sm py-3" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
      {error && <p role="alert" className="text-coral text-xs">{error}</p>}
      <button disabled={busy} className="btn-primary w-full text-sm">{busy ? '…' : mode === 'login' ? tr('Login','Connexion','Konekte') : mode === 'register' ? tr('Register','Inscription','Enskri') : tr('Save','Enregistrer','Anrejistre')}</button>
      {mode === 'login' && <p className="text-xs text-ink/60">{tr('Forgot your password? Contact the school administrator.','Mot de passe oublié ? Contactez l’administration.','Ou bliye modpas ou? Kontakte administrasyon lekòl la.')}</p>}
    </form>}
  </section>;
}
