import { useState, useEffect } from 'react';
import { api, participantToken, contestIdentity, type ParticipantProfile, type ParticipantSession } from '../lib/api';
import { useLanguage } from '../lib/i18n';

type Mode = 'login' | 'register' | 'edit' | 'closed';
export default function ParticipantAccount({ profile, onChange }: { profile: ParticipantProfile | null; onChange: (p: ParticipantProfile | null) => void }) {
  const { language } = useLanguage();
  const tr = (en: string, fr: string, ht: string) => language === 'fr' ? fr : language === 'ht' ? ht : en;
  const [mode, setMode] = useState<Mode>('closed');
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
    e.preventDefault(); if (mode === 'closed') return; setBusy(true); setError('');
    try {
      if (mode === 'login') {
        const result = await api.loginContest(email, password);
        if ('requiresPassword' in result) switchMode('register'); else accept(result);
      } else {
        if (mode === 'register' && !file) throw new Error(tr('Choose a photo.', 'Choisissez une photo.', 'Chwazi yon foto.'));
        if (password !== confirm) throw new Error(tr('Passwords do not match.', 'Les mots de passe diffèrent.', 'Modpas yo pa menm.'));
        const imageUrl = file ? (await api.uploadContestPhoto(file)).url : profile?.imageUrl ?? '';
        if (mode === 'register') accept(await api.subscribeContest(name, email, phone, imageUrl, password, confirm));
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
    finally { participantToken.clear(); contestIdentity.clear(); onChange(null); switchMode('closed'); setBusy(false); }
  };
  return <section className="mt-4 space-y-4">
    {!profile && <div className="space-y-1.5 text-center">
      <h4 className="text-sm font-bold text-ink">{tr('Want to participate in the competition?', 'Vous souhaitez participer au concours ?', 'Ou vle patisipe nan konpetisyon an?')}</h4>
      <p className="text-xs leading-relaxed text-ink/80">{tr('Click', 'Cliquez sur', 'Klike sou')} <strong className="text-ink">{tr('Login','Connexion','Konekte')}</strong> {tr('if you already have an account, or', 'si vous avez déjà un compte, ou sur', 'si ou deja gen yon kont, oswa sou')} <strong className="text-ink">{tr('Register','Inscription','Enskri')}</strong> {tr('to create one.', 'pour créer un compte.', 'pou kreye yon kont.')}</p>
    </div>}
    {profile ? <div className="flex flex-wrap items-center gap-2">
      <img src={profile.imageUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
      <strong className="min-w-0 break-words text-ink">{profile.name}</strong>
      <button type="button" disabled={busy} className="btn-outline text-xs" onClick={() => switchMode(mode === 'edit' ? 'login' : 'edit')}>{tr('Edit profile','Modifier le profil','Modifye pwofil')}</button>
      <button type="button" disabled={busy} className="btn-outline text-xs" onClick={logout}>{tr('Logout','Déconnexion','Dekonekte')}</button>
    </div> : <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface p-1.5">
      <button type="button" disabled={busy} className={`w-full rounded-lg py-3 text-sm font-semibold transition-colors ${mode === 'login' ? 'btn-primary' : 'btn-outline'}`} aria-expanded={mode === 'login'} onClick={() => switchMode(mode === 'login' ? 'closed' : 'login')}>{tr('Login','Connexion','Konekte')} <span aria-hidden="true">{mode === 'login' ? '⌃' : '⌄'}</span></button>
      <button type="button" disabled={busy} className={`w-full rounded-lg py-3 text-sm font-semibold transition-colors ${mode === 'register' ? 'btn-primary' : 'btn-outline'}`} aria-expanded={mode === 'register'} onClick={() => switchMode(mode === 'register' ? 'closed' : 'register')}>{tr('Register','Inscription','Enskri')} <span aria-hidden="true">{mode === 'register' ? '⌃' : '⌄'}</span></button>
    </div>}
    {((!profile && (mode === 'login' || mode === 'register')) || (profile && mode === 'edit')) && <form onSubmit={submit} className="space-y-3">
      {(mode === 'register' || mode === 'edit') && <><label className="block text-xs text-ink">{tr('Full name','Nom complet','Non konplè')}<input required className="input w-full rounded-md text-sm py-3" value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="block text-xs text-ink">{tr('Phone number','Téléphone','Nimewo telefòn')}<input required type="tel" className="input w-full rounded-md text-sm py-3" value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <label className="block text-xs text-ink">{tr('Profile picture','Photo de profil','Foto pwofil')}<input required={mode === 'register'} type="file" accept="image/*" className="input w-full rounded-md text-sm py-3" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label></>}
      <label className="block text-xs text-ink">{tr('Email','Courriel','Imèl')}<input required type="email" autoComplete="email" className="input w-full rounded-md text-sm py-3" placeholder={tr('Your email','Votre courriel','Imèl ou')} value={email} onChange={e => setEmail(e.target.value)} /></label>
      {mode === 'edit' && <label className="block text-xs text-ink">{tr('Current password','Mot de passe actuel','Modpas aktyèl')}<input required type="password" autoComplete="current-password" className="input w-full rounded-md text-sm py-3" value={current} onChange={e => setCurrent(e.target.value)} /></label>}
      <label className="block text-xs text-ink">{mode === 'edit' ? tr('New password (optional)','Nouveau mot de passe (facultatif)','Nouvo modpas (si ou vle)') : tr('Password','Mot de passe','Modpas')}<input required={mode !== 'edit'} minLength={mode === 'login' ? undefined : 8} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input w-full rounded-md text-sm py-3" placeholder={tr('Your password','Votre mot de passe','Modpas ou')} value={password} onChange={e => setPassword(e.target.value)} /></label>
      {mode !== 'login' && <label className="block text-xs text-ink">{tr('Confirm password','Confirmer le mot de passe','Konfime modpas')}<input required={mode !== 'edit' || !!password} type="password" autoComplete="new-password" className="input w-full rounded-md text-sm py-3" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
      {error && <p role="alert" className="text-coral text-xs">{error}</p>}
      <button disabled={busy} className="btn-primary w-full rounded-lg py-3 text-sm font-semibold">{busy ? '…' : mode === 'login' ? tr('Login','Connexion','Konekte') : mode === 'register' ? tr('Register now','S’inscrire maintenant','Enskri kounye a') : tr('Save','Enregistrer','Anrejistre')}</button>
      {mode === 'login' && <p className="text-xs text-ink/60">{tr('Forgot your password? Contact the school administrator.','Mot de passe oublié ? Contactez l’administration.','Ou bliye modpas ou? Kontakte administrasyon lekòl la.')}</p>}
    </form>}
  </section>;
}
