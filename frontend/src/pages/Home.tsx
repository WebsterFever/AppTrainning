import { useEffect, useState, useMemo, useCallback } from 'react';
import { api, ClassItem, MonthlyWinnerEntry } from '../lib/api';
import ClassCard from '../components/ClassCard';
import { ClassCardSkeleton } from '../components/Skeletons';
import Header from '../components/Header';
import Footer from '../components/Footer';
import TechnologyAside from '../components/TechnologyAside';
import WinnerOfMonth from '../components/WinnerOfMonth';
import { useLanguage, type TranslationKey } from '../lib/i18n';

// Constants
const SECTION_IDS = {
  UPCOMING: 'upcoming-classes',
  PAST: 'past-classes',
} as const;

const HERO_IMAGE = {
  URL: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=1800&q=85',
  ALT: 'Modern technology and software development',
} as const;


const calculateTotalRegistrations = (classes: ClassItem[]): number =>
  classes.reduce((total, classItem) => total + classItem.registrationCount, 0);

// Sub-components
const HeroBadge: React.FC = () => {
  const { t } = useLanguage();
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/75 px-4 py-2 font-mono text-[10px] uppercase tracking-widest text-ink shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white sm:text-xs">
      <span className="h-2 w-2 rounded-full bg-sage" />
      {t('liveTechTraining')}
    </span>
  );
};

const HeroFeatures: React.FC = () => {
  const { t } = useLanguage();
  const features: TranslationKey[] = ['heroFeatureLiveZoom', 'heroFeatureHandsOn', 'heroFeatureIndustry'];
  return (
    <div className="mt-7 flex flex-wrap gap-2 sm:gap-3">
      {features.map((key) => (
        <span
          key={key}
          className="rounded-full border border-line bg-white/75 px-4 py-2 text-xs text-ink shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white sm:text-sm"
        >
          {t(key)}
        </span>
      ))}
    </div>
  );
};

const StatsDisplay: React.FC<{ stats: { upcoming: number; past: number; registrations: number } }> = ({ stats }) => {
  const { t } = useLanguage();
  const items: { label: string; value: number }[] = [
    { label: t('statUpcoming'), value: stats.upcoming },
    { label: t('statCompleted'), value: stats.past },
    { label: t('statRegistrations'), value: stats.registrations },
  ];
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((stat) => (
        <div
          key={stat.label}
          className="min-w-0 rounded-xl border border-line bg-surface px-2 py-4 text-center shadow-sm sm:px-3"
        >
          <strong className="block text-xl text-ink sm:text-2xl">{stat.value}</strong>
          <span className="block truncate font-mono text-[8px] uppercase tracking-wide text-ink/50 sm:text-[10px]">
            {stat.label}
          </span>
        </div>
      ))}
    </div>
  );
};

const WinnerCard: React.FC<{ winner: MonthlyWinnerEntry }> = ({ winner }) => {
  const { t, language } = useLanguage();
  const locale = language === 'fr' ? 'fr-FR' : language === 'ht' ? 'ht-HT' : 'en-US';
  const month = new Date(winner.periodMonth + '-01T12:00:00Z');
  const monthLabel = Number.isNaN(month.getTime()) ? winner.periodMonth :
    language === 'ht' ? ['Janvye','Fevriye','Mas','Avril','Me','Jen','Jiyè','Out','Septanm','Oktòb','Novanm','Desanm'][month.getUTCMonth()] + ' ' + month.getUTCFullYear() :
    month.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border-2 border-amber/60 bg-amber/5 p-5 text-center shadow-md">
      <div className="text-4xl">🏆</div>
      <div className="mx-auto mt-3 flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-amber/30 bg-surface shadow-md">
        {winner.contestantImageUrl ? <img src={winner.contestantImageUrl} alt={winner.contestantName} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <span className="text-3xl">👤</span>}
      </div>
      <h3 className="mt-4 font-display text-2xl font-semibold text-ink">{winner.contestantName} 👑</h3>
      <p className="mt-1 font-mono text-xs text-ink/60">{monthLabel}</p>
      <div className="mt-4 rounded-xl bg-amber px-4 py-3 text-midnight">
        <strong className="block text-xl">{t('pts', { points: winner.points })}</strong>
        <span className="block text-2xl font-semibold">${((winner.prizeCents ?? 10000) / 100).toLocaleString(locale)}</span>
        <span className="text-xs">{winner.prizeCents != null ? (language === 'ht' ? 'Gayan' : language === 'fr' ? 'Gagnant' : 'Winner') : t('winnerOfTheMonth')}</span>
      </div>
    </div>
  );
};

