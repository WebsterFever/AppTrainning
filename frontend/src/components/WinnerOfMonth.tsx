import { useEffect, useState } from 'react';
import { api, ContestantEntry, participantToken, type ParticipantProfile, CurrentQuestion, MonthlyWinnerEntry } from '../lib/api';
import { getNextQuestionTime } from '../lib/contestSchedule';
import { useLanguage, localeFor } from '../lib/i18n';

import ParticipantAccount from './ParticipantAccount';

const ATTEMPTED_KEY = 'classboard_contest_attempted_question';

export default function WinnerOfMonth() {
  const { language, t } = useLanguage();
  const locale = localeFor(language);
  const [configured, setConfigured] = useState(false);
  const [goal, setGoal] = useState(0);
  const [prizeCents, setPrizeCents] = useState(10000);
  const money = (cents: number) => ', setPeriodEnded] = useState(false);
  const [monthWinner, setMonthWinner] = useState<
    { name: string; imageUrl: string; points: number } | undefined
  >(undefined);
  const [contestants, setContestants] = useState<ContestantEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState<ParticipantProfile | null>(null);
  const [question, setQuestion] = useState<CurrentQuestion | null>(null);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [answer, setAnswer] = useState('');
  const [answerResult, setAnswerResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
        setConfigured(data.configured);
        setGoal(data.goal);
        setPrizeCents(data.prizeCents ?? 10000);
        setMonthWinner(data.monthWinner);
        setContestants(data.contestants.filter((contestant) => contestant.points > 0));
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    loadLeaderboard();
    refreshHistory();
    if (participantToken.get()) api.getContestProfile().then(setIdentity).catch(() => participantToken.clear());
  }, []);

  // Re-fetch the question whenever the site language changes so it always
  // shows the version matching the current language — it's still the same
  // question/contest, just displayed differently.
  useEffect(() => {
    api.getCurrentQuestion(language).then(setQuestion);
  }, [language]);

  useEffect(() => {
    setAlreadyAttempted(!!question && localStorage.getItem(ATTEMPTED_KEY + ':' + identity?.id) === question.id);
  }, [question, identity?.id]);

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
  const remaining = Math.max(0, Math.ceil((nextQuestionTime.getTime() - now.getTime()) / 1000));
  const countdown = (next: boolean) => (
    <div className="rounded-xl border border-amber/50 bg-amber/5 p-3 text-center" role="timer">
      <p className="mb-3 text-base font-bold text-ink">⏳ {language === 'ht' ? (next ? 'Pwochen kesyon an ap disponib nan:' : 'Kesyon an ap disponib nan:') : language === 'fr' ? (next ? 'La prochaine question sera disponible dans :' : 'La question sera disponible dans :') : (next ? 'Next question available in:' : 'Question available in:')}</p>
      <div className="grid grid-cols-3 gap-2">
        {[
          [Math.floor(remaining / 3600), language === 'ht' ? 'Èdtan' : language === 'fr' ? 'Heures' : 'Hours'],
          [Math.floor(remaining % 3600 / 60), language === 'ht' ? 'Minit' : 'Minutes'],
          [remaining % 60, language === 'ht' ? 'Segonn' : language === 'fr' ? 'Secondes' : 'Seconds'],
        ].map(([value, label]) => (
          <div key={label} className="min-w-0 rounded-lg border border-amber/50 bg-surface px-1 py-3 shadow-sm">
            <p className="text-3xl font-extrabold tabular-nums text-amber-700 dark:text-amber sm:text-4xl">{String(value).padStart(2, '0')}</p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink/80">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );

  const markAttempted = () => {
    if (question) localStorage.setItem(ATTEMPTED_KEY + ':' + identity?.id, question.id);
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
    participantToken.clear();
    setIdentity(null);
    setAnswerResult(null);
    setAlreadyAttempted(false);
  };

  const changeIdentity = (profile: ParticipantProfile | null) => {
    setIdentity(profile);
    setAnswerResult(null);
    setAnswer('');
    loadLeaderboard();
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
      refreshHistory();
      api.getContestProfile().then(setIdentity).catch(() => {});
    } catch (err) {
      const message = err instanceof Error ? err.message : t('couldNotSubmitAnswer');
      if (message.includes('Subscribe to the contest') || message.includes('Session expired') || message.includes('Please log in')) {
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

  const toggleHistory = () => {
    if (!showHistory && history.length === 0) {
      api.getContestHistory().then(setHistory);
    }
    setShowHistory((v) => !v);
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg text-ink">{configured ? (language === 'ht' ? 'Konpetisyon' : language === 'fr' ? 'Concours' : 'Competition') : t('winnerOfMonth')}</h3>
        <span className="badge bg-amber text-midnight">{money(prizeCents)}</span>
      </div>
      <p className="text-xs text-ink/60 mt-1">{configured ? (language === 'ht' ? `Premye moun ki rive nan ${goal} pwen genyen. Premye bon repons chak jou: 10 pwen.` : language === 'fr' ? `Le premier à atteindre ${goal} points gagne. Première bonne réponse chaque jour : 10 points.` : `First to reach ${goal} points wins. First correct answer each day: 10 points.`) : t('contestIntro')}</p>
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
              {countdown(false)}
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
                  <div className="mt-3">{countdown(true)}</div>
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

                </form>
              ) : null}
            </>
          )}
          <ParticipantAccount profile={identity} onChange={changeIdentity} />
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
              const pct = goal > 0 ? Math.min(100, (c.points / goal) * 100) : 0;
              const isLeader = leaderPoints > 0 && i === 0;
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
                  {isLeader && <p className="ml-12 mt-1 text-[11px] text-ink/60">{t(periodEnded ? 'rankingTopScore' : 'rankingLeader')}</p>}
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
 + (cents / 100).toLocaleString(locale, { maximumFractionDigits: 2 });
  const [periodEnded, setPeriodEnded] = useState(false);
  const [monthWinner, setMonthWinner] = useState<
    { name: string; imageUrl: string; points: number } | undefined
  >(undefined);
  const [contestants, setContestants] = useState<ContestantEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState<ParticipantProfile | null>(null);
  const [question, setQuestion] = useState<CurrentQuestion | null>(null);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [answer, setAnswer] = useState('');
  const [answerResult, setAnswerResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
        setContestants(data.contestants.filter((contestant) => contestant.points > 0));
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    loadLeaderboard();
    refreshHistory();
    if (participantToken.get()) api.getContestProfile().then(setIdentity).catch(() => participantToken.clear());
  }, []);

  // Re-fetch the question whenever the site language changes so it always
  // shows the version matching the current language — it's still the same
  // question/contest, just displayed differently.
  useEffect(() => {
    api.getCurrentQuestion(language).then(setQuestion);
  }, [language]);

  useEffect(() => {
    setAlreadyAttempted(!!question && localStorage.getItem(ATTEMPTED_KEY + ':' + identity?.id) === question.id);
  }, [question, identity?.id]);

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
  const monthParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric' }).formatToParts(now);
  const contestYear = Number(monthParts.find(p => p.type === 'year')?.value);
  const contestMonth = Number(monthParts.find(p => p.type === 'month')?.value);
  const goal = new Date(Date.UTC(contestYear, contestMonth, 0)).getUTCDate() * 10;
  const nextQuestionTime = getNextQuestionTime(now);
  const remaining = Math.max(0, Math.ceil((nextQuestionTime.getTime() - now.getTime()) / 1000));
  const countdown = (next: boolean) => (
    <div className="rounded-xl border border-amber/50 bg-amber/5 p-3 text-center" role="timer">
      <p className="mb-3 text-base font-bold text-ink">⏳ {language === 'ht' ? (next ? 'Pwochen kesyon an ap disponib nan:' : 'Kesyon an ap disponib nan:') : language === 'fr' ? (next ? 'La prochaine question sera disponible dans :' : 'La question sera disponible dans :') : (next ? 'Next question available in:' : 'Question available in:')}</p>
      <div className="grid grid-cols-3 gap-2">
        {[
          [Math.floor(remaining / 3600), language === 'ht' ? 'Èdtan' : language === 'fr' ? 'Heures' : 'Hours'],
          [Math.floor(remaining % 3600 / 60), language === 'ht' ? 'Minit' : 'Minutes'],
          [remaining % 60, language === 'ht' ? 'Segonn' : language === 'fr' ? 'Secondes' : 'Seconds'],
        ].map(([value, label]) => (
          <div key={label} className="min-w-0 rounded-lg border border-amber/50 bg-surface px-1 py-3 shadow-sm">
            <p className="text-3xl font-extrabold tabular-nums text-amber-700 dark:text-amber sm:text-4xl">{String(value).padStart(2, '0')}</p>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-ink/80">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );

  const markAttempted = () => {
    if (question) localStorage.setItem(ATTEMPTED_KEY + ':' + identity?.id, question.id);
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
    participantToken.clear();
    setIdentity(null);
    setAnswerResult(null);
    setAlreadyAttempted(false);
  };

  const changeIdentity = (profile: ParticipantProfile | null) => {
    setIdentity(profile);
    setAnswerResult(null);
    setAnswer('');
    loadLeaderboard();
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
      if (message.includes('Subscribe to the contest') || message.includes('Session expired') || message.includes('Please log in')) {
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

  const toggleHistory = () => {
    if (!showHistory && history.length === 0) {
      api.getContestHistory().then(setHistory);
    }
    setShowHistory((v) => !v);
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg text-ink">{t('winnerOfMonth')}</h3>
        <span className="badge bg-amber text-midnight">$100</span>
      </div>
      <p className="text-xs text-ink/60 mt-1">{t('contestIntro')}</p>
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
              {countdown(false)}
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
                  <div className="mt-3">{countdown(true)}</div>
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

                </form>
              ) : null}
            </>
          )}
          <ParticipantAccount profile={identity} onChange={changeIdentity} />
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
              const pct = goal > 0 ? Math.min(100, (c.points / goal) * 100) : 0;
              const isLeader = leaderPoints > 0 && i === 0;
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
                  {isLeader && <p className="ml-12 mt-1 text-[11px] text-ink/60">{t(periodEnded ? 'rankingTopScore' : 'rankingLeader')}</p>}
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
