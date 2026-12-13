import WeeklyQuestionnaireAdmin from './WeeklyQuestionnaireAdmin';
import { useEffect, useState } from 'react';
import { AdminContestant, AdminQuestion, api } from '../lib/api';
import { useLanguage } from '../lib/i18n';
import ConfirmDialog from './ConfirmDialog';

const LANGS = [
  { code: 'En', label: 'English' },
  { code: 'Fr', label: 'French' },
  { code: 'Ht', label: 'Creole' },
] as const;

type LangCode = (typeof LANGS)[number]['code'];

function emptyForm(): Record<`subject${LangCode}` | `questionText${LangCode}` | `correctAnswer${LangCode}`, string> {
  return {
    subjectEn: '',
    questionTextEn: '',
    correctAnswerEn: '',
    subjectFr: '',
    questionTextFr: '',
    correctAnswerFr: '',
    subjectHt: '',
    questionTextHt: '',
    correctAnswerHt: '',
  };
}

export default function AdminContest() {
  const { language } = useLanguage();
  const labels = {
    en: ['Competition Settings','Target points','Prize amount ($)','Save Settings','Settings saved.','Changes apply immediately without resetting points. The prize cannot decrease and the target must exceed the leading score.','Active competition'],
    fr: ['Paramètres du concours','Objectif de points','Prix ($)','Enregistrer','Paramètres enregistrés.','Les modifications sont immédiates, sans remise à zéro. Le prix ne peut pas diminuer et l’objectif doit dépasser le meilleur score.','Concours actif'],
    ht: ['Paramèt konpetisyon','Objektif pwen','Montan pri ($)','Anrejistre paramèt','Paramèt yo anrejistre.','Chanjman yo aplike tousuit san efase pwen. Pri a pa ka diminye epi objektif la dwe depase pwen lidè a.','Konpetisyon aktif'],
  }[language];
  const [configuration, setConfiguration] = useState<import('../lib/api').CompetitionSettings | null>(null);
  const [target, setTarget] = useState('');
  const [prize, setPrize] = useState('');
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState('');
  const [settingsError, setSettingsError] = useState('');
  useEffect(() => {
    api.getCompetitionSettings().then(c => {
      setConfiguration(c);
      setTarget(String(c.nextTargetPoints ?? c.targetPoints ?? ''));
      const cents = c.nextPrizeCents ?? c.prizeCents;
      setPrize(cents == null ? '' : String(cents / 100));
    }).catch(e => setSettingsError(e.message));
  }, []);
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsBusy(true); setSettingsNotice(''); setSettingsError('');
    try {
      setConfiguration(await api.saveCompetitionSettings(Number(target), Math.round(Number(prize) * 100)));
      setSettingsNotice(labels[4]);
      await load();
    } catch (e) { setSettingsError(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSettingsBusy(false); }
  };
  const [contestPanel, setContestPanel] = useState<string | null>(null);
  const panelButton = (id: string, label: string) => (
    <button type="button" aria-expanded={contestPanel === id}
      onClick={() => setContestPanel((current) => current === id ? null : id)}
      className="w-full flex items-center justify-between rounded-md border border-line bg-surface px-4 py-3 text-left font-display text-lg text-ink hover:border-amber">
      {label}<span aria-hidden="true" className="text-amber">{contestPanel === id ? '−' : '+'}</span>
    </button>
  );
  const [pointValue, setPointValue] = useState('10');
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [contestants, setContestants] = useState<AdminContestant[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingReset, setPendingReset] = useState(false);
  const [pendingContestant, setPendingContestant] = useState<AdminContestant | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<AdminContestant | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const resetParticipantPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget || passwordBusy) return;
    setPasswordBusy(true); setPasswordError('');
    try {
      await api.resetContestantPassword(passwordTarget.id, temporaryPassword, passwordConfirmation);
      setPasswordNotice('Password reset for ' + passwordTarget.name + '. Previous sessions revoked.');
      setPasswordTarget(null); setTemporaryPassword(''); setPasswordConfirmation('');
    } catch (err) { setPasswordError(err instanceof Error ? err.message : 'Password reset failed'); }
    finally { setPasswordBusy(false); }
  };
  const [removingContestant, setRemovingContestant] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [periodEnded, setPeriodEnded] = useState(false);
  const [monthWinner, setMonthWinner] = useState<{ name: string; imageUrl: string; points: number } | undefined>(
    undefined,
  );

  const load = () =>
    Promise.all([api.listContestQuestions(), api.listContestants(), api.getLeaderboard()]).then(
      ([q, c, board]) => {
        setQuestions(q);
        setContestants(c);
        setPeriodEnded(board.periodEnded);
        setMonthWinner(board.monthWinner);
      },
    );

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const setField = (key: keyof ReturnType<typeof emptyForm>, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const editingQuestion = questions.find(q => q.id === editingId);
  const pointsLocked = !!editingId && (!editingQuestion?.scheduledAt || new Date(editingQuestion.scheduledAt).getTime() <= Date.now());
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await api.updateContestQuestion(editingId, { ...form, ...(pointsLocked ? {} : { pointValue: Number(pointValue) }) });
      } else {
        await api.createContestQuestion({ ...form, pointValue: Number(pointValue) });
      }
      setEditingId(null);
      setForm(emptyForm()); setPointValue('10');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post question');
    } finally {
      setSaving(false);
    }
  };

  const beginEdit = (q: AdminQuestion) => {
    setEditingId(q.id);
    setPointValue(String(q.pointValue ?? 10));
    setError('');
    setForm({
      subjectEn: q.subject, questionTextEn: q.questionText, correctAnswerEn: q.correctAnswer,
      subjectFr: q.subjectFr ?? '', questionTextFr: q.questionTextFr ?? '', correctAnswerFr: q.correctAnswerFr ?? '',
      subjectHt: q.subjectHt ?? '', questionTextHt: q.questionTextHt ?? '', correctAnswerHt: q.correctAnswerHt ?? '',
    });
    setContestPanel('question');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deletingId) return;
    setDeleting(true);
    setError('');
    try {
      await api.deleteContestQuestion(deletingId);
      if (editingId === deletingId) {
        setEditingId(null);
        setForm(emptyForm()); setPointValue('10');
      }
      setDeletingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete question');
      setDeletingId(null);
    } finally {
      setDeleting(false);
    }
  };

  const confirmContestantRemoval = async () => {
    if (!pendingContestant || removingContestant) return;
    setRemovingContestant(true);
    setError('');
    try {
      await api.deleteContestant(pendingContestant.id);
      setPendingContestant(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete participant');
    } finally {
      setRemovingContestant(false);
    }
  };

  const confirmReset = async () => {
    setResetting(true);
    try {
      await api.resetContest();
      setPendingReset(false);
      await load();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-10 sm:pb-14">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-xl text-ink">{configuration?.targetPoints != null ? labels[6] : "Winner of the Month"}</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-ink/50">
            {contestants.length} contestants · {questions.length} questions
          </span>
          {configuration && configuration.targetPoints == null && <button onClick={() => setPendingReset(true)} className="btn-danger-outline text-xs px-2 py-1">
            Reset contest
          </button>}
        </div>
      </div>

      <div className="space-y-4">
        <form onSubmit={saveSettings} className="rounded-xl border border-amber/50 bg-surface p-4 space-y-3">
          <h3 className="font-display text-lg text-ink">{labels[0]}</h3>
          <p className="text-xs text-ink/70">{labels[5]}</p>
          {configuration?.targetPoints != null && <p className="text-sm text-ink">{labels[6]}: {configuration.targetPoints} · ${(configuration.prizeCents ?? 0) / 100}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">{labels[1]}<input className="input w-full" type="number" min="10" max="1000000" step="1" required value={target} onChange={e => setTarget(e.target.value)} /></label>
            <label className="text-sm text-ink">{labels[2]}<input className="input w-full" type="number" min="0.01" max="1000000" step="0.01" required value={prize} onChange={e => setPrize(e.target.value)} /></label>
          </div>
          <button className="btn-primary" disabled={settingsBusy || !configuration}>{labels[3]}</button>
          {settingsNotice && <p role="status" className="text-sm text-ink">{settingsNotice}</p>}
          {settingsError && <p role="alert" className="text-sm text-red-600">{settingsError}</p>}
        </form>
        <WeeklyQuestionnaireAdmin />
      {panelButton('question', editingId ? 'Edit daily question' : 'Add to daily queue')}
        {contestPanel === 'question' && <div className="max-w-2xl">
        {periodEnded ? (
          <div className="bg-surface border border-line rounded-sm p-5 h-fit text-center">
            <p className="text-2xl">🏆</p>
            <h3 className="font-display text-lg text-ink mt-1">This month's contest has ended</h3>
            {monthWinner ? (
              <p className="text-sm text-ink/70 mt-2">
                <strong>{monthWinner.name}</strong> won with {monthWinner.points} points.
              </p>
            ) : (
              <p className="text-sm text-ink/50 mt-2">No one scored any points this month.</p>
            )}
            <p className="text-xs text-ink/50 mt-3">
              No new questions can be posted until you reset the contest to start next month's round.
            </p>
            <button
              onClick={() => setPendingReset(true)}
              className="btn-primary w-full text-sm mt-4"
            >
              Reset contest to start a new month
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="bg-surface border border-line rounded-sm p-5 h-fit">
            <h3 className="font-display text-lg text-ink mb-1">{editingId ? 'Edit question' : 'Queue next daily question'}</h3>
            <p className="text-xs text-ink/50 mb-4">
              {editingId ? 'Update all three languages. The existing publication time stays unchanged.' : 'Each question is queued for the next available 12:00 PM New York slot.'} The new question automatically replaces the old one. Enter all three languages —
              it's one question that visitors see in whichever language they've selected.
            </p>
            <div className="space-y-4">
              <label className="block text-sm text-ink">{language === 'ht' ? 'Valè kesyon an (pwen)' : language === 'fr' ? 'Valeur de la question (points)' : 'Question value (points)'}
                <input className="input" type="number" min="1" max="2146483647" step="1" required disabled={pointsLocked} value={pointValue} onChange={e => setPointValue(e.target.value)} />
                {pointsLocked && <span className="text-xs text-ink/60">{language === 'ht' ? 'Valè a bloke apre piblikasyon.' : language === 'fr' ? 'Valeur verrouillée après publication.' : 'Value locked after publication.'}</span>}
              </label>
              {LANGS.map(({ code, label }) => (
                <div key={code} className="border border-line rounded-sm p-3">
                  <p className="text-[11px] font-mono uppercase tracking-wide text-amber mb-2">
                    {label}
                  </p>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                        Subject
                      </label>
                      <input
                        required
                        placeholder="e.g. World History"
                        value={form[`subject${code}`]}
                        onChange={(e) => setField(`subject${code}`, e.target.value)}
                        className="input"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                        Question
                      </label>
                      <textarea
                        required
                        placeholder="What is the capital of France?"
                        value={form[`questionText${code}`]}
                        onChange={(e) => setField(`questionText${code}`, e.target.value)}
                        className="input h-16"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono uppercase tracking-wide text-ink/50 mb-1">
                        Correct answer
                      </label>
                      <input
                        required
                        placeholder="Paris"
                        value={form[`correctAnswer${code}`]}
                        onChange={(e) => setField(`correctAnswer${code}`, e.target.value)}
                        className="input"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-ink/40">
                Matched case-insensitively (and accent-insensitively) against what contestants type,
                in any of the three languages.
              </p>
              {error && <p className="text-coral text-xs">{error}</p>}
              <button disabled={saving} className="btn-primary w-full text-sm">
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to daily queue'}
              </button>
              {editingId && (
                <button type="button" className="btn-outline w-full text-sm"
                  onClick={() => { setEditingId(null); setForm(emptyForm()); setPointValue('10'); setError(''); }}>
                  Cancel editing
                </button>
              )}
            </div>
          </form>
        )}

        </div>}
        {panelButton('contestants', `Contestants (${contestants.length})`)}
        {contestPanel === 'contestants' && <div>
            {passwordNotice && <p role="status" className="text-sm text-ink mb-2">{passwordNotice}</p>}
            {loading ? (
              <p className="text-sm text-ink/40">Loading…</p>
            ) : contestants.length === 0 ? (
              <div className="bg-surface border border-dashed border-line rounded-sm p-6 text-center">
                <p className="text-ink/50 text-sm">No one has joined yet.</p>
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-sm divide-y divide-line">
                {contestants.map((c) => (
                  <div key={c.id} className="p-3 flex items-center gap-3">
                    <img
                      src={c.imageUrl}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover border border-line flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink truncate">{c.name}</p>
                      <p className="text-xs text-ink/50 font-mono truncate">
                        {c.email} · {c.phone}
                      </p>
                    </div>
                    <span className="text-sm font-mono text-amber flex-shrink-0">
                      {c.points} pts
                    </span>
                    <button type="button" className="btn-outline text-xs px-2 py-1" onClick={() => { setPasswordTarget(c); setTemporaryPassword(''); setPasswordConfirmation(''); setPasswordError(''); setPasswordNotice(''); }}>Reset password</button>
                    <button type="button" className="btn-danger-outline text-xs px-2 py-1 flex-shrink-0" onClick={() => setPendingContestant(c)} aria-label={`Delete ${c.name}`}>
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
        </div>}
        {panelButton('past', `Past questions (${questions.length})`)}
        {contestPanel === 'past' && <div>
            {loading ? (
              <p className="text-sm text-ink/40">Loading…</p>
            ) : questions.length === 0 ? (
              <div className="bg-surface border border-dashed border-line rounded-sm p-6 text-center">
                <p className="text-ink/50 text-sm">No questions posted yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {questions.map((q) => (
                  <div key={q.id} className="bg-surface border border-line rounded-sm p-3">
                    <p className="text-[11px] font-mono uppercase tracking-wide text-ink/40">
                      {q.scheduledAt
                        ? 'Scheduled: ' + new Date(q.scheduledAt).toLocaleString('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' }) + ' NY'
                        : new Date(q.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })}
                      {q.scheduledAt && new Date(q.scheduledAt) > new Date() ? (
                        <span className="text-amber"> · queued</span>
                      ) : q.winnerName ? (
                        <span className="text-sage"> · won by {q.winnerName}</span>
                      ) : (
                        <span className="text-ink/40"> · not yet answered</span>
                      )}
                    </p>
                    <p className="text-sm font-bold text-amber">{(q.pointValue ?? 10) > 10 ? '🔥 ' : ''}{q.pointValue ?? 10} {language === 'ht' ? 'pwen' : 'points'}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" className="btn-outline text-xs px-3 py-1"
                        disabled={!!q.winnerName} title={q.winnerName ? 'Answered questions are locked' : 'Edit question'}
                        onClick={() => beginEdit(q)}>Edit</button>
                      <button type="button" className="btn-danger-outline text-xs px-3 py-1"
                        disabled={!!q.winnerName} title={q.winnerName ? 'Answered questions are locked' : 'Delete question'}
                        onClick={() => setDeletingId(q.id)}>Delete</button>
                    </div>
                    <div className="mt-2 space-y-2">
                      {[
                        { label: 'English', subject: q.subject, question: q.questionText, answer: q.correctAnswer },
                        {
                          label: 'French',
                          subject: q.subjectFr,
                          question: q.questionTextFr,
                          answer: q.correctAnswerFr,
                        },
                        {
                          label: 'Creole',
                          subject: q.subjectHt,
                          question: q.questionTextHt,
                          answer: q.correctAnswerHt,
                        },
                      ]
                        .filter((v) => v.subject || v.question || v.answer)
                        .map((v) => (
                          <div key={v.label} className="border-l-2 border-line pl-2">
                            <p className="text-[10px] font-mono uppercase tracking-wide text-amber">
                              {v.label} · {v.subject}
                            </p>
                            <p className="text-sm text-ink">{v.question}</p>
                            <p className="text-xs text-ink/50">
                              Answer: <span className="font-mono">{v.answer}</span>
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>}
      </div>

      {passwordNotice && <p role="status" className="text-sm text-ink">{passwordNotice}</p>}
      {passwordTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <form role="dialog" aria-modal="true" aria-label="Reset participant password" onSubmit={resetParticipantPassword} className="bg-surface border border-line rounded-xl p-5 w-full max-w-sm space-y-3">
          <h3 className="font-display text-lg text-ink">Reset password for {passwordTarget.name}</h3>
          <p className="text-xs text-ink/70">Verify the participant's identity before resetting. Share the temporary password privately and ask them to change it. Their points and history will remain.</p>
          <label className="block text-sm text-ink">Temporary password<input className="input" type="password" autoComplete="new-password" required minLength={8} value={temporaryPassword} onChange={e => setTemporaryPassword(e.target.value)} /></label>
          <label className="block text-sm text-ink">Confirm password<input className="input" type="password" autoComplete="new-password" required minLength={8} value={passwordConfirmation} onChange={e => setPasswordConfirmation(e.target.value)} /></label>
          {passwordError && <p role="alert" className="text-coral text-xs">{passwordError}</p>}
          <button disabled={passwordBusy || temporaryPassword !== passwordConfirmation} className="btn-primary w-full">Reset password</button>
          <button type="button" disabled={passwordBusy} className="btn-outline w-full" onClick={() => { setPasswordTarget(null); setTemporaryPassword(''); setPasswordConfirmation(''); }}>Cancel</button>
        </form>
      </div>}
      {pendingContestant && (
        <ConfirmDialog
          title="Delete this participant?"
          message={`Remove ${pendingContestant.name} from the contest? Their points and answers will be deleted, and questions they won will be reopened. Other participants will remain unchanged. This cannot be undone.`}
          confirmLabel={removingContestant ? 'Deleting…' : 'Delete participant'}
          danger
          onConfirm={confirmContestantRemoval}
          onCancel={() => { if (!removingContestant) setPendingContestant(null); }}
        />
      )}
      {deletingId && (
        <ConfirmDialog
          title="Delete this question?"
          message="This permanently deletes the question. If it is queued, its publication slot becomes available for a future question. Questions with submitted answers cannot be deleted."
          confirmLabel={deleting ? 'Deleting…' : 'Delete question'}
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
        />
      )}
      {pendingReset && (
        <ConfirmDialog
          title="Reset the contest?"
          message="Every contestant, question, and answer will be permanently deleted and points reset to zero. Past monthly winners are kept. This can't be undone."
          confirmLabel={resetting ? 'Resetting…' : 'Reset contest'}
          danger
          onConfirm={confirmReset}
          onCancel={() => setPendingReset(false)}
        />
      )}
    </div>
  );
}
