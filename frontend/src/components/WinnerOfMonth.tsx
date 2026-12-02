import { useEffect, useState } from 'react';
import { api, ContestantEntry, contestIdentity, CurrentQuestion, MonthlyWinnerEntry } from '../lib/api';
import { formatCountdown, getNextQuestionTime } from '../lib/contestSchedule';
import { useLanguage, localeFor } from '../lib/i18n';

const ATTEMPTED_KEY = 'classboard_contest_attempted_question';

export default function WinnerOfMonth() {
  const { language, t } = useLanguage();
  const locale = localeFor(language);
  const [periodEnded, setPeriodEnded] = useState(false);
  const [monthWinner, setMonthWinner] = useState<
    { name: string; imageUrl: string; points: number } | undefined
  >(undefined);
  const [contestants, setContestants] = useState<ContestantEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState(() => contestIdentity.get());
  const [question, setQuestion] = useState<CurrentQuestion | null>(null);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [answer, setAnswer] = useState('');
  const [answerResult, setAnswerResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showJoinForm, setShowJoinForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<MonthlyWinnerEntry[]>([]);

  const refreshHistory = () => api.getContestHistory().then(setHistory).catch(() => {});
  const latestWinner = [...history].sort((a, b) => b.periodMonth.localeCompare(a.periodMonth) || b.createdAt.localeCompare(a.createdAt))[0];
  const celebratedWinner = periodEnded && monthWinner ? monthWinner : latestWinner ? { name: latestWinner.contestantName, imageUrl: latestWinner.contestantImageUrl, points: latestWinner.points } : undefined;
  const winnerPeriod = periodEnded && monthWinner
    ? history.find(h => h.contestantName === monthWinner.name && h.points === monthWinner.points && h.id.startsWith('closed-'))?.periodMonth ?? latestWinner?.periodMonth
    : latestWinner?.periodMonth;
  const winnerDate = winnerPeriod ? new Date(winnerPeriod + '-01T12:00:00Z') : null;
  const winnerMonthLabel = winnerDate && !Number.isNaN(winnerDate.getTime())
    ? language === 'ht'
      ? ['Janvye','Fevriye','Mas','Avril','Me','Jen','Jiyè','Out','Septanm','Oktòb','Novanm','Desanm'][winnerDate.getUTCMonth()] + ' ' + winnerDate.getUTCFullYear()
      : winnerDate.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
    : '';
  const loadLeaderboard = () =>
    api
      .getLeaderboard()
      .then((data) => {
        setPeriodEnded(data.periodEnded);
        setMonthWinner(data.monthWinner);
        setContestants(data.contestants);
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    loadLeaderboard();
    refreshHistory();
  }, []);

  // Re-fetch the question whenever the site language changes so it always
  // shows the version matching the current language — it's still the same
  // question/contest, just displayed differently.
  useEffect(() => {
    api.getCurrentQuestion(language).then(setQuestion);
  }, [language]);

  useEffect(() => {
    setAlreadyAttempted(!!question && localStorage.getItem(ATTEMPTED_KEY) === question.id);
  }, [question]);

  // Tick the countdown every second, and periodically re-check for a newly
  // posted question so the widget updates without a manual page reload.
  useEffect(() => {
    const tickTimer = setInterval(() => setNow(new Date()), 1000);
    const refreshTimer = setInterval(() => {
      api.getCurrentQuestion(language).then(setQuestion);
      loadLeaderboard();
      refreshHistory();
    }, 60000);
    return () => {
      clearInterval(tickTimer);
      clearInterval(refreshTimer);
    };
  }, [language]);

  const leaderPoints = contestants.reduce((max, c) => Math.max(max, c.points), 0);
  const nextQuestionTime = getNextQuestionTime(now);
  const countdownText = formatCountdown(nextQuestionTime, now, t('anyMomentNow'));

  const pickPhoto = (file: File | null) => {
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  };

  const markAttempted = () => {
    if (question) localStorage.setItem(ATTEMPTED_KEY, question.id);
    setAlreadyAttempted(true);
  };

  const describeResult = (res: { correct: boolean; won: boolean }) => {
    if (res.won) return t('correctFirstResult');
    if (res.correct) return t('correctNotFirstResult');
    return t('incorrectResult');
  };

  // Clears a stale saved identity, e.g. after an admin contest reset wiped
  // this contestant from the database but their browser still remembers them.
  const clearIdentity = () => {
    contestIdentity.clear();
    localStorage.removeItem(ATTEMPTED_KEY);
    setIdentity(null);
    setAnswerResult(null);
    setAlreadyAttempted(false);
  };

  // Answering when we already know who the visitor is.
  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identity || !question) return;
    setSubmitting(true);
    setAnswerResult(null);
    try {
      const res = await api.submitContestAnswer(identity.email, answer);
      markAttempted();
      setAnswerResult(describeResult(res));
      loadLeaderboard();
    } catch (err) {
      const message = err instanceof Error ? err.message : t('couldNotSubmitAnswer');
      if (message.includes('Subscribe to the contest')) {
        // Our saved identity no longer exists server-side (e.g. contest was
        // reset) — drop it so the join form reappears instead of a dead end.
        clearIdentity();
      } else {
        setAnswerResult(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // First-time visitor: join and answer in one step.
  const joinAndAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    if (!photoFile) {
      setJoinError(t('addPhotoToJoin'));
      return;
    }
    setJoining(true);
    try {
      const { url: imageUrl } = await api.uploadContestPhoto(photoFile);
      await api.subscribeContest(name, email, phone, imageUrl);
      const newIdentity = { name, email, phone, imageUrl };
      contestIdentity.set(newIdentity);
      setIdentity(newIdentity);
      loadLeaderboard();

      if (question) {
        const res = await api.submitContestAnswer(email, answer);
        markAttempted();
        setAnswerResult(describeResult(res));
        loadLeaderboard();
      }
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : t('couldNotJoinContest'));
    } finally {
      setJoining(false);
    }
  };

  // Pre-register with no question live yet (no answer to submit).
  const joinOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError('');
    if (!photoFile) {
      setJoinError(t('addPhotoToJoin'));
      return;
    }
    setJoining(true);
    try {
      const { url: imageUrl } = await api.uploadContestPhoto(photoFile);
      await api.subscribeContest(name, email, phone, imageUrl);
      const newIdentity = { name, email, phone, imageUrl };
      contestIdentity.set(newIdentity);
      setIdentity(newIdentity);
      setShowJoinForm(false);
      loadLeaderboard();
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : t('couldNotJoinContest'));
    } finally {
      setJoining(false);
    }
  };

  const toggleHistory = () => {
    if (!showHistory && history.length === 0) {
      api.getContestHistory().then(setHistory);
    }
    setShowHistory((v) => !v);
  };

  const photoPicker = (
    <div className="flex items-center gap-2">
      {photoPreview && (
        <img
          src={photoPreview}
          alt=""
          className="w-9 h-9 rounded-full object-cover border border-line flex-shrink-0"
        />
      )}
      <label className="input text-sm flex-1 cursor-pointer flex items-center text-ink/50">
        {photoFile ? photoFile.name : t('choosePhoto')}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => pickPhoto(e.target.files?.[0] ?? null)}
          className="hidden"
        />
      </label>
    </div>
  );

  return (
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg text-ink">{t('winnerOfMonth')}</h3>
        <span className="badge bg-amber text-midnight">$100</span>
      </div>
      <p className="text-xs text-ink/60 mt-1">{t('contestIntro')}</p>
      {!periodEnded && !question?.answered && (
        <p className="text-xs font-mono text-ink/80 mt-2 flex flex-wrap items-center gap-1.5">
          <span>{t('newQuestionAt', { countdown: '__COUNTDOWN__' }).split('__COUNTDOWN__')[0]}</span>
          <span className="inline-block rounded bg-amber px-2 py-0.5 font-bold tabular-nums text-midnight">
            {countdownText}
          </span>
          <span>{t('newQuestionAt', { countdown: '__COUNTDOWN__' }).split('__COUNTDOWN__')[1]}</span>
        </p>
      )}

      {celebratedWinner && <div className="mt-4">
            <div className={celebratedWinner ? "relative isolate overflow-hidden rounded-xl border border-amber/70 bg-gradient-to-b from-amber/15 via-surface to-amber/10 px-3 py-5 text-center shadow-lg" : "text-center py-2"}>
              {celebratedWinner ? (
                <>
                  <style>{`
                    @keyframes winner-confetti { 0% { transform: translateY(-20px) rotate(0deg); opacity: 0; } 15% { opacity: .85; } 85% { opacity: .65; } 100% { transform: translateY(290px) rotate(320deg); opacity: 0; } }
                    @keyframes winner-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
                    .winner-confetti { animation: winner-confetti 5s linear infinite; }
                    .winner-trophy { animation: winner-float 3s ease-in-out infinite; }
                    @media (prefers-reduced-motion: reduce) { .winner-confetti { display:none; } .winner-trophy { animation:none; } }
                  `}</style>
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                    {Array.from({ length: 20 }, (_, i) => (
                      <span key={i} className="winner-confetti absolute top-0 rounded-sm" style={{ left: `${(i * 37) % 100}%`, width: 4 + i % 4, height: 7 + i % 5, backgroundColor: ['#f5b942','#ff7849','#fff1a6','#d6a4ff','#5ed6bc'][i % 5], animationDelay: `-${i * .37}s` }} />
                    ))}
                  </div>
                  <p aria-hidden="true" className="winner-trophy text-4xl">✨ 🏆 ✨</p>
                  {celebratedWinner.imageUrl && <img src={celebratedWinner.imageUrl} alt="" className="mx-auto mt-3 h-20 w-20 rounded-full border-4 border-amber object-cover shadow-[0_0_24px_rgba(245,185,66,0.45)]" />}
                  <p className="mt-3 text-xs font-bold uppercase tracking-widest text-amber">{language === 'ht' ? 'Felisitasyon!' : language === 'fr' ? 'Félicitations !' : 'Congratulations!'}</p>
                  {winnerMonthLabel && <p className="mt-2 text-sm font-semibold text-amber">{language === 'ht' ? 'Gayan ' + winnerMonthLabel : language === 'fr' ? 'Gagnant — ' + winnerMonthLabel : 'Winner — ' + winnerMonthLabel}</p>}
                  <p className="mt-2 text-base text-ink">
                    <span aria-hidden="true">🔥 </span><strong className="text-xl">{celebratedWinner.name}</strong>
                    {language === 'ht' ? ` genyen ak ${celebratedWinner.points} pwen!` : language === 'fr' ? ` a gagné avec ${celebratedWinner.points} points !` : ` won with ${celebratedWinner.points} points!`}<span aria-hidden="true"> 🎉</span>
                  </p>
                  <span className="mt-3 inline-block rounded-full bg-amber px-5 py-1.5 text-lg font-bold text-midnight">$100</span>
                </>
              ) : (
                <p className="text-sm text-ink mt-1">{t('contestEndedNoWinner')}</p>
              )}
              
            </div>

      </div>}
      <div className="mt-4">
        <div className="bg-chalk border border-line rounded-sm p-3">
          {periodEnded ? (
            <p className="text-center text-xs text-ink/70">{t('waitingForAdminReset')}</p>
          ) : !question ? (
            <>
              <p className="text-xs text-ink/50">
                {t('noQuestionYetCheckBack', { countdown: countdownText })}
              </p>
            </>
          ) : (
            <>
              <p className="text-[11px] font-mono uppercase tracking-wide text-amber">
                {question.subject}
              </p>
              <p className="text-sm text-ink mt-0.5">{question.questionText}</p>

              {question.answered ? (
                <div className="mt-3">
                  <p className="text-xs text-ink/60">
                    {t('alreadyAnsweredBy', { winner: question.winnerName ?? '' }).split('.')[0]}.
                  </p>
                  <div className="mt-3 border-t border-line pt-3" role="timer" aria-label={language === 'ht' ? 'Tan ki rete pou pwochen kesyon an' : language === 'fr' ? 'Temps avant la prochaine question' : 'Time until next question'}>
                    <p className="text-xs font-semibold text-ink mb-2">
                      ⏳ {language === 'ht' ? 'Pwochen kesyon an ap disponib nan:'
                        : language === 'fr' ? 'La prochaine question sera disponible dans :'
                        : 'Next question available in:'}
                    </p>
                    <div className="flex gap-2">
                      {[
                        { value: String(Math.floor(Math.max(0, (nextQuestionTime.getTime() - now.getTime()) / 3600000))).padStart(2, '0'), label: language === 'ht' ? 'Èdtan' : language === 'fr' ? 'Heures' : 'Hours' },
                        { value: String(Math.floor(Math.max(0, (nextQuestionTime.getTime() - now.getTime()) % 3600000) / 60000)).padStart(2, '0'), label: language === 'ht' ? 'Minit' : language === 'fr' ? 'Minutes' : 'Minutes' },
                        { value: String(Math.floor(Math.max(0, (nextQuestionTime.getTime() - now.getTime()) % 60000) / 1000)).padStart(2, '0'), label: language === 'ht' ? 'Segonn' : language === 'fr' ? 'Secondes' : 'Seconds' },
                      ].map((part) => (
                        <div key={part.label} className="bg-black/5 border border-line rounded-md px-3 py-2 min-w-[68px] text-center">
                          <p className="font-bold text-lg tabular-nums text-ink">{part.value}</p>
                          <p className="text-[10px] text-ink/60">{part.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : answerResult ? (
                <p className="text-sm text-ink mt-2">{answerResult}</p>
              ) : alreadyAttempted ? (
                <p className="text-xs text-ink/50 mt-2">{t('alreadyAnsweredToday')}</p>
              ) : identity ? (
                <form onSubmit={submitAnswer} className="mt-2 space-y-2">
                  <input
                    required
                    placeholder={t('yourAnswerPlaceholder')}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    className="input text-sm"
                  />
                  <button disabled={submitting} className="btn-primary w-full text-sm">
                    {submitting ? t('submitting') : t('submitAnswer')}
                  </button>
                  <button
                    type="button"
                    onClick={clearIdentity}
                    className="w-full text-center text-[11px] text-ink/40 hover:text-ink"
                  >
                    {t('notYouSwitchAccount')}
                  </button>
                </form>
              ) : (
                <form onSubmit={joinAndAnswer} className="mt-2 space-y-2">
                  <input
                    required
                    placeholder={t('yourAnswerPlaceholder')}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    className="input text-sm"
                  />
                  <input
                    required
                    placeholder={t('yourName')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input text-sm"
                  />
                  <input
                    required
                    type="email"
                    placeholder={t('yourEmail')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input text-sm"
                  />
                  <input
                    required
                    placeholder={t('phoneNumberPlaceholder')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input text-sm"
                  />
                  {photoPicker}
                  {joinError && <p className="text-coral text-xs">{joinError}</p>}
                  <button disabled={joining} className="btn-primary w-full text-sm">
                    {joining ? t('submitting') : t('joinSubmitAnswer')}
                  </button>
                </form>
              )}
            </>
          )}
          {(periodEnded || !question || question.answered) && (
            <>
              {identity && (
                <button
                  onClick={clearIdentity}
                  className="mt-2 text-[11px] text-ink/40 hover:text-ink"
                >
                  {t('notYouSwitchAccount')}
                </button>
              )}
              {!identity && (
                <div className="mt-3">
                  {!showJoinForm ? (
                    <button
                      onClick={() => setShowJoinForm(true)}
                      className="w-full rounded-lg bg-amber px-4 py-4 text-sm font-bold text-midnight shadow-lg ring-2 ring-amber/50 ring-offset-2 ring-offset-surface motion-safe:animate-pulse hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber"
                    >
                      <span aria-hidden="true">🚀 </span>{t('joinNowToBeReady')}
                    </button>
                  ) : (
                    <form onSubmit={joinOnly} className="space-y-2">
                      <input
                        required
                        placeholder={t('yourName')}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="input text-sm"
                      />
                      <input
                        required
                        type="email"
                        placeholder={t('yourEmail')}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input text-sm"
                      />
                      <input
                        required
                        placeholder={t('phoneNumberPlaceholder')}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="input text-sm"
                      />
                      {photoPicker}
                      {joinError && <p className="text-coral text-xs">{joinError}</p>}
                      <button disabled={joining} className="btn-primary w-full text-sm">
                        {joining ? t('joining') : t('joinNow')}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-5">
        <p className="text-[11px] font-mono uppercase tracking-wide text-ink/40 mb-2">
          {t('leaderboard')}
        </p>
        {loading ? (
          <p className="text-xs text-ink/40">{t('loadingEllipsisShort')}</p>
        ) : contestants.length === 0 ? (
          <p className="text-xs text-ink/40">{t('noContestantsYet')}</p>
        ) : (
          <div className="space-y-2">
            {contestants.map((c, i) => {
              const pct = leaderPoints > 0 ? Math.min(100, (c.points / leaderPoints) * 100) : 0;
              const isLeader = leaderPoints > 0 && c.points === leaderPoints;
              const isExpanded = expandedId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setExpandedId(isExpanded ? null : c.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-ink/40 w-4 flex-shrink-0">
                      {i + 1}
                    </span>
                    <img
                      src={c.imageUrl}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover border border-line flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-ink truncate">{c.name}{isLeader ? ' 👑' : ''}</span>
                        <span className="text-xs font-mono text-ink/50 flex-shrink-0">
                          {t('pts', { points: c.points })}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 bg-line rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <p className="ml-12 mt-1 text-[11px] text-ink/60">{leaderPoints === 0 ? t('rankingNoPoints') : isLeader ? t(periodEnded ? 'rankingTopScore' : 'rankingLeader') : t('rankingBehind', { points: leaderPoints - c.points })}</p>
                  {isExpanded && (
                    <div className="mt-1.5 ml-6 pl-2 border-l-2 border-line text-xs text-ink/50 space-y-0.5">
                      <p>{t('rankHash', { rank: i + 1 })}</p>
                      <p>
                        {t('joinedOn', {
                          date: new Date(c.subscribedAt).toLocaleDateString(locale, {
                            dateStyle: 'medium',
                          }),
                        })}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        onClick={toggleHistory}
        className="mt-4 w-full text-center text-xs text-ink/50 hover:text-ink"
      >
        {showHistory ? t('hidePastWinners') : t('seePastWinners')}
      </button>
      {showHistory && (
        <div className="mt-2 space-y-1.5">
          {history.length === 0 ? (
            <p className="text-xs text-ink/40 text-center">{t('noPastWinnersYet')}</p>
          ) : (
            history.map((h) => (
              <div key={h.id} className="flex items-center gap-2 text-xs text-ink/60">
                <img
                  src={h.contestantImageUrl}
                  alt=""
                  className="w-5 h-5 rounded-full object-cover border border-line flex-shrink-0"
                />
                <span className="flex-1 truncate">{h.contestantName}</span>
                <span className="font-mono">{h.periodMonth}</span>
                <span className="font-mono">{t('pts', { points: h.points })}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
