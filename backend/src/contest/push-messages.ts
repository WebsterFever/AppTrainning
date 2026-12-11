export function contestPushMessage(language: string, points: number, kind: 'reminder' | 'published', questionId: string) {
  const reminder = kind === 'reminder';
  const messages = {
    ht: { title: reminder ? '⏰ Rete 10 minit!' : '🔥 Kesyon an disponib!', body: reminder ? `Pwochen kesyon an vo ${points} pwen. Prepare w!` : `Bay premye bon repons lan pou w genyen ${points} pwen!` },
    fr: { title: reminder ? '⏰ Plus que 10 minutes !' : '🔥 La question est disponible !', body: reminder ? `La prochaine question vaut ${points} points. Préparez-vous !` : `Soyez le premier à répondre correctement pour gagner ${points} points !` },
    en: { title: reminder ? '⏰ 10 minutes left!' : '🔥 The question is available!', body: reminder ? `The next question is worth ${points} points. Get ready!` : `Be the first to answer correctly and earn ${points} points!` },
  };
  return { ...messages[language === 'fr' ? 'fr' : language === 'en' ? 'en' : 'ht'], tag: `contest-${questionId}-${kind}` };
}
