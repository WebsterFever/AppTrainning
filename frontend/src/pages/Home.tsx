import WeeklyStudy from '../components/WeeklyStudy';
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



const technologyFacts = [["1957","FORTRAN","FORTRAN te parèt an 1957 e li te vin youn nan premye langaj wo nivo ki te lajman itilize.","FORTRAN est apparu en 1957 et est devenu un des premiers langages de haut niveau largement utilisés.","FORTRAN appeared in 1957 and became one of the first widely used high-level languages."],["1966","ELIZA","ELIZA te simile konvèsasyon ak moun nan ane 1960 yo.","ELIZA simulait des conversations humaines dans les années 1960.","ELIZA simulated human conversation in the 1960s."],["1989","World Wide Web","Tim Berners-Lee te pwopoze World Wide Web la an 1989.","Tim Berners-Lee a proposé le Web en 1989.","Tim Berners-Lee proposed the World Wide Web in 1989."],["2 bit","2-bit","2 bit ka reprezante 4 konbinezon diferan.","2 bits peuvent représenter 4 combinaisons distinctes.","2 bits can represent 4 distinct combinations."],["1991","Python","Premye vèsyon piblik Python te parèt an 1991.","La première version publique de Python est sortie en 1991.","Python's first public release appeared in 1991."],["1995","Java","Java te parèt an 1995.","Java est apparu en 1995.","Java was introduced in 1995."],["3 bit","3-bit","3 bit ka reprezante 8 konbinezon diferan.","3 bits peuvent représenter 8 combinaisons distinctes.","3 bits can represent 8 distinct combinations."],["2005","Git","Linus Torvalds te kreye Git an 2005 pou jere vèsyon kòd.","Linus Torvalds a créé Git en 2005 pour gérer les versions du code.","Linus Torvalds created Git in 2005 for source version control."],["1991","Linux","Linus Torvalds te anonse pwojè Linux la an 1991.","Linus Torvalds a annoncé Linux en 1991.","Linus Torvalds announced Linux in 1991."],["4 bit","4-bit","4 bit ka reprezante 16 konbinezon diferan.","4 bits peuvent représenter 16 combinaisons distinctes.","4 bits can represent 16 distinct combinations."],["2002","C#","Premye vèsyon C# te soti an 2002.","La première version de C# est sortie en 2002.","The first version of C# was released in 2002."],["1995","JavaScript","JavaScript te kreye an 1995 pou rann paj entènèt entèaktif.","JavaScript a été créé en 1995 pour rendre les pages web interactives.","JavaScript was created in 1995 to make web pages interactive."],["5 bit","5-bit","5 bit ka reprezante 32 konbinezon diferan.","5 bits peuvent représenter 32 combinaisons distinctes.","5 bits can represent 32 distinct combinations."],["1971","Intel 4004","Intel 4004 te youn nan premye mikwopwosesè komèsyal yo.","L’Intel 4004 fut un des premiers microprocesseurs commerciaux.","The Intel 4004 was one of the first commercial microprocessors."],["1947","Transistor","Premye tranzistò ki te fonksyone nan Bell Labs te fèt an 1947.","Le premier transistor fonctionnel des Bell Labs date de 1947.","Bell Labs demonstrated a working transistor in 1947."],["6 bit","6-bit","6 bit ka reprezante 64 konbinezon diferan.","6 bits peuvent représenter 64 combinaisons distinctes.","6 bits can represent 64 distinct combinations."],["1956","AI","Konferans Dartmouth an 1956 te ede etabli AI kòm yon domèn rechèch.","La conférence de Dartmouth en 1956 a contribué à établir l’IA comme domaine de recherche.","The 1956 Dartmouth workshop helped establish AI as a research field."],["1997","Deep Blue","Deep Blue te bat chanpyon echèk Garry Kasparov nan yon match an 1997.","Deep Blue a battu Garry Kasparov lors d’un match en 1997.","Deep Blue defeated chess champion Garry Kasparov in a match in 1997."],["7 bit","7-bit","7 bit ka reprezante 128 konbinezon diferan.","7 bits peuvent représenter 128 combinaisons distinctes.","7 bits can represent 128 distinct combinations."],["2016","AlphaGo","AlphaGo te genyen yon match kont Lee Sedol an 2016.","AlphaGo a remporté un match contre Lee Sedol en 2016.","AlphaGo won a match against Lee Sedol in 2016."],["2017","Transformer","Achitekti Transformer te prezante an 2017.","L’architecture Transformer a été présentée en 2017.","The Transformer architecture was introduced in 2017."],["8 bit","8-bit","8 bit ka reprezante 256 konbinezon diferan.","8 bits peuvent représenter 256 combinaisons distinctes.","8 bits can represent 256 distinct combinations."],["2022","ChatGPT","ChatGPT te lanse piblikman an novanm 2022.","ChatGPT a été lancé publiquement en novembre 2022.","ChatGPT launched publicly in November 2022."],["01","Binary","Yon bit ka reprezante 0 oswa 1.","Un bit peut représenter 0 ou 1.","A bit can represent 0 or 1."],["9 bit","9-bit","9 bit ka reprezante 512 konbinezon diferan.","9 bits peuvent représenter 512 combinaisons distinctes.","9 bits can represent 512 distinct combinations."],["8","Byte","Yon byte estanda gen uit bit.","Un octet contient huit bits.","A standard byte contains eight bits."],["DNS","DNS","DNS ede tradui non domèn an adrès IP.","Le DNS aide à traduire les noms de domaine en adresses IP.","DNS helps translate domain names into IP addresses."],["10 bit","10-bit","10 bit ka reprezante 1024 konbinezon diferan.","10 bits peuvent représenter 1024 combinaisons distinctes.","10 bits can represent 1024 distinct combinations."],["HTTPS","HTTPS","HTTPS sèvi ak TLS pou pwoteje done pandan transmisyon.","HTTPS utilise TLS pour protéger les données en transit.","HTTPS uses TLS to protect data in transit."],["RAM","RAM","RAM òdinè pèdi done li lè kouran koupe.","La RAM volatile perd ses données sans alimentation.","Volatile RAM loses its data when power is removed."],["11 bit","11-bit","11 bit ka reprezante 2048 konbinezon diferan.","11 bits peuvent représenter 2048 combinaisons distinctes.","11 bits can represent 2048 distinct combinations."],["SSD","SSD","SSD pa bezwen disk mekanik k ap vire pou estoke done.","Un SSD n’utilise pas de disque mécanique tournant pour stocker les données.","An SSD stores data without spinning mechanical disks."],["SQL","SQL","SQL pèmèt nou poze kesyon sou done nan baz done relasyonèl.","SQL permet d’interroger les bases de données relationnelles.","SQL lets us query relational databases."],["12 bit","12-bit","12 bit ka reprezante 4096 konbinezon diferan.","12 bits peuvent représenter 4096 combinaisons distinctes.","12 bits can represent 4096 distinct combinations."],["API","API","Yon API defini fason diferan lojisyèl ka kominike.","Une API définit comment des logiciels peuvent communiquer.","An API defines how software systems can communicate."],["GPU","GPU","GPU ka egzekite anpil kalkil an paralèl.","Un GPU peut effectuer de nombreux calculs en parallèle.","A GPU can perform many calculations in parallel."],["13 bit","13-bit","13 bit ka reprezante 8192 konbinezon diferan.","13 bits peuvent représenter 8192 combinaisons distinctes.","13 bits can represent 8192 distinct combinations."],["GPS","GPS","GPS sèvi ak siyal satelit pou kalkile pozisyon.","Le GPS utilise des signaux satellites pour calculer une position.","GPS uses satellite signals to calculate position."],["QR","QR Code","Kòd QR ka estoke enfòmasyon nan de dimansyon.","Un code QR stocke des informations en deux dimensions.","A QR code stores information in two dimensions."],["14 bit","14-bit","14 bit ka reprezante 16384 konbinezon diferan.","14 bits peuvent représenter 16384 combinaisons distinctes.","14 bits can represent 16384 distinct combinations."],["2FA","2FA","Otantifikasyon ak de faktè ajoute yon dezyèm kalite prèv idantite.","L’authentification à deux facteurs ajoute une deuxième catégorie de preuve d’identité.","Two-factor authentication adds a second type of identity evidence."],["1961","Unimate","Unimate te kòmanse travay nan yon faktori General Motors an 1961.","Unimate a commencé à travailler dans une usine General Motors en 1961.","Unimate began working in a General Motors factory in 1961."],["15 bit","15-bit","15 bit ka reprezante 32768 konbinezon diferan.","15 bits peuvent représenter 32768 combinaisons distinctes.","15 bits can represent 32768 distinct combinations."],["2008","Android","Premye telefòn Android komèsyal te parèt an 2008.","Le premier téléphone Android commercial est apparu en 2008.","The first commercial Android phone appeared in 2008."],["2007","iPhone","Premye iPhone te prezante an 2007.","Le premier iPhone a été présenté en 2007.","The first iPhone was introduced in 2007."],["HTML","HTML","HTML dekri estrikti yon paj entènèt.","HTML décrit la structure d’une page web.","HTML describes the structure of a web page."],["16 bit","16-bit","16 bit ka reprezante 65536 konbinezon diferan.","16 bits peuvent représenter 65536 combinaisons distinctes.","16 bits can represent 65536 distinct combinations."],["CSS","CSS","CSS kontwole aparans eleman sou yon paj.","CSS contrôle l’apparence des éléments d’une page.","CSS controls the appearance of page elements."],["HTTP","HTTP","HTTP defini echanj mesaj ant kliyan ak sèvè.","HTTP définit les échanges de messages entre client et serveur.","HTTP defines message exchanges between clients and servers."],["17 bit","17-bit","17 bit ka reprezante 131072 konbinezon diferan.","17 bits peuvent représenter 131072 combinaisons distinctes.","17 bits can represent 131072 distinct combinations."],["TCP","TCP","TCP bay yon kouran done òdone ak fyab.","TCP fournit un flux de données fiable et ordonné.","TCP provides a reliable ordered byte stream."],["UDP","UDP","UDP pa garanti livrezon pakè yo.","UDP ne garantit pas la livraison des paquets.","UDP does not guarantee packet delivery."],["18 bit","18-bit","18 bit ka reprezante 262144 konbinezon diferan.","18 bits peuvent représenter 262144 combinaisons distinctes.","18 bits can represent 262144 distinct combinations."],["IPv4","IPv4","Yon adrès IPv4 gen 32 bit.","Une adresse IPv4 contient 32 bits.","An IPv4 address contains 32 bits."],["IPv6","IPv6","Yon adrès IPv6 gen 128 bit.","Une adresse IPv6 contient 128 bits.","An IPv6 address contains 128 bits."],["19 bit","19-bit","19 bit ka reprezante 524288 konbinezon diferan.","19 bits peuvent représenter 524288 combinaisons distinctes.","19 bits can represent 524288 distinct combinations."],["Wi-Fi","Wi-Fi","Wi-Fi itilize ond radyo pou konekte aparèy.","Le Wi-Fi utilise des ondes radio pour connecter des appareils.","Wi-Fi uses radio waves to connect devices."],["Bluetooth","Bluetooth","Bluetooth pèmèt kominikasyon san fil sou distans kout.","Bluetooth permet des communications sans fil à courte portée.","Bluetooth enables short-range wireless communication."],["20 bit","20-bit","20 bit ka reprezante 1048576 konbinezon diferan.","20 bits peuvent représenter 1048576 combinaisons distinctes.","20 bits can represent 1048576 distinct combinations."],["NFC","NFC","NFC pèmèt aparèy ki trè pre kominike.","Le NFC permet à des appareils très proches de communiquer.","NFC lets devices communicate at very short range."],["USB","USB","USB ka transmèt done ak enèji.","USB peut transmettre des données et de l’énergie.","USB can carry data and power."],["21 bit","21-bit","21 bit ka reprezante 2097152 konbinezon diferan.","21 bits peuvent représenter 2097152 combinaisons distinctes.","21 bits can represent 2097152 distinct combinations."],["HDMI","HDMI","HDMI ka transmèt son ak videyo dijital.","HDMI peut transmettre du son et de la vidéo numériques.","HDMI can carry digital audio and video."],["OLED","OLED","Piksèl OLED pwodui pwòp limyè yo.","Les pixels OLED émettent leur propre lumière.","OLED pixels emit their own light."],["22 bit","22-bit","22 bit ka reprezante 4194304 konbinezon diferan.","22 bits peuvent représenter 4194304 combinaisons distinctes.","22 bits can represent 4194304 distinct combinations."],["LCD","LCD","Yon ekran LCD itilize kristal likid pou kontwole limyè.","Un écran LCD utilise des cristaux liquides pour contrôler la lumière.","An LCD uses liquid crystals to control light."],["LED","LED","Yon LED se yon dyòd ki emèt limyè.","Une LED est une diode électroluminescente.","An LED is a light-emitting diode."],["23 bit","23-bit","23 bit ka reprezante 8388608 konbinezon diferan.","23 bits peuvent représenter 8388608 combinaisons distinctes.","23 bits can represent 8388608 distinct combinations."],["CPU","CPU","CPU egzekite enstriksyon pwogram yo.","Le CPU exécute les instructions des programmes.","A CPU executes program instructions."],["Cache","Cache","Memwa kach kenbe done pou aksè rapid.","La mémoire cache conserve des données pour un accès rapide.","Cache memory holds data for quick access."],["24 bit","24-bit","24 bit ka reprezante 16777216 konbinezon diferan.","24 bits peuvent représenter 16777216 combinaisons distinctes.","24 bits can represent 16777216 distinct combinations."],["ROM","ROM","ROM kenbe enfòmasyon san kouran.","La ROM conserve ses informations sans alimentation.","ROM retains information without power."],["HDD","HDD","Disk di mekanik estoke done mayetikman.","Un disque dur mécanique stocke les données magnétiquement.","A hard disk stores data magnetically."],["25 bit","25-bit","25 bit ka reprezante 33554432 konbinezon diferan.","25 bits peuvent représenter 33554432 combinaisons distinctes.","25 bits can represent 33554432 distinct combinations."],["Flash","Flash","Memwa flash ka kenbe done san kouran.","La mémoire flash conserve les données sans alimentation.","Flash memory retains data without power."],["Docker","Docker","Kontenè Docker pataje nwayo sistèm operasyon an.","Les conteneurs Docker partagent le noyau du système hôte.","Docker containers share the host operating system kernel."],["26 bit","26-bit","26 bit ka reprezante 67108864 konbinezon diferan.","26 bits peuvent représenter 67108864 combinaisons distinctes.","26 bits can represent 67108864 distinct combinations."],["VM","VM","Yon machin vityèl ka egzekite yon sistèm operasyon envite.","Une machine virtuelle peut exécuter un système invité.","A virtual machine can run a guest operating system."],["Kubernetes","Kubernetes","Kubernetes ede òganize deplwaman kontenè.","Kubernetes orchestre le déploiement des conteneurs.","Kubernetes orchestrates container deployments."],["27 bit","27-bit","27 bit ka reprezante 134217728 konbinezon diferan.","27 bits peuvent représenter 134217728 combinaisons distinctes.","27 bits can represent 134217728 distinct combinations."],["JSON","JSON","JSON reprezante done estriktire kòm tèks.","JSON représente des données structurées sous forme de texte.","JSON represents structured data as text."],["XML","XML","XML itilize baliz pou estriktire dokiman.","XML utilise des balises pour structurer des documents.","XML uses tags to structure documents."],["28 bit","28-bit","28 bit ka reprezante 268435456 konbinezon diferan.","28 bits peuvent représenter 268435456 combinaisons distinctes.","28 bits can represent 268435456 distinct combinations."],["CSV","CSV","CSV reprezante done tabile ak separatè.","CSV représente des données tabulaires avec des séparateurs.","CSV represents tabular data with delimiters."],["PNG","PNG","PNG sipòte konpresyon san pèt.","PNG prend en charge la compression sans perte.","PNG supports lossless compression."],["29 bit","29-bit","29 bit ka reprezante 536870912 konbinezon diferan.","29 bits peuvent représenter 536870912 combinaisons distinctes.","29 bits can represent 536870912 distinct combinations."],["JPEG","JPEG","JPEG souvan itilize konpresyon ak pèt pou foto.","JPEG utilise généralement une compression avec perte pour les photos.","JPEG commonly uses lossy compression for photographs."],["SVG","SVG","SVG dekri grafik vektoryèl.","SVG décrit des graphiques vectoriels.","SVG describes vector graphics."],["30 bit","30-bit","30 bit ka reprezante 1073741824 konbinezon diferan.","30 bits peuvent représenter 1073741824 combinaisons distinctes.","30 bits can represent 1073741824 distinct combinations."],["GIF","GIF","GIF sipòte animasyon ak palèt koulè limite.","GIF prend en charge les animations avec une palette limitée.","GIF supports animation with a limited color palette."],["PDF","PDF","PDF fèt pou prezève prezantasyon dokiman.","PDF est conçu pour préserver la présentation des documents.","PDF is designed to preserve document layout."],["ZIP","ZIP","ZIP ka rasanble plizyè fichye nan yon achiv.","ZIP peut regrouper plusieurs fichiers dans une archive.","ZIP can bundle multiple files into an archive."],["31 bit","31-bit","31 bit ka reprezante 2147483648 konbinezon diferan.","31 bits peuvent représenter 2147483648 combinaisons distinctes.","31 bits can represent 2147483648 distinct combinations."],["Unicode","Unicode","Unicode bay karaktè yo kòd inik.","Unicode attribue des codes aux caractères.","Unicode assigns code points to characters."],["UTF-8","UTF-8","UTF-8 itilize youn rive kat byte pou yon valè eskalè Unicode.","UTF-8 utilise un à quatre octets par valeur scalaire Unicode.","UTF-8 uses one to four bytes per Unicode scalar value."],["32 bit","32-bit","32 bit ka reprezante 4294967296 konbinezon diferan.","32 bits peuvent représenter 4294967296 combinaisons distinctes.","32 bits can represent 4294967296 distinct combinations."],["ASCII","ASCII","ASCII estanda gen 128 kòd.","L’ASCII standard contient 128 codes.","Standard ASCII has 128 codes."],["Firewall","Firewall","Yon pare-feu filtre trafik rezo selon règ.","Un pare-feu filtre le trafic réseau selon des règles.","A firewall filters network traffic according to rules."],["33 bit","33-bit","33 bit ka reprezante 8589934592 konbinezon diferan.","33 bits peuvent représenter 8589934592 combinaisons distinctes.","33 bits can represent 8589934592 distinct combinations."],["VPN","VPN","Yon VPN ka kreye yon tinèl chifre ant de pwen.","Un VPN peut créer un tunnel chiffré entre deux points.","A VPN can create an encrypted tunnel between endpoints."],["Hash","Hash","Yon fonksyon hash kriptografik pwodui yon anprent done.","Une fonction de hachage cryptographique produit une empreinte des données.","A cryptographic hash function produces a data fingerprint."],["34 bit","34-bit","34 bit ka reprezante 17179869184 konbinezon diferan.","34 bits peuvent représenter 17179869184 combinaisons distinctes.","34 bits can represent 17179869184 distinct combinations."],["Passkey","Passkey","Passkey itilize kriptografi ak kle piblik.","Les passkeys utilisent la cryptographie à clé publique.","Passkeys use public-key cryptography."],["Phishing","Phishing","Phishing eseye twonpe moun pou jwenn enfòmasyon sansib.","Le phishing cherche à tromper les personnes pour obtenir des données sensibles.","Phishing tricks people into revealing sensitive information."],["35 bit","35-bit","35 bit ka reprezante 34359738368 konbinezon diferan.","35 bits peuvent représenter 34359738368 combinaisons distinctes.","35 bits can represent 34359738368 distinct combinations."],["Backup","Backup","Yon kopi sekou ka ede rekipere done apre yon pèt.","Une sauvegarde peut aider à récupérer des données perdues.","A backup can help recover lost data."],["GitHub","GitHub","GitHub te lanse an 2008.","GitHub a été lancé en 2008.","GitHub launched in 2008."],["36 bit","36-bit","36 bit ka reprezante 68719476736 konbinezon diferan.","36 bits peuvent représenter 68719476736 combinaisons distinctes.","36 bits can represent 68719476736 distinct combinations."],["React","React","React te vin open source an 2013.","React est devenu open source en 2013.","React was open-sourced in 2013."],["TypeScript","TypeScript","TypeScript ajoute tip estatik opsyonèl sou JavaScript.","TypeScript ajoute un typage statique optionnel à JavaScript.","TypeScript adds optional static typing to JavaScript."],["37 bit","37-bit","37 bit ka reprezante 137438953472 konbinezon diferan.","37 bits peuvent représenter 137438953472 combinaisons distinctes.","37 bits can represent 137438953472 distinct combinations."],["Node.js","Node.js","Node.js pèmèt JavaScript egzekite deyò navigatè.","Node.js permet d’exécuter JavaScript hors du navigateur.","Node.js lets JavaScript run outside the browser."],["Rust","Rust","Rust te rive nan vèsyon 1.0 an 2015.","Rust a atteint la version 1.0 en 2015.","Rust reached version 1.0 in 2015."],["38 bit","38-bit","38 bit ka reprezante 274877906944 konbinezon diferan.","38 bits peuvent représenter 274877906944 combinaisons distinctes.","38 bits can represent 274877906944 distinct combinations."],["Go","Go","Go te prezante piblikman an 2009.","Go a été présenté publiquement en 2009.","Go was publicly introduced in 2009."],["Swift","Swift","Apple te prezante Swift an 2014.","Apple a présenté Swift en 2014.","Apple introduced Swift in 2014."],["39 bit","39-bit","39 bit ka reprezante 549755813888 konbinezon diferan.","39 bits peuvent représenter 549755813888 combinaisons distinctes.","39 bits can represent 549755813888 distinct combinations."],["Kotlin","Kotlin","Kotlin te rive nan vèsyon 1.0 an 2016.","Kotlin a atteint la version 1.0 en 2016.","Kotlin reached version 1.0 in 2016."],["Ruby","Ruby","Ruby te parèt piblikman an 1995.","Ruby est apparu publiquement en 1995.","Ruby was publicly released in 1995."],["40 bit","40-bit","40 bit ka reprezante 1099511627776 konbinezon diferan.","40 bits peuvent représenter 1099511627776 combinaisons distinctes.","40 bits can represent 1099511627776 distinct combinations."],["COBOL","COBOL","COBOL te devlope depi 1959.","Le COBOL a été développé à partir de 1959.","COBOL development began in 1959."],["BASIC","BASIC","BASIC te kòmanse nan Dartmouth an 1964.","BASIC est né à Dartmouth en 1964.","BASIC originated at Dartmouth in 1964."],["41 bit","41-bit","41 bit ka reprezante 2199023255552 konbinezon diferan.","41 bits peuvent représenter 2199023255552 combinaisons distinctes.","41 bits can represent 2199023255552 distinct combinations."],["Pascal","Pascal","Niklaus Wirth te kreye Pascal.","Niklaus Wirth a créé Pascal.","Niklaus Wirth created Pascal."],["C","C","Dennis Ritchie te devlope langaj C nan Bell Labs.","Dennis Ritchie a développé le C aux Bell Labs.","Dennis Ritchie developed C at Bell Labs."],["42 bit","42-bit","42 bit ka reprezante 4398046511104 konbinezon diferan.","42 bits peuvent représenter 4398046511104 combinaisons distinctes.","42 bits can represent 4398046511104 distinct combinations."],["C++","C++","Bjarne Stroustrup te kreye C++. ","Bjarne Stroustrup a créé C++.","Bjarne Stroustrup created C++."],["Lisp","Lisp","John McCarthy te prezante Lisp nan fen ane 1950 yo.","John McCarthy a présenté Lisp à la fin des années 1950.","John McCarthy introduced Lisp in the late 1950s."],["43 bit","43-bit","43 bit ka reprezante 8796093022208 konbinezon diferan.","43 bits peuvent représenter 8796093022208 combinaisons distinctes.","43 bits can represent 8796093022208 distinct combinations."],["Ada","Ada","Langaj Ada pote non Ada Lovelace.","Le langage Ada porte le nom d’Ada Lovelace.","The Ada language is named after Ada Lovelace."],["Scratch","Scratch","Scratch itilize blòk vizyèl pou pwogramasyon.","Scratch utilise des blocs visuels pour programmer.","Scratch uses visual blocks for programming."],["44 bit","44-bit","44 bit ka reprezante 17592186044416 konbinezon diferan.","44 bits peuvent représenter 17592186044416 combinaisons distinctes.","44 bits can represent 17592186044416 distinct combinations."],["Arduino","Arduino","Arduino se yon platfòm elektwonik open source.","Arduino est une plateforme électronique open source.","Arduino is an open-source electronics platform."],["Raspberry Pi","Raspberry Pi","Premye Raspberry Pi te soti an 2012.","Le premier Raspberry Pi est sorti en 2012.","The first Raspberry Pi was released in 2012."],["45 bit","45-bit","45 bit ka reprezante 35184372088832 konbinezon diferan.","45 bits peuvent représenter 35184372088832 combinaisons distinctes.","45 bits can represent 35184372088832 distinct combinations."],["Sensor","Sensor","Yon detèktè ka konvèti yon mezi fizik an siyal.","Un capteur peut convertir une mesure physique en signal.","A sensor can convert a physical measurement into a signal."],["LiDAR","LiDAR","LiDAR sèvi ak limyè lazè pou mezire distans.","Le LiDAR utilise la lumière laser pour mesurer des distances.","LiDAR uses laser light to measure distances."],["Radar","Radar","Radar sèvi ak ond radyo pou detekte objè.","Le radar utilise des ondes radio pour détecter des objets.","Radar uses radio waves to detect objects."],["46 bit","46-bit","46 bit ka reprezante 70368744177664 konbinezon diferan.","46 bits peuvent représenter 70368744177664 combinaisons distinctes.","46 bits can represent 70368744177664 distinct combinations."],["Sonar","Sonar","Sonar sèvi ak son pou detekte objè anba dlo.","Le sonar utilise le son pour détecter des objets sous l’eau.","Sonar uses sound to detect underwater objects."],["Accelerometer","Accelerometer","Yon akseleromèt mezire akselerasyon.","Un accéléromètre mesure l’accélération.","An accelerometer measures acceleration."],["47 bit","47-bit","47 bit ka reprezante 140737488355328 konbinezon diferan.","47 bits peuvent représenter 140737488355328 combinaisons distinctes.","47 bits can represent 140737488355328 distinct combinations."],["Gyroscope","Gyroscope","Yon jiwoskòp ka mezire vitès wotasyon.","Un gyroscope peut mesurer la vitesse de rotation.","A gyroscope can measure angular velocity."],["Servo","Servo","Yon sistèm servo itilize fidbak pou kontwole mouvman.","Un servosystème utilise une rétroaction pour contrôler le mouvement.","A servo system uses feedback to control motion."],["48 bit","48-bit","48 bit ka reprezante 281474976710656 konbinezon diferan.","48 bits peuvent représenter 281474976710656 combinaisons distinctes.","48 bits can represent 281474976710656 distinct combinations."],["OCR","OCR","OCR konvèti imaj tèks an tèks machin ka li.","L’OCR convertit des images de texte en texte lisible par machine.","OCR converts images of text into machine-readable text."],["TTS","TTS","TTS konvèti tèks an pawòl sentetik.","La synthèse vocale convertit le texte en parole synthétique.","Text-to-speech converts text into synthesized speech."],["49 bit","49-bit","49 bit ka reprezante 562949953421312 konbinezon diferan.","49 bits peuvent représenter 562949953421312 combinaisons distinctes.","49 bits can represent 562949953421312 distinct combinations."],["RAG","RAG","RAG konbine rechèch enfòmasyon ak jenerasyon repons.","Le RAG combine la recherche d’informations et la génération de réponses.","RAG combines information retrieval with response generation."],["Token","Token","Yon token nan yon modèl lang pa nesesèman yon mo antye.","Un token dans un modèle de langue n’est pas forcément un mot entier.","A language model token is not necessarily a whole word."],["50 bit","50-bit","50 bit ka reprezante 1125899906842624 konbinezon diferan.","50 bits peuvent représenter 1125899906842624 combinaisons distinctes.","50 bits can represent 1125899906842624 distinct combinations."],["Embedding","Embedding","Yon embedding reprezante done kòm yon vektè nimerik.","Un embedding représente des données par un vecteur numérique.","An embedding represents data as a numerical vector."],["Overfitting","Overfitting","Yon modèl ka aprann done fòmasyon twò byen epi mal jeneralize.","Un modèle peut trop apprendre les données d’entraînement et mal généraliser.","A model can fit training data too closely and generalize poorly."],["51 bit","51-bit","51 bit ka reprezante 2251799813685248 konbinezon diferan.","51 bits peuvent représenter 2251799813685248 combinaisons distinctes.","51 bits can represent 2251799813685248 distinct combinations."],["Regression","Regression","Regresyon ka sèvi pou predi yon valè nimerik.","La régression peut servir à prédire une valeur numérique.","Regression can predict numerical values."],["Classification","Classification","Klasifikasyon ka atribye yon kategori ak yon egzanp.","La classification peut attribuer une catégorie à un exemple.","Classification can assign a category to an example."],["52 bit","52-bit","52 bit ka reprezante 4503599627370496 konbinezon diferan.","52 bits peuvent représenter 4503599627370496 combinaisons distinctes.","52 bits can represent 4503599627370496 distinct combinations."],["Clustering","Clustering","Clustering gwoupe done selon resanblans.","Le clustering regroupe les données selon leurs ressemblances.","Clustering groups data by similarity."],["Neural network","Neural network","Rezo newonal atifisyèl itilize paramèt ki ka ajiste.","Les réseaux neuronaux artificiels utilisent des paramètres ajustables.","Artificial neural networks use adjustable parameters."],["53 bit","53-bit","53 bit ka reprezante 9007199254740992 konbinezon diferan.","53 bits peuvent représenter 9007199254740992 combinaisons distinctes.","53 bits can represent 9007199254740992 distinct combinations."],["Gradient descent","Gradient descent","Desant gradyan ajiste paramèt pou diminye yon fonksyon pèt.","La descente de gradient ajuste les paramètres pour réduire une fonction de perte.","Gradient descent adjusts parameters to reduce a loss function."],["Database index","Database index","Yon endèks ka akselere rechèch nan baz done.","Un index peut accélérer les recherches dans une base de données.","An index can speed up database queries."],["54 bit","54-bit","54 bit ka reprezante 18014398509481984 konbinezon diferan.","54 bits peuvent représenter 18014398509481984 combinaisons distinctes.","54 bits can represent 18014398509481984 distinct combinations."],["Transaction","Transaction","Yon tranzaksyon atomik swa fèt nèt swa li pa fèt.","Une transaction atomique réussit entièrement ou pas du tout.","An atomic transaction succeeds entirely or not at all."],["Primary key","Primary key","Yon kle prensipal idantifye yon liy nan yon tablo.","Une clé primaire identifie une ligne d’une table.","A primary key identifies a row in a table."],["55 bit","55-bit","55 bit ka reprezante 36028797018963968 konbinezon diferan.","55 bits peuvent représenter 36028797018963968 combinaisons distinctes.","55 bits can represent 36028797018963968 distinct combinations."],["Foreign key","Foreign key","Yon kle etranje ka fè respekte relasyon ant tablo.","Une clé étrangère peut garantir une relation entre tables.","A foreign key can enforce relationships between tables."],["PostgreSQL","PostgreSQL","PostgreSQL se yon sistèm baz done open source.","PostgreSQL est un système de base de données open source.","PostgreSQL is an open-source database system."],["56 bit","56-bit","56 bit ka reprezante 72057594037927936 konbinezon diferan.","56 bits peuvent représenter 72057594037927936 combinaisons distinctes.","56 bits can represent 72057594037927936 distinct combinations."],["SQLite","SQLite","SQLite ka estoke yon baz done nan yon sèl fichye.","SQLite peut stocker une base de données dans un seul fichier.","SQLite can store a database in a single file."],["Redis","Redis","Redis ka sèvi kòm yon depo done nan memwa.","Redis peut servir de stockage de données en mémoire.","Redis can serve as an in-memory data store."],["57 bit","57-bit","57 bit ka reprezante 144115188075855872 konbinezon diferan.","57 bits peuvent représenter 144115188075855872 combinaisons distinctes.","57 bits can represent 144115188075855872 distinct combinations."],["Queue","Queue","Yon fil FIFO trete premye eleman ki antre an premye.","Une file FIFO traite en premier le premier élément entré.","A FIFO queue processes the first item entered first."],["Stack","Stack","Yon pil LIFO retire dènye eleman ki antre an premye.","Une pile LIFO retire en premier le dernier élément entré.","A LIFO stack removes the last item added first."],["58 bit","58-bit","58 bit ka reprezante 288230376151711744 konbinezon diferan.","58 bits peuvent représenter 288230376151711744 combinaisons distinctes.","58 bits can represent 288230376151711744 distinct combinations."],["Recursion","Recursion","Yon fonksyon rekisif ka rele tèt li.","Une fonction récursive peut s’appeler elle-même.","A recursive function can call itself."],["Compiler","Compiler","Yon konpilatè tradui kòd nan yon lòt fòm.","Un compilateur traduit du code vers une autre forme.","A compiler translates code into another form."],["59 bit","59-bit","59 bit ka reprezante 576460752303423488 konbinezon diferan.","59 bits peuvent représenter 576460752303423488 combinaisons distinctes.","59 bits can represent 576460752303423488 distinct combinations."],["Debugger","Debugger","Yon debogè ka pèmèt ou enspekte eta yon pwogram pandan egzekisyon.","Un débogueur permet d’inspecter l’état d’un programme en cours d’exécution.","A debugger can inspect program state during execution."],["Unit test","Unit test","Yon tès inite verifye yon ti pati nan lojisyèl.","Un test unitaire vérifie une petite partie du logiciel.","A unit test checks a small part of software."],["60 bit","60-bit","60 bit ka reprezante 1152921504606846976 konbinezon diferan.","60 bits peuvent représenter 1152921504606846976 combinaisons distinctes.","60 bits can represent 1152921504606846976 distinct combinations."],["CI","CI","Entegrasyon kontinyèl ka egzekite tès otomatik lè kòd chanje.","L’intégration continue peut exécuter des tests automatiques lors des changements de code.","Continuous integration can run automated tests when code changes."],["Open source","Open source","Yon lisans open source pèmèt itilizasyon ak modifikasyon selon kondisyon li.","Une licence open source permet l’utilisation et la modification selon ses conditions.","An open-source license permits use and modification under its terms."],["PWA","PWA","Yon PWA ka itilize yon service worker pou sipòte fonksyon offline.","Une PWA peut utiliser un service worker pour des fonctions hors ligne.","A PWA can use a service worker to support offline features."],["61 bit","61-bit","61 bit ka reprezante 2305843009213693952 konbinezon diferan.","61 bits peuvent représenter 2305843009213693952 combinaisons distinctes.","61 bits can represent 2305843009213693952 distinct combinations."],["WebSocket","WebSocket","WebSocket pèmèt kominikasyon nan toude direksyon sou yon koneksyon.","WebSocket permet une communication bidirectionnelle sur une connexion.","WebSocket enables two-way communication over a connection."],["CDN","CDN","Yon CDN ka sèvi kontni depi sèvè ki pi pre itilizatè.","Un CDN peut servir du contenu depuis des serveurs proches des utilisateurs.","A CDN can serve content from servers closer to users."],["62 bit","62-bit","62 bit ka reprezante 4611686018427387904 konbinezon diferan.","62 bits peuvent représenter 4611686018427387904 combinaisons distinctes.","62 bits can represent 4611686018427387904 distinct combinations."],["Load balancer","Load balancer","Yon balansè chaj distribye demann ant plizyè sèvè.","Un répartiteur de charge distribue les requêtes entre plusieurs serveurs.","A load balancer distributes requests among servers."],["Latency","Latency","Latans se reta ant yon aksyon ak repons li.","La latence est le délai entre une action et sa réponse.","Latency is the delay between an action and its response."],["63 bit","63-bit","63 bit ka reprezante 9223372036854775808 konbinezon diferan.","63 bits peuvent représenter 9223372036854775808 combinaisons distinctes.","63 bits can represent 9223372036854775808 distinct combinations."],["Bandwidth","Bandwidth","Debi maksimòm yon lyen limite kantite done li ka transmèt pa segonn.","La bande passante limite la quantité de données transmissibles par seconde.","Link bandwidth limits the amount of data that can be transmitted per second."],["Fiber optics","Fiber optics","Fib optik transmèt enfòmasyon ak limyè.","La fibre optique transmet des informations par la lumière.","Optical fiber transmits information using light."],["64 bit","64-bit","64 bit ka reprezante 18446744073709551616 konbinezon diferan.","64 bits peuvent représenter 18446744073709551616 combinaisons distinctes.","64 bits can represent 18446744073709551616 distinct combinations."],["Ethernet","Ethernet","Ethernet se yon fanmi estanda rezo lokal.","Ethernet est une famille de normes de réseau local.","Ethernet is a family of local networking standards."],["Router","Router","Yon routeur voye pakè ant rezo.","Un routeur transmet des paquets entre réseaux.","A router forwards packets between networks."],["1 B","1 bytes","1 byte estanda egal 8 bit.","1 octets correspondent à 8 bits.","1 standard bytes equal 8 bits."],["MAC address","MAC address","Yon adrès MAC Ethernet tipik gen 48 bit.","Une adresse MAC Ethernet typique contient 48 bits.","A typical Ethernet MAC address contains 48 bits."],["DHCP","DHCP","DHCP ka bay aparèy adrès IP otomatikman.","DHCP peut attribuer automatiquement des adresses IP.","DHCP can automatically assign IP addresses."],["2 B","2 bytes","2 byte estanda egal 16 bit.","2 octets correspondent à 16 bits.","2 standard bytes equal 16 bits."],["SMTP","SMTP","SMTP sèvi pou transfere mesaj imèl.","SMTP sert à transférer des courriels.","SMTP is used to transfer email messages."],["IMAP","IMAP","IMAP pèmèt aksè ak mesaj imèl sou yon sèvè.","IMAP permet d’accéder aux courriels sur un serveur.","IMAP enables access to email stored on a server."],["3 B","3 bytes","3 byte estanda egal 24 bit.","3 octets correspondent à 24 bits.","3 standard bytes equal 24 bits."],["SSH","SSH","SSH pèmèt koneksyon aleka chifre.","SSH permet des connexions distantes chiffrées.","SSH enables encrypted remote connections."],["HTML canvas","HTML canvas","Canvas pèmèt JavaScript trase grafik sou yon paj.","Canvas permet à JavaScript de dessiner des graphiques sur une page.","Canvas lets JavaScript draw graphics on a page."],["4 B","4 bytes","4 byte estanda egal 32 bit.","4 octets correspondent à 32 bits.","4 standard bytes equal 32 bits."],["WebAssembly","WebAssembly","WebAssembly se yon fòma enstriksyon binè pòtab.","WebAssembly est un format d’instructions binaires portable.","WebAssembly is a portable binary instruction format."],["Cookie","Cookie","Yon cookie HTTP ka kenbe yon ti kantite done pou yon sit.","Un cookie HTTP peut conserver une petite quantité de données pour un site.","An HTTP cookie can store a small amount of site data."],["5 B","5 bytes","5 byte estanda egal 40 bit.","5 octets correspondent à 40 bits.","5 standard bytes equal 40 bits."],["Accessibility","Accessibility","Tèks alt ka dekri yon imaj pou lektè ekran.","Le texte alternatif peut décrire une image aux lecteurs d’écran.","Alt text can describe an image to screen readers."],["Responsive design","Responsive design","Yon sit responsif adapte prezantasyon li ak gwosè ekran.","Un site responsive adapte sa présentation à la taille de l’écran.","A responsive site adapts its layout to screen size."],["6 B","6 bytes","6 byte estanda egal 48 bit.","6 octets correspondent à 48 bits.","6 standard bytes equal 48 bits."],["QR 1994","QR 1994","Denso Wave te kreye kòd QR an 1994.","Denso Wave a créé le code QR en 1994.","Denso Wave created the QR code in 1994."],["Bluetooth 1999","Bluetooth 1999","Premye spesifikasyon Bluetooth te pibliye an 1999.","La première spécification Bluetooth a été publiée en 1999.","The first Bluetooth specification was published in 1999."],["7 B","7 bytes","7 byte estanda egal 56 bit.","7 octets correspondent à 56 bits.","7 standard bytes equal 56 bits."],["ARPANET","ARPANET","Premye mesaj ARPANET te voye an 1969.","Le premier message ARPANET a été envoyé en 1969.","The first ARPANET message was sent in 1969."],["ENIAC","ENIAC","ENIAC te prezante piblikman an 1946.","ENIAC a été présenté publiquement en 1946.","ENIAC was publicly unveiled in 1946."],["8 B","8 bytes","8 byte estanda egal 64 bit.","8 octets correspondent à 64 bits.","8 standard bytes equal 64 bits."],["IBM PC","IBM PC","IBM te lanse òdinatè pèsonèl 5150 an 1981.","IBM a lancé son PC 5150 en 1981.","IBM launched its 5150 personal computer in 1981."],["Macintosh","Macintosh","Premye Macintosh te lanse an 1984.","Le premier Macintosh a été lancé en 1984.","The first Macintosh launched in 1984."],["9 B","9 bytes","9 byte estanda egal 72 bit.","9 octets correspondent à 72 bits.","9 standard bytes equal 72 bits."],["Apollo","Apollo","Apollo Guidance Computer te ede astwonòt navige nan misyon Apollo yo.","L’Apollo Guidance Computer aidait les astronautes à naviguer lors des missions Apollo.","The Apollo Guidance Computer helped astronauts navigate Apollo missions."],["Turing","Turing","Alan Turing te dekri yon modèl matematik kalkil an 1936.","Alan Turing a décrit un modèle mathématique du calcul en 1936.","Alan Turing described a mathematical model of computation in 1936."],["10 B","10 bytes","10 byte estanda egal 80 bit.","10 octets correspondent à 80 bits.","10 standard bytes equal 80 bits."],["Grace Hopper","Grace Hopper","Grace Hopper te ede devlope youn nan premye sistèm konpilasyon yo.","Grace Hopper a contribué à développer un des premiers systèmes de compilation.","Grace Hopper helped develop one of the earliest compiler systems."],["Ada Lovelace","Ada Lovelace","Ada Lovelace te pibliye nòt sou machin analitik Babbage an 1843.","Ada Lovelace a publié des notes sur la machine analytique de Babbage en 1843.","Ada Lovelace published notes on Babbage’s Analytical Engine in 1843."],["11 B","11 bytes","11 byte estanda egal 88 bit.","11 octets correspondent à 88 bits.","11 standard bytes equal 88 bits."],["Hedy Lamarr","Hedy Lamarr","Hedy Lamarr ak George Antheil te patante yon sistèm kominikasyon ak sote frekans.","Hedy Lamarr et George Antheil ont breveté un système à saut de fréquence.","Hedy Lamarr and George Antheil patented a frequency-hopping communication system."],["Linux kernel","Linux kernel","Nwayo Linux la sèvi nan Android tou.","Le noyau Linux est également utilisé dans Android.","The Linux kernel is also used in Android."],["Unix","Unix","Unix te kòmanse devlope nan Bell Labs an 1969.","Unix a commencé à être développé aux Bell Labs en 1969.","Unix development began at Bell Labs in 1969."],["12 B","12 bytes","12 byte estanda egal 96 bit.","12 octets correspondent à 96 bits.","12 standard bytes equal 96 bits."],["WWW 1993","WWW 1993","CERN te mete lojisyèl Web la nan domèn piblik an 1993.","Le CERN a placé le logiciel du Web dans le domaine public en 1993.","CERN placed Web software in the public domain in 1993."],["Wikipedia","Wikipedia","Wikipedia te lanse an 2001.","Wikipédia a été lancée en 2001.","Wikipedia launched in 2001."],["13 B","13 bytes","13 byte estanda egal 104 bit.","13 octets correspondent à 104 bits.","13 standard bytes equal 104 bits."],["YouTube","YouTube","YouTube te lanse an 2005.","YouTube a été lancé en 2005.","YouTube launched in 2005."],["Email","Email","Ray Tomlinson te itilize siy @ nan adrès imèl rezo nan ane 1970 yo.","Ray Tomlinson a utilisé le signe @ dans les adresses de courriel réseau dans les années 1970.","Ray Tomlinson used @ in network email addresses in the 1970s."],["14 B","14 bytes","14 byte estanda egal 112 bit.","14 octets correspondent à 112 bits.","14 standard bytes equal 112 bits."],["Touchscreen","Touchscreen","Yon ekran taktil kapasitif detekte chanjman nan kapasite elektrik.","Un écran tactile capacitif détecte des variations de capacité électrique.","A capacitive touchscreen detects changes in electrical capacitance."],["3D printing","3D printing","Enpresyon 3D ka konstwi objè kouch pa kouch.","L’impression 3D peut construire des objets couche par couche.","3D printing can build objects layer by layer."],["15 B","15 bytes","15 byte estanda egal 120 bit.","15 octets correspondent à 120 bits.","15 standard bytes equal 120 bits."],["Solar cell","Solar cell","Yon selil fotovòltayik konvèti limyè an elektrisite.","Une cellule photovoltaïque convertit la lumière en électricité.","A photovoltaic cell converts light into electricity."],["Battery","Battery","Yon batri estoke enèji chimik epi ka bay enèji elektrik.","Une batterie stocke de l’énergie chimique et peut fournir de l’énergie électrique.","A battery stores chemical energy and can supply electrical energy."],["16 B","16 bytes","16 byte estanda egal 128 bit.","16 octets correspondent à 128 bits.","16 standard bytes equal 128 bits."],["Resistor","Resistor","Yon rezistans limite kouran elektrik.","Une résistance limite le courant électrique.","A resistor limits electrical current."],["Capacitor","Capacitor","Yon kondansatè estoke enèji nan yon chan elektrik.","Un condensateur stocke de l’énergie dans un champ électrique.","A capacitor stores energy in an electric field."],["17 B","17 bytes","17 byte estanda egal 136 bit.","17 octets correspondent à 136 bits.","17 standard bytes equal 136 bits."],["Inductor","Inductor","Yon endiktans estoke enèji nan yon chan mayetik.","Une inductance stocke de l’énergie dans un champ magnétique.","An inductor stores energy in a magnetic field."],["Diode","Diode","Yon dyòd òdinè favorize kouran nan yon direksyon.","Une diode ordinaire favorise le courant dans un sens.","An ordinary diode favors current flow in one direction."],["18 B","18 bytes","18 byte estanda egal 144 bit.","18 octets correspondent à 144 bits.","18 standard bytes equal 144 bits."],["Logic gate","Logic gate","Yon pòt lojik aplike yon operasyon lojik sou siyal.","Une porte logique applique une opération logique à des signaux.","A logic gate applies a logical operation to signals."],["Microcontroller","Microcontroller","Yon mikwokontwolè ka entegre CPU, memwa ak periferik sou yon chip.","Un microcontrôleur peut intégrer CPU, mémoire et périphériques sur une puce.","A microcontroller can integrate CPU, memory and peripherals on one chip."],["19 B","19 bytes","19 byte estanda egal 152 bit.","19 octets correspondent à 152 bits.","19 standard bytes equal 152 bits."],["FPGA","FPGA","Yon FPGA gen lojik dijital ki ka rekonfigire.","Un FPGA contient une logique numérique reconfigurable.","An FPGA contains reconfigurable digital logic."],["Quantum bit","Quantum bit","Yon qubit ka nan yon sipèpozisyon eta.","Un qubit peut être dans une superposition d’états.","A qubit can be in a superposition of states."],["20 B","20 bytes","20 byte estanda egal 160 bit.","20 octets correspondent à 160 bits.","20 standard bytes equal 160 bits."],["Quantum error","Quantum error","Koreksyon erè kantik ka itilize plizyè qubit fizik pou pwoteje yon qubit lojik.","La correction d’erreurs quantiques peut utiliser plusieurs qubits physiques pour protéger un qubit logique.","Quantum error correction can use multiple physical qubits to protect a logical qubit."],["Blockchain","Blockchain","Yon blockchain ka lye blòk ak anprent kriptografik.","Une blockchain peut relier les blocs par des empreintes cryptographiques.","A blockchain can link blocks using cryptographic hashes."],["21 B","21 bytes","21 byte estanda egal 168 bit.","21 octets correspondent à 168 bits.","21 standard bytes equal 168 bits."],["Digital signature","Digital signature","Yon siyati dijital ka verifye entegrite ak otantisite yon mesaj.","Une signature numérique peut vérifier l’intégrité et l’authenticité d’un message.","A digital signature can verify message integrity and authenticity."],["Encryption","Encryption","Chifreman transfòme done pou limite aksè san kle apwopriye.","Le chiffrement transforme les données pour limiter l’accès sans clé appropriée.","Encryption transforms data to restrict access without the appropriate key."],["22 B","22 bytes","22 byte estanda egal 176 bit.","22 octets correspondent à 176 bits.","22 standard bytes equal 176 bits."],["AES","AES","AES itilize blòk 128 bit.","AES utilise des blocs de 128 bits.","AES uses 128-bit blocks."],["SHA-256","SHA-256","SHA-256 pwodui yon anprent 256 bit.","SHA-256 produit une empreinte de 256 bits.","SHA-256 produces a 256-bit digest."],["23 B","23 bytes","23 byte estanda egal 184 bit.","23 octets correspondent à 184 bits.","23 standard bytes equal 184 bits."],["RSA","RSA","RSA pote non Rivest, Shamir ak Adleman.","RSA porte les noms de Rivest, Shamir et Adleman.","RSA is named after Rivest, Shamir and Adleman."],["CAPTCHA","CAPTCHA","CAPTCHA fèt pou ede distenge moun ak pwogram otomatik.","Un CAPTCHA aide à distinguer les humains des programmes automatisés.","A CAPTCHA is designed to help distinguish humans from automated programs."],["24 B","24 bytes","24 byte estanda egal 192 bit.","24 octets correspondent à 192 bits.","24 standard bytes equal 192 bits."],["Malware","Malware","Malveyan se lojisyèl ki fèt pou fè domaj oswa aksè san otorizasyon.","Un logiciel malveillant est conçu pour nuire ou accéder sans autorisation.","Malware is software designed to cause harm or unauthorized access."],["Sandbox","Sandbox","Yon sandbox ka izole yon pwogram pou limite aksè li.","Un bac à sable peut isoler un programme pour limiter ses accès.","A sandbox can isolate a program to restrict its access."],["25 B","25 bytes","25 byte estanda egal 200 bit.","25 octets correspondent à 200 bits.","25 standard bytes equal 200 bits."],["Least privilege","Least privilege","Prensip privilèj minimòm limite pèmisyon ak sa ki nesesè.","Le principe du moindre privilège limite les permissions au nécessaire.","Least privilege limits permissions to what is necessary."],["Password manager","Password manager","Yon jesyonè modpas ka jenere modpas diferan pou chak kont.","Un gestionnaire de mots de passe peut générer des mots de passe distincts pour chaque compte.","A password manager can generate different passwords for each account."],["26 B","26 bytes","26 byte estanda egal 208 bit.","26 octets correspondent à 208 bits.","26 standard bytes equal 208 bits."],["Public key","Public key","Yon kle piblik ka pataje san revele kle prive ki koresponn lan.","Une clé publique peut être partagée sans révéler la clé privée correspondante.","A public key can be shared without revealing its corresponding private key."],["Version control","Version control","Kontwòl vèsyon kenbe istwa chanjman nan fichye.","Le contrôle de versions conserve l’historique des modifications.","Version control records the history of file changes."],["Merge","Merge","Yon merge konbine istwa devlopman nan Git.","Une fusion combine des historiques de développement dans Git.","A Git merge combines development histories."],["27 B","27 bytes","27 byte estanda egal 216 bit.","27 octets correspondent à 216 bits.","27 standard bytes equal 216 bits."],["Branch","Branch","Yon branch Git se yon referans mobil sou yon commit.","Une branche Git est une référence mobile vers un commit.","A Git branch is a movable reference to a commit."],["REST","REST","REST se yon stil achitekti pou sistèm distribye.","REST est un style architectural pour les systèmes distribués.","REST is an architectural style for distributed systems."],["28 B","28 bytes","28 byte estanda egal 224 bit.","28 octets correspondent à 224 bits.","28 standard bytes equal 224 bits."],["GraphQL","GraphQL","GraphQL pèmèt kliyan presize chan done yo bezwen.","GraphQL permet aux clients de préciser les champs souhaités.","GraphQL lets clients specify the fields they need."],["OAuth","OAuth","OAuth se yon kad pou delegasyon otorizasyon.","OAuth est un cadre de délégation d’autorisation.","OAuth is a framework for delegated authorization."],["29 B","29 bytes","29 byte estanda egal 232 bit.","29 octets correspondent à 232 bits.","29 standard bytes equal 232 bits."],["JWT","JWT","Yon JWT ka reprezante deklarasyon nan yon fòma konpak.","Un JWT peut représenter des déclarations dans un format compact.","A JWT can represent claims in a compact format."],["HTTP 404","HTTP 404","Kòd HTTP 404 endike resous la pa jwenn.","Le code HTTP 404 indique qu’une ressource est introuvable.","HTTP 404 indicates a resource was not found."],["30 B","30 bytes","30 byte estanda egal 240 bit.","30 octets correspondent à 240 bits.","30 standard bytes equal 240 bits."],["HTTP 201","HTTP 201","Kòd HTTP 201 endike yon resous te kreye.","Le code HTTP 201 indique qu’une ressource a été créée.","HTTP 201 indicates a resource was created."],["HTTP 503","HTTP 503","Kòd HTTP 503 endike sèvis la pa disponib tanporèman.","Le code HTTP 503 indique une indisponibilité temporaire du service.","HTTP 503 indicates temporary service unavailability."],["31 B","31 bytes","31 byte estanda egal 248 bit.","31 octets correspondent à 248 bits.","31 standard bytes equal 248 bits."],["HTTP 301","HTTP 301","Kòd HTTP 301 endike yon redireksyon pèmanan.","Le code HTTP 301 indique une redirection permanente.","HTTP 301 indicates a permanent redirect."],["HTTP 429","HTTP 429","Kòd HTTP 429 endike twòp demann.","Le code HTTP 429 indique trop de requêtes.","HTTP 429 indicates too many requests."],["32 B","32 bytes","32 byte estanda egal 256 bit.","32 octets correspondent à 256 bits.","32 standard bytes equal 256 bits."],["Boolean","Boolean","Yon valè bouleyen ka vre oswa fo.","Une valeur booléenne peut être vraie ou fausse.","A Boolean value can be true or false."],["Array","Array","Yon tablo pwogramasyon ka kenbe yon seri eleman endekse.","Un tableau peut contenir une suite d’éléments indexés.","An array can hold a sequence of indexed elements."],["33 B","33 bytes","33 byte estanda egal 264 bit.","33 octets correspondent à 264 bits.","33 standard bytes equal 264 bits."],["Hash table","Hash table","Yon tablo hash itilize yon fonksyon hash pou jwenn pozisyon kle.","Une table de hachage utilise une fonction de hachage pour localiser les clés.","A hash table uses a hash function to locate keys."],["Binary search","Binary search","Rechèch binè divize yon espas rechèch òdone an de nan chak etap.","La recherche binaire divise un espace de recherche trié en deux à chaque étape.","Binary search halves a sorted search space at each step."],["34 B","34 bytes","34 byte estanda egal 272 bit.","34 octets correspondent à 272 bits.","34 standard bytes equal 272 bits."],["Tree","Tree","Yon pyebwa nan teyori graf se yon graf konekte san sik.","Un arbre en théorie des graphes est un graphe connexe sans cycle.","A tree in graph theory is a connected graph without cycles."],["Graph","Graph","Yon graf ka reprezante relasyon ant nœud.","Un graphe peut représenter des relations entre des sommets.","A graph can represent relationships between vertices."],["35 B","35 bytes","35 byte estanda egal 280 bit.","35 octets correspondent à 280 bits.","35 standard bytes equal 280 bits."],["Deadlock","Deadlock","Yon deadlock ka rive lè pwosesis ap tann resous youn nan men lòt.","Un interblocage peut survenir lorsque des processus attendent mutuellement des ressources.","A deadlock can occur when processes wait on each other’s resources."],["Thread","Thread","Plizyè thread nan menm pwosesis ka pataje memwa.","Plusieurs threads d’un même processus peuvent partager la mémoire.","Threads within a process can share memory."],["36 B","36 bytes","36 byte estanda egal 288 bit.","36 octets correspondent à 288 bits.","36 standard bytes equal 288 bits."],["Garbage collection","Garbage collection","Koleksyon fatra ka rekipere memwa objè ki pa aksesib ankò.","Le ramasse-miettes peut récupérer la mémoire des objets devenus inaccessibles.","Garbage collection can reclaim memory of unreachable objects."],["Stack overflow","Stack overflow","Twòp apèl fonksyon anpile ka lakòz stack overflow.","Trop d’appels de fonctions empilés peuvent provoquer un débordement de pile.","Too many nested function calls can cause a stack overflow."],["37 B","37 bytes","37 byte estanda egal 296 bit.","37 octets correspondent à 296 bits.","37 standard bytes equal 296 bits."],["Floating point","Floating point","Nimewo floating point pa ka reprezante tout fraksyon desimal egzakteman.","Les nombres flottants ne représentent pas exactement toutes les fractions décimales.","Floating-point numbers cannot represent every decimal fraction exactly."],["Unicode emoji","Unicode emoji","Yon emoji vizib ka fèt ak plizyè kòd Unicode.","Un emoji visible peut être composé de plusieurs points de code Unicode.","A visible emoji can consist of multiple Unicode code points."],["38 B","38 bytes","38 byte estanda egal 304 bit.","38 octets correspondent à 304 bits.","38 standard bytes equal 304 bits."],["Regular expression","Regular expression","Yon ekspresyon regilye ka dekri yon modèl tèks.","Une expression régulière peut décrire un motif textuel.","A regular expression can describe a text pattern."],["Compression","Compression","Konpresyon san pèt pèmèt rekonstriksyon done orijinal egzakteman.","La compression sans perte permet de reconstruire exactement les données originales.","Lossless compression permits exact reconstruction of original data."],["39 B","39 bytes","39 byte estanda egal 312 bit.","39 octets correspondent à 312 bits.","39 standard bytes equal 312 bits."],["Checksum","Checksum","Yon checksum ka ede detekte erè transmisyon.","Une somme de contrôle peut aider à détecter des erreurs de transmission.","A checksum can help detect transmission errors."],["RAID","RAID","RAID 1 itilize kopi done sou plizyè disk.","RAID 1 utilise des copies de données sur plusieurs disques.","RAID 1 mirrors data across drives."],["40 B","40 bytes","40 byte estanda egal 320 bit.","40 octets correspondent à 320 bits.","40 standard bytes equal 320 bits."],["SSD TRIM","SSD TRIM","TRIM pèmèt sistèm nan enfòme SSD sou blòk ki pa itilize ankò.","TRIM permet au système d’indiquer au SSD les blocs inutilisés.","TRIM lets the system tell an SSD which blocks are no longer in use."],["BIOS","BIOS","BIOS tradisyonèl inisyalize materyèl lè òdinatè kòmanse.","Le BIOS traditionnel initialise le matériel au démarrage.","Traditional BIOS initializes hardware at startup."],["41 B","41 bytes","41 byte estanda egal 328 bit.","41 octets correspondent à 328 bits.","41 standard bytes equal 328 bits."],["UEFI","UEFI","UEFI defini yon entèfas ant firmware ak sistèm operasyon.","UEFI définit une interface entre le firmware et le système d’exploitation.","UEFI defines an interface between firmware and the operating system."],["Kernel","Kernel","Nwayo sistèm operasyon an jere resous materyèl.","Le noyau du système d’exploitation gère les ressources matérielles.","An operating system kernel manages hardware resources."],["File system","File system","Yon sistèm fichye òganize done sou yon aparèy depo.","Un système de fichiers organise les données sur un support de stockage.","A file system organizes data on a storage device."],["42 B","42 bytes","42 byte estanda egal 336 bit.","42 octets correspondent à 336 bits.","42 standard bytes equal 336 bits."],["Process","Process","Yon pwosesis se yon egzanp pwogram k ap egzekite.","Un processus est une instance d’un programme en cours d’exécution.","A process is an instance of a running program."],["Virtual memory","Virtual memory","Memwa vityèl bay pwosesis yon espas adrès abstrè.","La mémoire virtuelle fournit un espace d’adressage abstrait aux processus.","Virtual memory provides processes an abstract address space."],["43 B","43 bytes","43 byte estanda egal 344 bit.","43 octets correspondent à 344 bits.","43 standard bytes equal 344 bits."],["Interrupt","Interrupt","Yon entèripsyon ka fè CPU trete yon evènman.","Une interruption peut amener le CPU à traiter un événement.","An interrupt can cause a CPU to handle an event."],["Clock","Clock","Yon siyal revèy ka senkronize operasyon sikwi dijital.","Un signal d’horloge peut synchroniser les opérations d’un circuit numérique.","A clock signal can synchronize digital circuit operations."],["44 B","44 bytes","44 byte estanda egal 352 bit.","44 octets correspondent à 352 bits.","44 standard bytes equal 352 bits."],["Pixel","Pixel","Yon imaj raster konpoze ak piksèl.","Une image matricielle est composée de pixels.","A raster image consists of pixels."],["RGB","RGB","RGB konbine wouj, vèt ak ble pou reprezante koulè.","RGB combine le rouge, le vert et le bleu pour représenter les couleurs.","RGB combines red, green and blue to represent colors."],["45 B","45 bytes","45 byte estanda egal 360 bit.","45 octets correspondent à 360 bits.","45 standard bytes equal 360 bits."],["CMYK","CMYK","CMYK itilize cyan, magenta, jòn ak nwa nan enpresyon.","CMJN utilise cyan, magenta, jaune et noir en impression.","CMYK uses cyan, magenta, yellow and black in printing."],["Refresh rate","Refresh rate","Yon ekran 60 Hz ka rafrechi 60 fwa pa segonn.","Un écran à 60 Hz peut se rafraîchir 60 fois par seconde.","A 60 Hz display can refresh 60 times per second."],["46 B","46 bytes","46 byte estanda egal 368 bit.","46 octets correspondent à 368 bits.","46 standard bytes equal 368 bits."],["Audio sampling","Audio sampling","Yon siyal odyo dijital ka reprezante ak echantiyon regilye.","Un signal audio numérique peut être représenté par des échantillons réguliers.","Digital audio can be represented by regularly spaced samples."],["MIDI","MIDI","MIDI ka transmèt enstriksyon mizikal olye son anrejistre.","MIDI peut transmettre des instructions musicales plutôt que du son enregistré.","MIDI can transmit musical instructions rather than recorded sound."],["47 B","47 bytes","47 byte estanda egal 376 bit.","47 octets correspondent à 376 bits.","47 standard bytes equal 376 bits."],["MP3","MP3","MP3 itilize konpresyon odyo ak pèt.","MP3 utilise une compression audio avec perte.","MP3 uses lossy audio compression."],["FLAC","FLAC","FLAC konprese odyo san pèt.","FLAC compresse l’audio sans perte.","FLAC compresses audio losslessly."],["48 B","48 bytes","48 byte estanda egal 384 bit.","48 octets correspondent à 384 bits.","48 standard bytes equal 384 bits."],["Codec","Codec","Yon codec ka kode ak dekode done odyo oswa videyo.","Un codec peut encoder et décoder des données audio ou vidéo.","A codec can encode and decode audio or video data."],["Streaming","Streaming","Streaming pèmèt lekti medya pandan done ap rive.","Le streaming permet de lire un média pendant sa réception.","Streaming enables media playback as data arrives."],["49 B","49 bytes","49 byte estanda egal 392 bit.","49 octets correspondent à 392 bits.","49 standard bytes equal 392 bits."],["Buffer","Buffer","Yon buffer ka kenbe done tanporèman pandan transfè.","Un tampon peut conserver temporairement des données pendant un transfert.","A buffer can temporarily hold data during transfer."],["Augmented reality","Augmented reality","Reyalite ogmante ajoute eleman dijital sou anviwònman reyèl.","La réalité augmentée ajoute des éléments numériques à l’environnement réel.","Augmented reality overlays digital elements on the real environment."],["50 B","50 bytes","50 byte estanda egal 400 bit.","50 octets correspondent à 400 bits.","50 standard bytes equal 400 bits."],["Virtual reality","Virtual reality","Reyalite vityèl ka simile yon anviwònman entèaktif.","La réalité virtuelle peut simuler un environnement interactif.","Virtual reality can simulate an interactive environment."],["IoT","IoT","Entènèt objè konekte aparèy fizik ak rezo.","L’Internet des objets connecte des appareils physiques aux réseaux.","The Internet of Things connects physical devices to networks."],["51 B","51 bytes","51 byte estanda egal 408 bit.","51 octets correspondent à 408 bits.","51 standard bytes equal 408 bits."],["MQTT","MQTT","MQTT itilize yon modèl piblikasyon ak abònman.","MQTT utilise un modèle de publication et d’abonnement.","MQTT uses a publish-subscribe model."],["Edge computing","Edge computing","Edge computing trete done pi pre kote yo pwodui.","L’edge computing traite les données près de leur source.","Edge computing processes data closer to its source."],["52 B","52 bytes","52 byte estanda egal 416 bit.","52 octets correspondent à 416 bits.","52 standard bytes equal 416 bits."],["Cloud computing","Cloud computing","Cloud computing ka bay resous enfòmatik sou demann.","Le cloud computing peut fournir des ressources informatiques à la demande.","Cloud computing can provide computing resources on demand."],["Serverless","Serverless","Serverless pèmèt devlopè itilize sèvis san jere sèvè dirèkteman.","Le serverless permet d’utiliser des services sans gérer directement les serveurs.","Serverless lets developers use services without directly managing servers."],["53 B","53 bytes","53 byte estanda egal 424 bit.","53 octets correspondent à 424 bits.","53 standard bytes equal 424 bits."],["Object storage","Object storage","Depo objè òganize done kòm objè ak kle.","Le stockage objet organise les données en objets associés à des clés.","Object storage organizes data as objects with keys."],["Replication","Replication","Replikasyon ka kenbe kopi done sou plizyè sistèm.","La réplication peut conserver des copies de données sur plusieurs systèmes.","Replication can maintain copies of data across systems."],["54 B","54 bytes","54 byte estanda egal 432 bit.","54 octets correspondent à 432 bits.","54 standard bytes equal 432 bits."],["Sharding","Sharding","Sharding divize done ant plizyè patisyon.","Le sharding répartit les données entre plusieurs partitions.","Sharding divides data across partitions."],["Monitoring","Monitoring","Siveyans ka mezire sante ak pèfòmans yon sistèm.","La surveillance peut mesurer la santé et les performances d’un système.","Monitoring can measure system health and performance."],["55 B","55 bytes","55 byte estanda egal 440 bit.","55 octets correspondent à 440 bits.","55 standard bytes equal 440 bits."],["Logging","Logging","Jounal sistèm ka anrejistre evènman pou dyagnostik.","Les journaux peuvent enregistrer des événements pour le diagnostic.","Logs can record events for diagnostics."],["Tracing","Tracing","Tracing distribye ka swiv yon demann atravè plizyè sèvis.","Le traçage distribué peut suivre une requête à travers plusieurs services.","Distributed tracing can follow a request across multiple services."],["56 B","56 bytes","56 byte estanda egal 448 bit.","56 octets correspondent à 448 bits.","56 standard bytes equal 448 bits."]];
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
  return <article className="relative isolate mt-6 overflow-hidden rounded-3xl border border-amber/40 bg-white p-4 sm:p-6 text-slate-900 shadow-lg dark:bg-slate-950 dark:text-white dark:shadow-xl">
    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-50 via-white to-amber-50 dark:from-indigo-950 dark:via-slate-950 dark:to-slate-900"/>
    <div aria-hidden="true" className="absolute -right-16 -top-16 -z-10 h-64 w-64 rounded-full bg-amber/20 blur-3xl"/>
    <div className="flex items-center justify-between gap-3"><span className="font-mono text-[9px] sm:text-[10px] tracking-widest text-amber-800 dark:text-amber">✦ WEBSTER TECHNOLOGY SCHOOL</span><span className="shrink-0 rounded-full border border-amber/40 px-3 py-1 font-mono text-xs text-amber-800 dark:text-amber">{String(index+1).padStart(2,'0')} / {technologyFacts.length}</span></div>
    <div className="mt-5 flex items-center gap-3"><span className="rounded-xl border border-amber/30 bg-amber/10 p-3 text-2xl">💡</span><div><h4 className="font-display text-xl sm:text-2xl text-slate-900 dark:text-white">{labels[0]}</h4><p className="mt-1 font-mono text-[10px] tracking-widest text-slate-600 dark:text-slate-400">{labels[1]}</p></div></div>
    <div className="relative mt-5 overflow-hidden rounded-2xl border border-indigo-400/30 bg-indigo-100 dark:bg-indigo-950 p-6 text-center" style={{backgroundImage:'radial-gradient(circle at center, #4338ca66, transparent 70%), radial-gradient(circle, #818cf855 1px, transparent 1px)',backgroundSize:'auto, 18px 18px'}}><div className="break-words font-mono text-2xl sm:text-4xl font-bold tracking-wider text-amber-800 dark:text-amber">{fact[0]}</div><div className="mt-2 text-xs tracking-widest text-indigo-800 dark:text-indigo-200">{fact[1]}</div></div>
    <h5 className="mt-5 font-display text-xl font-semibold text-amber-800 dark:text-amber">{fact[1]}</h5><p className="mt-2 text-sm sm:text-base leading-6 sm:leading-7 text-slate-700 dark:text-slate-200">{fact[language==='ht'?2:language==='fr'?3:4]}</p>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/10 pt-4 text-xs text-slate-600 dark:text-slate-400"><span>✦ {labels[2]}</span><span>◷ {labels[3]}</span></div>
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
      <div className="lg:hidden"><DailyTechnologyFact /></div>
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
    <div className="relative isolate flex min-h-screen flex-col bg-chalk text-ink">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 hidden xl:block">
        <div className="absolute inset-y-0 left-0 w-[max(0px,calc((100vw-1440px)/2))] bg-gradient-to-r from-amber-100/80 to-transparent dark:from-indigo-950/90" />
        <div className="absolute inset-y-0 right-0 w-[max(0px,calc((100vw-1440px)/2))] bg-gradient-to-l from-amber-100/80 to-transparent dark:from-indigo-950/90" />
        <div className="absolute inset-y-0 left-0 w-[max(0px,calc((100vw-1440px)/2))] opacity-40 dark:opacity-70" style={{backgroundImage:'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22540%22%20viewBox%3D%220%200%20320%20540%22%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22%23bd903e%22%20stroke-width%3D%221.7%22%3E%3Cpath%20d%3D%22M0%2040H80L130%2090V170L180%20220H320M0%2085H60L100%20125V200L150%20250H320M0%20280H65L120%20225V150L160%20110H320M0%20340H95L145%20390V470L195%20520H320M0%20420H50L100%20370H220L270%20320H320M0%20500H65L110%20455H235L285%20405H320%22%2F%3E%3Cpath%20d%3D%22M30%200V25L55%2050M220%200V65L250%2095V160M280%20540V475L250%20445M35%20540V475L10%20450%22%2F%3E%3Ccircle%20cx%3D%22130%22%20cy%3D%2290%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22180%22%20cy%3D%22220%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22100%22%20cy%3D%22125%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22150%22%20cy%3D%22250%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22160%22%20cy%3D%22110%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22145%22%20cy%3D%22390%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22270%22%20cy%3D%22320%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22110%22%20cy%3D%22455%22%20r%3D%224%22%2F%3E%3Crect%20x%3D%22180%22%20y%3D%22275%22%20width%3D%2244%22%20height%3D%2244%22%20rx%3D%225%22%2F%3E%3Crect%20x%3D%22189%22%20y%3D%22284%22%20width%3D%2226%22%20height%3D%2226%22%20rx%3D%222%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23bd903e%22%3E%3Ccircle%20cx%3D%2280%22%20cy%3D%2240%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%2265%22%20cy%3D%22280%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%2295%22%20cy%3D%22340%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%22235%22%20cy%3D%22455%22%20r%3D%223%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',backgroundSize:'300px 500px',maskImage:'linear-gradient(to right, black 35%, transparent 100%)'}} />
        <div className="absolute inset-y-0 right-0 w-[max(0px,calc((100vw-1440px)/2))] opacity-40 dark:opacity-70" style={{backgroundImage:'url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22320%22%20height%3D%22540%22%20viewBox%3D%220%200%20320%20540%22%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22%23bd903e%22%20stroke-width%3D%221.7%22%3E%3Cpath%20d%3D%22M0%2040H80L130%2090V170L180%20220H320M0%2085H60L100%20125V200L150%20250H320M0%20280H65L120%20225V150L160%20110H320M0%20340H95L145%20390V470L195%20520H320M0%20420H50L100%20370H220L270%20320H320M0%20500H65L110%20455H235L285%20405H320%22%2F%3E%3Cpath%20d%3D%22M30%200V25L55%2050M220%200V65L250%2095V160M280%20540V475L250%20445M35%20540V475L10%20450%22%2F%3E%3Ccircle%20cx%3D%22130%22%20cy%3D%2290%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22180%22%20cy%3D%22220%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22100%22%20cy%3D%22125%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22150%22%20cy%3D%22250%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22160%22%20cy%3D%22110%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22145%22%20cy%3D%22390%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22270%22%20cy%3D%22320%22%20r%3D%224%22%2F%3E%3Ccircle%20cx%3D%22110%22%20cy%3D%22455%22%20r%3D%224%22%2F%3E%3Crect%20x%3D%22180%22%20y%3D%22275%22%20width%3D%2244%22%20height%3D%2244%22%20rx%3D%225%22%2F%3E%3Crect%20x%3D%22189%22%20y%3D%22284%22%20width%3D%2226%22%20height%3D%2226%22%20rx%3D%222%22%2F%3E%3C%2Fg%3E%3Cg%20fill%3D%22%23bd903e%22%3E%3Ccircle%20cx%3D%2280%22%20cy%3D%2240%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%2265%22%20cy%3D%22280%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%2295%22%20cy%3D%22340%22%20r%3D%223%22%2F%3E%3Ccircle%20cx%3D%22235%22%20cy%3D%22455%22%20r%3D%223%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E")',backgroundSize:'300px 500px',transform:'scaleX(-1)',maskImage:'linear-gradient(to right, black 35%, transparent 100%)'}} />
      </div>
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
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm sm:rounded-3xl lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
            <div className="grid items-start lg:gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
              <div className="relative flex min-w-0 flex-col overflow-hidden p-5 sm:p-8 lg:rounded-3xl lg:border lg:border-line lg:bg-surface lg:p-10 xl:p-12">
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
                <div className="relative mt-6 lg:hidden" id="weekly-questionnaire"><WeeklyStudy /></div>
              </div>

              <div className="border-t border-line bg-chalk/45 p-4 sm:p-6 lg:rounded-3xl lg:border lg:bg-surface">
                <div className="flex flex-col gap-4">
                  {!isLoading && <StatsDisplay stats={stats} />}
                  <div className="min-h-0">
                    <WinnerOfMonth />
                  </div>
                  <div className="hidden lg:block"><WeeklyStudy /></div>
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