const SchoolShowcase: React.FC = () => {
  const { language } = useLanguage();
  const copy = {
    ht: { title: 'Aprann jodi a. Kreye avni w demen.', body: 'Devlope konpetans ou nan teknoloji ak zouti dijital pou prepare avni w.', cta: 'Dekouvri fòmasyon nou yo', areas: 'Domèn pou w eksplore', cards: [['Entèlijans atifisyèl', 'ChatGPT, zouti AI ak automatisation'], ['Pwogramasyon', 'Devlopman entènèt ak lojisyèl'], ['Teknoloji dijital', 'Konpetans dijital ak pwodiktivite']], features: ['Klas an dirèk', 'Aprantisaj pratik', 'Kominote elèv'] },
    fr: { title: 'Apprenez aujourd’hui. Construisez votre avenir.', body: 'Développez vos compétences en technologie et avec les outils numériques pour préparer votre avenir.', cta: 'Découvrez nos formations', areas: 'Domaines à explorer', cards: [['Intelligence artificielle', 'ChatGPT, outils IA et automatisation'], ['Programmation', 'Développement web et logiciel'], ['Technologies numériques', 'Compétences numériques et productivité']], features: ['Cours en direct', 'Apprentissage pratique', 'Communauté étudiante'] },
    en: { title: 'Learn today. Build your future.', body: 'Develop technology and digital skills to prepare for your future.', cta: 'Explore our classes', areas: 'Areas to explore', cards: [['Artificial intelligence', 'ChatGPT, AI tools and automation'], ['Programming', 'Web and software development'], ['Digital technology', 'Digital skills and productivity']], features: ['Live classes', 'Hands-on learning', 'Student community'] },
  }[language];
  const icons = ['✦', '</>', '▦'];
  return (
    <section className="mt-8 hidden lg:block" aria-label="Webster Technology School">
      <div className="relative isolate overflow-hidden rounded-2xl border border-amber/30 bg-amber/5 px-6 py-7 text-ink shadow-sm dark:bg-slate-950 dark:text-white dark:shadow-lg">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-amber/15 via-white to-amber/5 dark:from-indigo-900/70 dark:via-slate-950 dark:to-slate-900" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 -z-10 h-64 w-64 rounded-full bg-amber/20 blur-3xl motion-safe:animate-pulse" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 text-amber opacity-20 dark:text-white dark:opacity-10" style={{backgroundImage:'radial-gradient(circle, currentColor 1px, transparent 1px)',backgroundSize:'24px 24px'}} />
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-800 dark:text-amber">Webster Technology School</p>
        <h3 className="mt-3 max-w-xl font-display text-3xl leading-tight xl:text-4xl">{copy.title}</h3>
        <p className="mt-3 max-w-lg text-sm leading-6 text-ink/70 dark:text-slate-300">{copy.body}</p>
        <a href="#upcoming-classes" className="mt-5 inline-flex items-center gap-3 rounded-lg bg-amber px-5 py-3 text-sm font-bold text-midnight transition hover:-translate-y-0.5 hover:brightness-110">{copy.cta}<span aria-hidden="true">→</span></a>
      </div>
      <h4 className="mb-3 mt-6 font-display text-xl text-ink">{copy.areas}</h4>
      <div className="grid grid-cols-3 gap-3">
        {copy.cards.map(([title, description], i) => (
          <div key={title} className="min-w-0 rounded-xl border border-line bg-surface/80 p-4 transition hover:-translate-y-1 hover:border-amber/60 hover:shadow-md">
            <span aria-hidden="true" className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-amber/10 font-mono text-xl font-bold text-amber">{icons[i]}</span>
            <h5 className="mt-3 text-sm font-semibold text-ink">{title}</h5>
            <p className="mt-1 text-xs leading-5 text-ink/60">{description}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
        {copy.features.map((feature, i) => <div key={feature} className="flex items-center justify-center gap-2 text-center text-xs font-medium text-ink/75"><span aria-hidden="true" className="text-amber">{['◉','✓','◇'][i]}</span>{feature}</div>)}
      </div>
    </section>
  );
};



const technologyFacts = [["1957","FORTRAN","FORTRAN te parèt an 1957 e li te vin youn nan premye langaj wo nivo ki te lajman itilize.","FORTRAN est apparu en 1957 et est devenu un des premiers langages de haut niveau largement utilisés.","FORTRAN appeared in 1957 and became one of the first widely used high-level languages."],["1966","ELIZA","ELIZA te simile konvèsasyon ak moun nan ane 1960 yo.","ELIZA simulait des conversations humaines dans les années 1960.","ELIZA simulated human conversation in the 1960s."],["1989","World Wide Web","Tim Berners-Lee te pwopoze World Wide Web la an 1989.","Tim Berners-Lee a proposé le Web en 1989.","Tim Berners-Lee proposed the World Wide Web in 1989."],["1991","Python","Premye vèsyon piblik Python te parèt an 1991.","La première version publique de Python est sortie en 1991.","Python's first public release appeared in 1991."],["1995","Java","Java te parèt an 1995.","Java est apparu en 1995.","Java was introduced in 1995."],["2005","Git","Linus Torvalds te kreye Git an 2005 pou jere vèsyon kòd.","Linus Torvalds a créé Git en 2005 pour gérer les versions du code.","Linus Torvalds created Git in 2005 for source version control."],["1991","Linux","Linus Torvalds te anonse pwojè Linux la an 1991.","Linus Torvalds a annoncé Linux en 1991.","Linus Torvalds announced Linux in 1991."],["2002","C#","Premye vèsyon C# te soti an 2002.","La première version de C# est sortie en 2002.","The first version of C# was released in 2002."],["1995","JavaScript","JavaScript te kreye an 1995 pou rann paj entènèt entèaktif.","JavaScript a été créé en 1995 pour rendre les pages web interactives.","JavaScript was created in 1995 to make web pages interactive."],["1971","Intel 4004","Intel 4004 te youn nan premye mikwopwosesè komèsyal yo.","L’Intel 4004 fut un des premiers microprocesseurs commerciaux.","The Intel 4004 was one of the first commercial microprocessors."],["1947","Transistor","Premye tranzistò ki te fonksyone nan Bell Labs te fèt an 1947.","Le premier transistor fonctionnel des Bell Labs date de 1947.","Bell Labs demonstrated a working transistor in 1947."],["1956","AI","Konferans Dartmouth an 1956 te ede etabli AI kòm yon domèn rechèch.","La conférence de Dartmouth en 1956 a contribué à établir l’IA comme domaine de recherche.","The 1956 Dartmouth workshop helped establish AI as a research field."],["1997","Deep Blue","Deep Blue te bat chanpyon echèk Garry Kasparov nan yon match an 1997.","Deep Blue a battu Garry Kasparov lors d’un match en 1997.","Deep Blue defeated chess champion Garry Kasparov in a match in 1997."],["2016","AlphaGo","AlphaGo te genyen yon match kont Lee Sedol an 2016.","AlphaGo a remporté un match contre Lee Sedol en 2016.","AlphaGo won a match against Lee Sedol in 2016."],["2017","Transformer","Achitekti Transformer te prezante an 2017.","L’architecture Transformer a été présentée en 2017.","The Transformer architecture was introduced in 2017."],["2022","ChatGPT","ChatGPT te lanse piblikman an novanm 2022.","ChatGPT a été lancé publiquement en novembre 2022.","ChatGPT launched publicly in November 2022."],["01","Binary","Yon bit ka reprezante 0 oswa 1.","Un bit peut représenter 0 ou 1.","A bit can represent 0 or 1."],["8","Byte","Yon byte estanda gen uit bit.","Un octet contient huit bits.","A standard byte contains eight bits."],["DNS","DNS","DNS ede tradui non domèn an adrès IP.","Le DNS aide à traduire les noms de domaine en adresses IP.","DNS helps translate domain names into IP addresses."],["HTTPS","HTTPS","HTTPS sèvi ak TLS pou pwoteje done pandan transmisyon.","HTTPS utilise TLS pour protéger les données en transit.","HTTPS uses TLS to protect data in transit."],["RAM","RAM","RAM òdinè pèdi done li lè kouran koupe.","La RAM volatile perd ses données sans alimentation.","Volatile RAM loses its data when power is removed."],["SSD","SSD","SSD pa bezwen disk mekanik k ap vire pou estoke done.","Un SSD n’utilise pas de disque mécanique tournant pour stocker les données.","An SSD stores data without spinning mechanical disks."],["SQL","SQL","SQL pèmèt nou poze kesyon sou done nan baz done relasyonèl.","SQL permet d’interroger les bases de données relationnelles.","SQL lets us query relational databases."],["API","API","Yon API defini fason diferan lojisyèl ka kominike.","Une API définit comment des logiciels peuvent communiquer.","An API defines how software systems can communicate."],["GPU","GPU","GPU ka egzekite anpil kalkil an paralèl.","Un GPU peut effectuer de nombreux calculs en parallèle.","A GPU can perform many calculations in parallel."],["GPS","GPS","GPS sèvi ak siyal satelit pou kalkile pozisyon.","Le GPS utilise des signaux satellites pour calculer une position.","GPS uses satellite signals to calculate position."],["QR","QR Code","Kòd QR ka estoke enfòmasyon nan de dimansyon.","Un code QR stocke des informations en deux dimensions.","A QR code stores information in two dimensions."],["2FA","2FA","Otantifikasyon ak de faktè ajoute yon dezyèm kalite prèv idantite.","L’authentification à deux facteurs ajoute une deuxième catégorie de preuve d’identité.","Two-factor authentication adds a second type of identity evidence."],["1961","Unimate","Unimate te kòmanse travay nan yon faktori General Motors an 1961.","Unimate a commencé à travailler dans une usine General Motors en 1961.","Unimate began working in a General Motors factory in 1961."],["2008","Android","Premye telefòn Android komèsyal te parèt an 2008.","Le premier téléphone Android commercial est apparu en 2008.","The first commercial Android phone appeared in 2008."],["2007","iPhone","Premye iPhone te prezante an 2007.","Le premier iPhone a été présenté en 2007.","The first iPhone was introduced in 2007."]];
const technologyDay = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const value = (type:string) => Number(parts.find(p=>p.type===type)?.value);
  return Math.floor(Date.UTC(value('year'),value('month')-1,value('day'))/86400000);
};
const DailyTechnologyFact: React.FC = () => {
  const {language}=useLanguage();
  const [day,setDay]=useState(technologyDay);
  useEffect(()=>{const timer=setInterval(()=>setDay(technologyDay()),1000);return ()=>clearInterval(timer);},[]);
  const index=((day-Math.floor(Date.UTC(2026,11,11)/86400000))%technologyFacts.length+technologyFacts.length)%technologyFacts.length;
  const fact=technologyFacts[index];
  const labels={ht:['Èske w te konnen?','DEKOUVÈT TEKNOLOJIK','Yon nouvo dekouvèt chak jou','Minwi • Toronto'],fr:['Le saviez-vous ?','DÉCOUVERTE TECHNOLOGIQUE','Une nouvelle découverte chaque jour','Minuit • Toronto'],en:['Did you know?','TECHNOLOGY DISCOVERY','A new discovery every day','Midnight • Toronto']}[language];
  return <article className="relative isolate mt-6 overflow-hidden rounded-3xl border border-amber/40 bg-slate-950 p-6 text-white shadow-xl">
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-950 via-slate-950 to-slate-900"/>
    <div aria-hidden="true" className="absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full bg-amber/20 blur-3xl"/>
    <div className="flex items-center justify-between gap-3"><span className="font-mono text-[10px] tracking-widest text-amber">✦ WEBSTER TECHNOLOGY SCHOOL</span><span className="rounded-full border border-amber/40 px-3 py-1 font-mono text-xs text-amber">{String(index+1).padStart(2,'0')} / {technologyFacts.length}</span></div>
    <div className="mt-5 flex items-center gap-3"><span className="rounded-xl border border-amber/30 bg-amber/10 p-3 text-2xl">💡</span><div><h4 className="font-display text-2xl text-white">{labels[0]}</h4><p className="mt-1 font-mono text-[10px] tracking-widest text-slate-400">{labels[1]}</p></div></div>
    <div className="relative mt-5 overflow-hidden rounded-2xl border border-indigo-400/30 bg-indigo-950 p-6 text-center" style={{backgroundImage:'radial-gradient(circle at center, #4338ca66, transparent 70%), radial-gradient(circle, #818cf855 1px, transparent 1px)',backgroundSize:'auto, 18px 18px'}}><div className="font-mono text-4xl font-bold tracking-wider text-amber">{fact[0]}</div><div className="mt-2 text-xs tracking-widest text-indigo-200">{fact[1]}</div></div>
    <h5 className="mt-5 font-display text-xl font-semibold text-amber">{fact[1]}</h5><p className="mt-2 text-base leading-7 text-slate-200">{fact[language==='ht'?2:language==='fr'?3:4]}</p>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-slate-400"><span>✦ {labels[2]}</span><span>◷ {labels[3]}</span></div>
  </article>;
};

const DesktopTechnology: React.FC = () => {
  const { language } = useLanguage();
  const copy = {
    ht: { title:'Dekouvri mond teknoloji a', intro:'Eksplore teknoloji k ap chanje mond lan.', fact:'Èske w te konnen?', detail:'FORTRAN, ki te parèt an 1957, se youn nan premye langaj pwogramasyon wo nivo ki te lajman itilize.', cards:[['Entèlijans atifisyèl','Dekouvri AI, ChatGPT ak automatisation.'],['Devlopman lojisyèl','Aprann kijan sit entènèt ak aplikasyon fonksyone.'],['Sibèsekirite','Dekouvri kijan pou pwoteje done ak sistèm.'],['Robotik ak inovasyon','Eksplore robo, elektwonik ak teknoloji demen.']] },
    fr: { title:'Explorez le monde de la technologie', intro:'Découvrez les technologies qui transforment le monde.', fact:'Le saviez-vous ?', detail:'FORTRAN, apparu en 1957, est l’un des premiers langages de programmation de haut niveau largement utilisés.', cards:[['Intelligence artificielle','Découvrez l’IA, ChatGPT et l’automatisation.'],['Développement logiciel','Comprenez le fonctionnement des sites et applications.'],['Cybersécurité','Découvrez comment protéger les données et systèmes.'],['Robotique et innovation','Explorez les robots, l’électronique et les technologies de demain.']] },
    en: { title:'Explore the world of technology', intro:'Discover the technologies transforming our world.', fact:'Did you know?', detail:'FORTRAN, introduced in 1957, was one of the first widely used high-level programming languages.', cards:[['Artificial intelligence','Discover AI, ChatGPT and automation.'],['Software development','Learn how websites and applications work.'],['Cybersecurity','Discover how to protect data and systems.'],['Robotics and innovation','Explore robots, electronics and tomorrow’s technology.']] }
  }[language];
  const images = ['photo-1677442136019-21780ecad995','photo-1461749280684-dccba630e2f6','photo-1550751827-4bd374c3f58b','photo-1485827404703-89b55fcc595e'];
  const symbols = ['AI','</>','◇','⚙'];
  return <section className="relative mt-8 hidden lg:block" aria-label={copy.title}>
    <h3 className="font-display text-2xl text-ink xl:text-3xl">{copy.title}</h3>
    <p className="mt-2 text-sm text-ink/70">{copy.intro}</p>
    <div className="mt-5 grid grid-cols-2 gap-4">
      {copy.cards.map(([title,description],i)=><article key={title} className="group overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-amber/60 hover:shadow-lg">
        <div className="relative isolate aspect-video overflow-hidden bg-slate-900">
          <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-mono text-4xl font-bold text-amber">{symbols[i]}</span>
          <img src={'https://images.unsplash.com/'+images[i]+'?w=720&q=80&fit=crop'} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" onError={e=>{e.currentTarget.style.display='none';}} />
        </div>
        <div className="p-4"><h4 className="font-display text-lg font-semibold text-ink">{title}</h4><p className="mt-2 text-sm leading-6 text-ink/70">{description}</p></div>
      </article>)}
    </div>
    <DailyTechnologyFact />
  </section>;
};

const CompetitionSection: React.FC = () => {
  const { t, language } = useLanguage();
  const [competition, setCompetition] = useState<import('../lib/api').Leaderboard | null>(null);
  const amount = (competition?.prizeCents ?? 10000) / 100;
  const title = language === 'ht' ? 'Konpetisyon' : language === 'fr' ? 'Concours' : 'Competition';
  const [winner, setWinner] = useState<MonthlyWinnerEntry | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [history, leaderboard] = await Promise.all([api.getContestHistory(), api.getLeaderboard()]);
        if (!active) return;
        setCompetition(leaderboard);
        setWinner([...history].sort((a, b) => b.periodMonth.localeCompare(a.periodMonth) || b.createdAt.localeCompare(a.createdAt))[0] ?? null);
        setLoaded(true);
      } catch (error) {
        console.error('Unable to load monthly winner', error);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);

  return (
    <div className="relative flex h-full flex-col">
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber sm:text-xs">
          {competition?.configured ? title + ' · ' + String.fromCharCode(36) + amount : t('monthlyCompetition', { amount })}
        </p>

        <h2 className="mt-3 max-w-3xl font-display text-3xl leading-[1.05] text-ink sm:text-4xl md:text-5xl">
          {competition?.configured ? title : t('winnerOfTheMonth')}
        </h2>

        <p className="mt-4 max-w-2xl text-sm leading-7 text-ink/60 sm:text-base">
          {competition?.configured ? (language === 'ht' ? `Premye moun ki rive nan ${competition.goal} pwen genyen ${amount}.` : language === 'fr' ? `Le premier à atteindre ${competition.goal} points gagne ${amount}.` : `First to reach ${competition.goal} points wins ${amount}.`) : t('competitionBody', { amount })}
        </p>
      </div>

      <div className="mt-8">
        {winner ? <WinnerCard winner={winner} /> : loaded ? <p className="text-center text-sm text-ink/60">{t('noPastWinnersYet')}</p> : null}
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface/80 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-2xl">
            🏆
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink sm:text-base">{t('wantToBeNextWinner')}</h3>

            <p className="mt-1 text-xs leading-5 text-ink/55 sm:text-sm">{t('competitionEncourage')}</p>
          </div>
        </div>
      </div>
      <SchoolShowcase />
      <DesktopTechnology />
    </div>
  );
};

const ClassListSection: React.FC<{
  title: string;
  classes: ClassItem[];
  emptyMessage?: string;
  emptySubMessage?: string;
}> = ({ title, classes, emptyMessage, emptySubMessage }) => {
  const { t } = useLanguage();
  if (classes.length === 0 && emptyMessage) {
    return (
      <section className="py-4 text-center">
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 shadow-sm">
          <p className="font-display text-2xl text-ink/70">{emptyMessage}</p>
          {emptySubMessage && (
            <p className="mt-2 text-sm text-ink/50 sm:text-base">{emptySubMessage}</p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="animate-fade-in">
      <div className="mb-5 flex items-center justify-between">
        <p className="font-mono text-xs uppercase tracking-widest text-ink/40">{title}</p>
        <span className="font-mono text-xs text-ink/40">{t('classCount', { count: classes.length })}</span>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {classes.map((classItem, index) => (
          <ClassCard
            key={classItem.id}
            item={classItem}
            reverse={index % 2 === 1}
          />
        ))}
      </div>
    </section>
  );
};

// Main Component
export default function Home() {
  const { language, t } = useLanguage();
  const [upcoming, setUpcoming] = useState<ClassItem[]>([]);
  const [past, setPast] = useState<ClassItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // The backend already scopes these fetches to the current language (see
  // fetchClasses below) — this is a strict client-side re-check on top of
  // that, using the class's actual saved language field (never the
  // translated UI text). No fallback for untagged classes: a class only
  // ever shows in the language it was explicitly saved with.
  const visibleUpcoming = useMemo(
    () => upcoming.filter((c) => c.language === language),
    [upcoming, language],
  );
  const visiblePast = useMemo(
    () => past.filter((c) => c.language === language),
    [past, language],
  );

  const totalRegistrations = useMemo(
    () => calculateTotalRegistrations([...visibleUpcoming, ...visiblePast]),
    [visibleUpcoming, visiblePast]
  );

  const stats = useMemo(
    () => ({
      upcoming: visibleUpcoming.length,
      past: visiblePast.length,
      registrations: totalRegistrations,
    }),
    [visibleUpcoming.length, visiblePast.length, totalRegistrations]
  );

  const fetchClasses = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [upcomingClasses, pastClasses] = await Promise.all([
        api.listClasses('upcoming', language),
        api.listClasses('past', language),
      ]);

      setUpcoming(upcomingClasses);
      setPast(pastClasses);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load classes'));
      console.error('Failed to load classes:', err);
    } finally {
      setIsLoading(false);
    }
  }, [language]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // Keep public course lists current when the teacher changes a class status.
  // Poll quietly: no loading spinner or page refresh for students.
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [upcomingClasses, pastClasses] = await Promise.all([
          api.listClasses('upcoming', language),
          api.listClasses('past', language),
        ]);
        if (!active) return;
        setUpcoming(upcomingClasses);
        setPast(pastClasses);
      } catch (error) {
        console.error('Unable to refresh class status', error);
      }
    };
    const interval = window.setInterval(refresh, 5000);
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [language]);

  const renderLoadingState = () => (
    <div>
      <p className="mb-4 font-mono text-xs uppercase tracking-widest text-ink/40">
        {t('loadingClasses')}
      </p>
      <div className="grid grid-cols-1 gap-8">
        {Array.from({ length: 3 }).map((_, index) => (
          <ClassCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );

  const renderContent = () => (
    <>
      <ClassListSection
        title={t('upcoming')}
        classes={visibleUpcoming}
        emptyMessage={t('noClassesForLanguage')}
        emptySubMessage={t('checkBackSoon')}
      />


    </>
  );

  return (
    <div className="flex min-h-screen flex-col bg-chalk text-ink">
      <Header />

      <main className="flex-1">
        <section className="mx-auto w-full max-w-[1500px] px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">
          <div className="relative min-h-[620px] overflow-hidden rounded-2xl border border-line bg-white shadow-lg dark:bg-slate-950 sm:min-h-[660px] sm:rounded-3xl lg:min-h-[700px]">
            <img
              src={HERO_IMAGE.URL}
              alt={HERO_IMAGE.ALT}
              className="absolute inset-0 h-full w-full object-cover opacity-20 dark:opacity-35"
            />

            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/95 to-white/65 dark:from-slate-950 dark:via-slate-950/90 dark:to-indigo-950/60" />
            <div className="absolute inset-0 bg-gradient-to-t from-white/90 via-transparent to-transparent dark:from-slate-950/80" />

            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-amber/15 blur-3xl dark:bg-indigo-500/20" />
            <div className="absolute -bottom-28 left-12 h-72 w-72 rounded-full bg-sage/10 blur-3xl dark:bg-cyan-400/10" />

            <div
              className="absolute inset-0 opacity-[0.04] dark:opacity-[0.06]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            <div className="relative grid min-h-[620px] items-center gap-10 px-5 py-8 sm:min-h-[660px] sm:px-10 sm:py-10 lg:min-h-[700px] lg:grid-cols-[minmax(0,52%)_minmax(420px,48%)] lg:px-12 xl:px-16">
              <div className="max-w-4xl">
                <HeroBadge />

                <h1 className="mt-6 max-w-3xl font-display text-4xl font-bold leading-[1.05] text-ink dark:text-white sm:text-5xl md:text-6xl xl:text-6xl">
                  {t('heroLine1')}
                  <span className="block text-amber">{t('heroLine2')}</span>
                </h1>

                <p className="mt-5 max-w-2xl text-sm leading-7 text-ink/65 dark:text-white/75 sm:text-lg sm:leading-8">
                  {t('heroSubtitle')}
                </p>

                <HeroFeatures />

                <a
                  href={`#${SECTION_IDS.UPCOMING}`}
                  className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-amber px-6 text-sm font-semibold text-midnight shadow-md transition hover:-translate-y-0.5 hover:bg-coral"
                >
                  {t('exploreUpcomingClasses')}
                  <span className="ml-2" aria-hidden="true">→</span>
                </a>
              </div>

              <div className="flex w-full justify-center lg:justify-end">
                <div className="w-full max-w-[560px] [&>aside]:w-full [&>aside]:max-w-none">
                  <TechnologyAside />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-[1500px] px-4 pb-10 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm sm:rounded-3xl">
            <div className="grid items-stretch lg:grid-cols-[minmax(0,1fr)_400px]">
              <div className="relative flex min-h-full flex-col overflow-hidden p-5 sm:p-8 lg:p-10 xl:p-12">
                <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-amber/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-28 right-0 h-72 w-72 rounded-full bg-sage/10 blur-3xl" />

                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.025]"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
                    backgroundSize: '32px 32px',
                  }}
                />

                <CompetitionSection />
              </div>

              <div className="border-t border-line bg-chalk/45 p-4 sm:p-6 lg:border-l lg:border-t-0">
                <div className="flex h-full flex-col gap-4">
                  {!isLoading && <StatsDisplay stats={stats} />}
                  <div className="min-h-0 flex-1 [&>div]:h-full [&>section]:h-full">
                    <WinnerOfMonth />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id={SECTION_IDS.UPCOMING}
          className="mx-auto w-full max-w-[1500px] px-4 pb-14 sm:px-6 lg:px-8 scroll-mt-24"
        >
          <div className="min-w-0">
            {isLoading ? renderLoadingState() : renderContent()}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
