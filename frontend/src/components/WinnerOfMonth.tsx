import { useEffect as useScheduleEffect, useState as useScheduleState } from 'react';
import ContestNotifications from './ContestNotifications';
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
  const money = (cents: number) => String.fromCharCode(36) + (cents / 100).toLocaleString(locale, { maximumFractionDigits: 2 });
  const [periodEnded, setPeriodEnded] = useState(false);
  const [monthWinner, setMonthWinner] = useState<
    { name: string; imageUrl: string; points: number } | undefined
  >(undefined);
  const [contestants, setContestants] = useState<ContestantEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [identity, setIdentity] = useState<ParticipantProfile | null>(null);
  const [upcoming, setUpcoming] = useState<{ scheduledAt: string; pointValue: number } | null>(null);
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
  }, [question?.id, identity?.id]);

  useEffect(() => { setAnswerResult(null); setAnswer(''); }, [question?.id]);

  // Tick the countdown every second, and periodically re-check for a newly
  // posted question so the widget updates without a manual page reload.
  useEffect(() => {
    let active = true;
    const refresh = () => { api.getUpcomingQuestion().then(q => { if (active) setUpcoming(q); }).catch(() => {}); api.getCurrentQuestion(language).then(q => { if (active) setQuestion(q); }).catch(() => {}); loadLeaderboard().catch(() => {}); refreshHistory(); };
    refresh();
    const bonusTimer = setInterval(refresh, 5000);
    const tickTimer = setInterval(() => setNow(new Date()), 1000);
    const refreshTimer = setInterval(() => {
      api.getCurrentQuestion(language).then(setQuestion);
      loadLeaderboard();
      refreshHistory();
    }, 60000);
    return () => {
      active = false;
      clearInterval(bonusTimer);
      clearInterval(tickTimer);
      clearInterval(refreshTimer);
    };
  }, [language]);

  const leaderPoints = contestants.reduce((max, c) => Math.max(max, c.points), 0);
  const nextQuestionTime = upcoming && new Date(upcoming.scheduledAt).getTime() > now.getTime() ? new Date(upcoming.scheduledAt) : getNextQuestionTime(now);
  const bonus = upcoming && upcoming.pointValue > 10 && new Date(upcoming.scheduledAt).getTime() > now.getTime() ? upcoming : null;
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
    if (res.won) return language === 'ht' ? `Bravo! Ou genyen ${question?.pointValue ?? 10} pwen!` : language === 'fr' ? `Bravo ! Vous gagnez ${question?.pointValue ?? 10} points !` : `Congratulations! You earned ${question?.pointValue ?? 10} points!`;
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
      <p className="text-xs text-ink/60 mt-1">{configured ? (language === 'ht' ? `Premye moun ki rive nan ${goal} pwen genyen. Premye bon repons lan genyen pwen kesyon an.` : language === 'fr' ? `Le premier à atteindre ${goal} points gagne. La première bonne réponse rapporte les points de la question.` : `First to reach ${goal} points wins. First correct answer earns the question’s points.`) : t('contestIntro')}</p>
      <ContestNotifications signedIn={!!identity} />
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
                  <span className="mt-3 inline-block rounded-full bg-amber px-5 py-1.5 text-lg font-bold text-midnight">{money(periodEnded && monthWinner ? 10000 : latestWinner?.prizeCents ?? 10000)}</span>
                </>
              ) : (
                <p className="text-sm text-ink mt-1">{t('contestEndedNoWinner')}</p>
              )}
              
            </div>

      </div>}
      {configured && !periodEnded && <section className="mt-4 rounded-xl border border-amber bg-amber/10 p-4 text-center" aria-live="polite">
        <h4 className="font-bold text-ink">{language === 'ht' ? 'Konpetisyon aktyèl la' : language === 'fr' ? 'Concours en cours' : 'Current competition'}</h4>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-surface p-2"><p className="text-xs text-ink/70">{language === 'ht' ? 'Objektif' : language === 'fr' ? 'Objectif' : 'Target'}</p><p className="text-2xl font-extrabold text-ink">{goal.toLocaleString(locale)}</p><p className="text-xs text-ink/70">{language === 'ht' ? 'pwen' : 'points'}</p></div>
          <div className="rounded-lg bg-surface p-2"><p className="text-xs text-ink/70">{language === 'ht' ? 'Pri pou genyen' : language === 'fr' ? 'Prix à gagner' : 'Prize to win'}</p><p className="text-2xl font-extrabold text-amber-700 dark:text-amber">{money(prizeCents)}</p></div>
        </div>
        <p className="mt-3 text-sm text-ink">{language === 'ht' ? 'Premye moun ki rive nan objektif la genyen!' : language === 'fr' ? 'Le premier à atteindre cet objectif gagne !' : 'First to reach the target wins!'}</p>
      </section>}
      {bonus && !periodEnded && <section className="mt-4 rounded-xl border border-amber bg-[#111a35] p-4 text-center text-white" aria-live="polite">
        <h4 className="font-bold text-amber">🔥 {language === 'ht' ? 'PWOCHEN KESYON BONIS' : language === 'fr' ? 'PROCHAINE QUESTION BONUS' : 'UPCOMING BONUS QUESTION'} 🔥</h4>
        <p className="my-3 text-4xl font-extrabold text-amber">{bonus.pointValue} {language === 'ht' ? 'PWEN' : 'POINTS'}</p>
        <p>{language === 'ht' ? `Prepare w! Pwochen kesyon an ap vo ${bonus.pointValue} pwen!` : language === 'fr' ? `Préparez-vous ! La prochaine question vaut ${bonus.pointValue} points !` : `Get ready! The next question is worth ${bonus.pointValue} points!`}</p>
        <p className="my-3 text-sm">{language === 'ht' ? `Premye moun ki bay bon repons lan ap genyen ${bonus.pointValue} pwen.` : language === 'fr' ? `La première bonne réponse rapporte ${bonus.pointValue} points.` : `The first correct answer earns ${bonus.pointValue} points.`}</p>
        <p className="text-sm">{language === 'ht' ? 'Pwochen kesyon an ap disponib nan :' : language === 'fr' ? 'Prochaine question dans :' : 'Next question available in:'}</p>
        <div className="mt-2 grid grid-cols-3 gap-2">{[[Math.floor(remaining/3600),language === 'ht' ? 'Èdtan' : language === 'fr' ? 'Heures' : 'Hours'],[Math.floor(remaining%3600/60),language === 'ht' ? 'Minit' : 'Minutes'],[remaining%60,language === 'ht' ? 'Segonn' : language === 'fr' ? 'Secondes' : 'Seconds']].map(([value,label]) => <div key={label} className="rounded-lg border border-amber p-2"><p className="text-2xl font-bold text-amber tabular-nums">{String(value).padStart(2,'0')}</p><p className="text-xs">{label}</p></div>)}</div>
      </section>}
      {!bonus && question && !question.answered && upcoming && !periodEnded && <div className="mt-4">{countdown(true)}</div>}
      <div className="mt-4">
        <div className="bg-chalk border border-line rounded-sm p-3">
          {periodEnded ? (
            <p className="text-center text-xs text-ink/70">{t('waitingForAdminReset')}</p>
          ) : !question ? (
            <>
              {!bonus && countdown(false)}
            </>
          ) : (
            <>
              <p className="text-[11px] font-mono uppercase tracking-wide text-amber">
                {question.subject}
              </p>
              <p className="my-2 font-bold text-amber">{(question.pointValue ?? 10) > 10 ? '🔥 ' : ''}{question.pointValue ?? 10} {language === 'ht' ? 'pwen' : 'points'}</p>
              <p className="text-sm text-ink mt-0.5">{question.questionText}</p>

              {question.answered ? (
                <div className="mt-3">
                  <section key={question.id} className="relative isolate overflow-hidden rounded-xl border border-amber/70 bg-gradient-to-b from-amber/15 via-surface to-amber/10 px-3 py-5 text-center shadow-lg">
                    <style>{`@keyframes daily-confetti { 0% { transform: translateY(-20px) rotate(0); opacity:0 } 15% { opacity:.8 } 100% { transform:translateY(280px) rotate(300deg); opacity:0 } } .daily-confetti { animation:daily-confetti 2.5s ease-out 1 both } @media(prefers-reduced-motion:reduce){.daily-confetti{display:none}}`}</style>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                      {Array.from({length:18}, (_,i) => <span key={i} className="daily-confetti absolute top-0 rounded-sm" style={{left: `${(i*37)%100}%`,width:5,height:9,backgroundColor:['#f5b942','#fff1a6','#d6a4ff','#5ed6bc'][i%4],animationDelay:`${i*.06}s`}} />)}
                    </div>
                    <div className="relative">
                      <h4 className="text-lg font-bold text-amber">🏆 {language === 'ht' ? 'Gayan kesyon jodi a' : language === 'fr' ? 'Gagnant du jour' : "Today's question winner"}</h4>
                      <div className="relative mx-auto mt-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-amber bg-surface text-3xl font-bold text-amber shadow-lg">
                        <span aria-hidden="true">{question.winnerName?.trim().charAt(0).toUpperCase() || '🏆'}</span>
                        {question.winnerImageUrl && <img src={question.winnerImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" onError={e => {e.currentTarget.style.display='none'}} />}
                      </div>
                      <p className="mt-3 text-xl font-bold text-ink">{question.winnerName}</p>
                      <p className="mt-1 text-sm text-ink/80">{language === 'ht' ? 'Felisitasyon! Ou se premye moun ki bay bon repons lan.' : language === 'fr' ? 'Félicitations ! Vous avez donné la première bonne réponse.' : 'Congratulations! You were the first to answer correctly.'}</p>
                      <span className="mt-3 inline-block rounded-full bg-amber px-5 py-2 text-xl font-bold text-midnight">+{question.pointValue ?? 10} {language === 'ht' ? 'pwen' : 'points'}</span>
                      <p className="mt-3 text-sm font-semibold text-amber">🎉 {language === 'ht' ? 'Bravo, kontinye konsa!' : language === 'fr' ? 'Bravo, continuez ainsi !' : 'Well done, keep it up!'}</p>
                    </div>
                  </section>
                  <div className="mt-3">{!bonus && countdown(true)}</div>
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
                          {configured ? c.points + ' / ' + goal : t('pts', { points: c.points })}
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

      <WeeklyPointsSchedule />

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
                <span className="font-mono">{t('pts', { points: h.points })}</span><span>{money(h.prizeCents ?? 10000)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function WeeklyPointsSchedule() {
  const { language } = useLanguage();
  const lang = language === 'ht' || language === 'fr' ? language : 'en';
  const [weekly, setWeekly] = useScheduleState<Awaited<ReturnType<typeof api.getWeekly>>>(null);
  const [now, setNow] = useScheduleState(new Date());
  useScheduleEffect(() => {
    let active = true;
    const refresh = () => {
      setNow(new Date());
      void api.getWeekly().then(value => { if (active) setWeekly(value); }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  if (!weekly?.published) return null;
  const labels = {
    ht: ['Dimanch','Lendi','Madi','Mèkredi','Jedi','Vandredi','Samdi'],
    fr: ['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'],
    en: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
  };
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const dateKey = ['year','month','day'].map(k => today.find(p => p.type === k)?.value).join('-');
  return <section className="mt-5 rounded-xl border border-amber/40 bg-surface p-4 text-ink">
    <h3 className="font-bold text-amber">📅 {lang==='ht'?'Pwogram semèn nan':lang==='fr'?'Programme de la semaine':'Weekly schedule'}</h3>
    <p className="mt-1 text-xs text-ink/60">{weekly.category[lang]}</p>
    <div className="mt-3 space-y-1">
      {labels[lang].map((day,i) => {
        const date = new Date(weekly.week + 'T00:00:00Z');
        date.setUTCDate(date.getUTCDate()+i);
        const current = date.toISOString().slice(0,10) === dateKey;
        const points = weekly.points?.[String(i)] ?? 10;
        return <div key={i} className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm" style={current?{background:'rgba(233,162,59,.13)',border:'1px solid #b88a43'}:{border:'1px solid transparent'}}>
          <span>{day}{current && <small className="ml-1 text-ink/60"> · {lang==='ht'?'Jodi a':lang==='fr'?"Aujourd’hui":'Today'}</small>}</span>
          <strong className="shrink-0 text-amber">{points} {lang==='ht'?'pwen':'pts'}</strong>
        </div>;
      })}
    </div>
  </section>;
}
