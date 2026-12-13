import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager } from 'typeorm';
import { randomInt } from 'node:crypto';
import { WeeklyQuestionnaire } from './weekly-questionnaire.entity';
import { Contestant } from './contestant.entity';
import { DailyQuestion } from './daily-question.entity';
import { QuestionAttempt } from './question-attempt.entity';
import { MonthlyWinner } from './monthly-winner.entity';
import { ContestSettings } from './contest-settings.entity';
import { SubscribeContestantDto } from './dto/subscribe-contestant.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { SubmitAnswerDto } from './dto/submit-answer.dto';

const FIRST_CORRECT_POINTS = 10;
const CLOSED_MESSAGE = 'This month\'s contest has ended — the admin needs to reset it before a new one can start.';

type ContestLanguage = 'en' | 'fr' | 'ht';

const CONTEST_TIME_ZONE = 'America/New_York';

// Compute noon in New York with DST awareness, without depending on the
// server's own time zone (Railway normally runs in UTC).
function newYorkParts(date: Date): { year: number; month: number; day: number; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: CONTEST_TIME_ZONE, year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day'), hour: value('hour') };
}

function noonNewYork(year: number, month: number, day: number): Date {
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  // New York is UTC-4 in daylight time, UTC-5 otherwise.
  const offset = newYorkParts(date).hour - 12;
  return new Date(date.getTime() - offset * 60 * 60 * 1000);
}



function weekDate(date: Date): string {
  const p = newYorkParts(date);
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

function currentPeriodMonth(): string {
  const now = newYorkParts(new Date());
  return `${now.year}-${String(now.month).padStart(2, '0')}`;
}

// Case/whitespace/accent-insensitive comparison so "Inde", "inde", "  INDE "
// and "Índe" all match — contestants shouldn't lose points to typos in
// capitalization or accents.
function normalizeAnswer(value: string): string {
  const stripped = Array.from(value.normalize('NFD'))
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code < 0x0300 || code > 0x036f; // drop combining diacritical marks
    })
    .join('');
  return stripped.trim().toLowerCase().replace(/\s+/g, ' ');
}

function localizedField(
  question: DailyQuestion,
  base: 'subject' | 'questionText' | 'correctAnswer',
  language: ContestLanguage,
): string {
  if (language === 'en') return question[base];
  const key = (base + (language === 'fr' ? 'Fr' : 'Ht')) as keyof DailyQuestion;
  return (question[key] as string | undefined) || question[base];
}

// Number of days in a "YYYY-MM" period — the monthly point goal is this many
// days times the daily first-correct-answer bonus.
function daysInPeriod(periodMonth: string): number {
  const [year, month] = periodMonth.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export interface LeaderboardResult {
  goal: number;
  prizeCents: number;
  configured: boolean;
  periodEnded: boolean;
  monthWinner?: { name: string; imageUrl: string; points: number };
  contestants: Contestant[];
}

@Injectable()
export class ContestService {
  constructor(
    @InjectRepository(Contestant)
    private readonly contestantsRepo: Repository<Contestant>,
    @InjectRepository(DailyQuestion)
    private readonly questionsRepo: Repository<DailyQuestion>,
    @InjectRepository(QuestionAttempt)
    private readonly attemptsRepo: Repository<QuestionAttempt>,
    @InjectRepository(MonthlyWinner)
    private readonly monthlyWinnersRepo: Repository<MonthlyWinner>,
    @InjectRepository(ContestSettings)
    private readonly settingsRepo: Repository<ContestSettings>,
  ) {}

  // Creates the settings row on first-ever use. Does NOT auto-roll the
  // period — once a month ends, the contest stays closed until an admin
  // explicitly resets it (see resetContest()).
  private async getSettings(manager?: EntityManager): Promise<ContestSettings> {
    const repo = manager ? manager.getRepository(ContestSettings) : this.settingsRepo;
    let settings = await repo.findOne({ where: { id: 1 } });
    if (!settings) {
      await repo.createQueryBuilder().insert().values({ id: 1, currentPeriodMonth: currentPeriodMonth() }).orIgnore().execute();
      settings = await repo.findOneByOrFail({ id: 1 });
    }
    return settings;
  }

  private isPeriodEnded(settings: ContestSettings): boolean {
    return settings.targetPoints == null && settings.currentPeriodMonth !== currentPeriodMonth();
  }

  async readConfiguration() {
    return this.getSettings();
  }

  async saveConfiguration(targetPoints: number, prizeCents: number) {
    if (!Number.isSafeInteger(targetPoints) || targetPoints < 10 || targetPoints > 1000000 ||
        !Number.isSafeInteger(prizeCents) || prizeCents < 1 || prizeCents > 100000000) {
      throw new BadRequestException('Invalid target points or prize amount.');
    }
    return this.settingsRepo.manager.transaction(async manager => {
      await this.getSettings(manager);
      const settings = await manager.findOneOrFail(ContestSettings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      if (this.isPeriodEnded(settings)) throw new ForbiddenException('Finish the closed round before changing its rules.');
      const [leader] = await manager.find(Contestant, { order: { points: 'DESC' }, take: 1 });
      if (targetPoints <= (leader?.points ?? 0)) throw new BadRequestException('Target must exceed the current leading score.');
      if (prizeCents < (settings.prizeCents ?? 10000)) throw new BadRequestException('Cannot reduce the promised prize during an active competition.');
      settings.targetPoints = targetPoints;
      settings.prizeCents = prizeCents;
      settings.nextTargetPoints = null;
      settings.nextPrizeCents = null;
      return manager.save(settings);
    });
  }

  async subscribe(dto: SubscribeContestantDto): Promise<Contestant> {
    const email = dto.email.toLowerCase();
    const existing = await this.contestantsRepo.findOne({ where: { email } });
    if (existing) return existing;

    const contestant = this.contestantsRepo.create({
      name: dto.name,
      email,
      phone: dto.phone,
      imageUrl: dto.imageUrl,
    });
    return this.contestantsRepo.save(contestant);
  }

  async getLeaderboard(): Promise<LeaderboardResult> {
    const settings = await this.getSettings();
    const periodEnded = this.isPeriodEnded(settings);
    const contestants = await this.contestantsRepo.find({
      order: { points: 'DESC', createdAt: 'ASC' },
    });

    let monthWinner: LeaderboardResult['monthWinner'];
    if (periodEnded) {
      const [leader] = contestants;
      if (leader && leader.points > 0) {
        monthWinner = { name: leader.name, imageUrl: leader.imageUrl, points: leader.points };
      }
    }

    const attempts = await this.attemptsRepo.find({ select: { contestantId: true } });
    const activeIds = new Set(attempts.map(a => a.contestantId));
    return {
      goal: settings.targetPoints ?? daysInPeriod(settings.currentPeriodMonth) * FIRST_CORRECT_POINTS,
      prizeCents: settings.prizeCents ?? 10000,
      configured: settings.targetPoints != null,
      periodEnded,
      monthWinner,
      contestants: contestants.filter(c => settings.targetPoints != null ? c.points > 0 : activeIds.has(c.id)),
    };
  }

  async getCurrentQuestion(language: ContestLanguage = 'en'): Promise<{
    id: string;
    subject: string;
    questionText: string;
    pointValue: number;
    answered: boolean;
    winnerName?: string;
    winnerImageUrl?: string;
  } | null> {
    const settings = await this.getSettings();
    if (this.isPeriodEnded(settings)) return null;

    const question = await this.getLatestQuestion();
    if (!question) return null;
    const winner = question.winnerContestantId ? await this.contestantsRepo.findOne({ where: { id: question.winnerContestantId } }) : null;

    return {
      id: question.id,
      subject: localizedField(question, 'subject', language),
      questionText: localizedField(question, 'questionText', language),
      pointValue: question.pointValue,
      answered: !!question.winnerContestantId,
      winnerName: question.winnerName,
      winnerImageUrl: winner?.imageUrl,
    };
  }

  async listWeekly() {
    return this.settingsRepo.manager.find(WeeklyQuestionnaire, { order: { week: 'DESC' } });
  }

  async publicWeekly() {
    const week = weekDate(new Date());
    return this.settingsRepo.manager.getRepository(WeeklyQuestionnaire)
      .createQueryBuilder('study')
      .where('study.published = :published AND study.week >= :week', { published: true, week })
      .orderBy('study.week', 'ASC')
      .getOne();
  }

  async saveWeekly(week: string, body: unknown) {
    const date = new Date(week + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== week || date.getUTCDay() !== 0 || week < weekDate(new Date())) throw new BadRequestException('Choose a current or future Sunday.');
    const b = body as Partial<WeeklyQuestionnaire>;
    const valid = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= 2000;
    if (!b || !b.category || !['en','fr','ht'].every(k => valid(b.category?.[k as 'en'|'fr'|'ht'])) || !Array.isArray(b.questions) || b.questions.length > 200 || typeof b.published !== 'boolean') throw new BadRequestException('Invalid questionnaire.');
    if (b.published && b.questions.length < 7) throw new BadRequestException('At least seven questions required.');
    if (!b.questions.every(q => q && ['id','en','fr','ht','answer'].every(k => valid(q[k as keyof typeof q]))) || new Set(b.questions.map(q => q.id)).size !== b.questions.length) throw new BadRequestException('Invalid or duplicate questions.');
    const points = b.points ?? {};
    if (!points || typeof points !== 'object' || Array.isArray(points) || Object.entries(points).some(([k,v]) => !/^[0-6]$/.test(k) || !Number.isInteger(v) || v < 1 || v > 2146483647)) throw new BadRequestException('Invalid daily points.');
    return this.settingsRepo.manager.transaction(async manager => {
      await this.getSettings(manager);
      await manager.findOneOrFail(ContestSettings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      const old = await manager.findOneBy(WeeklyQuestionnaire, { week });
      if (old?.published && !b.published) throw new ConflictException('Published questionnaires cannot revert to drafts.');
      if (old?.published && week < weekDate(new Date())) throw new ConflictException('Past published weeks are locked.');
      if (old?.published && week === weekDate(new Date())) {
        // Allow editing the study bank, but preserve questions already selected for competition.
        const used = await manager.findBy(DailyQuestion, { studyWeek: week });
        const sameQuestion = (a: typeof old.questions[number], c: typeof old.questions[number]) =>
          a.id === c.id && a.en === c.en && a.fr === c.fr && a.ht === c.ht && a.answer === c.answer;
        for (const daily of used) {
          const previous = old.questions.find(q => q.id === daily.studyQuestionId);
          const next = b.questions!.find(q => q.id === daily.studyQuestionId);
          if (!previous || !next || !sameQuestion(previous, next)) throw new ConflictException('Questions already published in the daily competition cannot be edited or removed.');
        }
        const p = newYorkParts(new Date());
        const day = new Date(Date.UTC(p.year,p.month-1,p.day)).getUTCDay();
        for (let i=0;i<=day;i++) {
          if (i===day && new Date() < noonNewYork(p.year,p.month,p.day)) continue;
          if ((old.points[String(i)] ?? 10) !== (points[String(i)] ?? 10)) throw new ConflictException('Past points are locked.');
        }
      }
      if (b.published && !old?.published) {
        // Preserve, rather than delete, manual questions already queued for
        // the seven days claimed by this weekly questionnaire. Shift only
        // not-yet-published manual questions to subsequent unoccupied noons.
        const first = noonNewYork(date.getUTCFullYear(), date.getUTCMonth()+1, date.getUTCDate());
        const afterWeek = noonNewYork(date.getUTCFullYear(), date.getUTCMonth()+1, date.getUTCDate()+7);
        const queue = manager.getRepository(DailyQuestion);
        const displaced = await queue.createQueryBuilder('q')
          .where('q.study_week IS NULL AND q.scheduled_at >= :first AND q.scheduled_at < :last', {
            first, last: afterWeek,
          }).orderBy('q.scheduled_at', 'ASC').getMany();
        if (displaced.some(q => !q.scheduledAt || q.scheduledAt <= new Date() || !!q.winnerContestantId)) {
          throw new ConflictException('A manual question is already published during this week; choose a future week.');
        }
        if (displaced.length) {
          const existingSlots = await queue.find({ select: { scheduledAt: true, createdAt: true } });
          const occupied = new Set(existingSlots.map(q => {
            const p = newYorkParts(q.scheduledAt ?? q.createdAt);
            return noonNewYork(p.year,p.month,p.day).getTime();
          }));
          const publishedWeeks = await manager.find(WeeklyQuestionnaire, {where: {published: true}});
          const reservedWeeks = new Set([...publishedWeeks.map(w => w.week), week]);
          let candidate = afterWeek;
          for (const item of displaced) {
            while (occupied.has(candidate.getTime()) || reservedWeeks.has(weekDate(candidate))) {
              const p = newYorkParts(candidate);
              candidate = noonNewYork(p.year,p.month,p.day+1);
            }
            await queue.update(item.id, { scheduledAt: candidate });
            occupied.add(candidate.getTime());
            const p = newYorkParts(candidate);
            candidate = noonNewYork(p.year,p.month,p.day+1);
          }
        }
      }
      return manager.save(WeeklyQuestionnaire, { week, category: b.category!, questions: b.questions!, points, published: b.published! });
    });
  }

  async getUpcomingQuestion() {
    const now = new Date();
    const p = newYorkParts(now);
    let slot = noonNewYork(p.year, p.month, p.day);
    if (slot <= now) slot = noonNewYork(p.year, p.month, p.day + 1);
    const week = weekDate(slot);
    const study = await this.settingsRepo.manager.findOneBy(WeeklyQuestionnaire, { week, published: true });
    const day = newYorkParts(slot);
    const dayIndex = new Date(Date.UTC(day.year, day.month - 1, day.day)).getUTCDay();
    if (study) return { scheduledAt: slot, pointValue: study.points[String(dayIndex)] ?? 10, weekly: true };
    const question = await this.questionsRepo.createQueryBuilder('q')
      .where('q.scheduled_at > :now', { now })
      .orderBy('q.scheduled_at', 'ASC').addOrderBy('q.created_at', 'ASC').getOne();
    return question ? { scheduledAt: question.scheduledAt, pointValue: question.pointValue, weekly: false } : null;
  }

  private validatePointValue(value: number): number {
    if (!Number.isInteger(value) || value < 1 || value > 2146483647) throw new BadRequestException('Question value must be a positive whole number within the database range.');
    return value;
  }

  async submitAnswer(dto: SubmitAnswerDto, contestantId: string): Promise<{ correct: boolean; won: boolean; points: number }> {
    return this.settingsRepo.manager.transaction(async manager => {
    await this.getSettings(manager);
    const settings = await manager.findOneOrFail(ContestSettings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
    const contestantsRepo = manager.getRepository(Contestant);
    const questionsRepo = manager.getRepository(DailyQuestion);
    const attemptsRepo = manager.getRepository(QuestionAttempt);
    if (this.isPeriodEnded(settings)) throw new ForbiddenException(CLOSED_MESSAGE);

    const contestant = await contestantsRepo.findOne({ where: { id: contestantId } });
    if (!contestant) {
      throw new NotFoundException('Subscribe to the contest before answering.');
    }

    const question = await this.getLatestQuestion(manager);
    if (!question) {
      throw new NotFoundException("There's no active question right now.");
    }

    const existingAttempt = await attemptsRepo.findOne({
      where: { questionId: question.id, contestantId: contestant.id },
    });
    if (existingAttempt) {
      throw new ConflictException("You've already answered today's question.");
    }

    // Accept a match against any of the three stored language versions —
    // a contestant browsing in English can still answer in French or Creole.
    const submitted = normalizeAnswer(dto.answer);
    const acceptedAnswers = [question.correctAnswer, question.correctAnswerFr, question.correctAnswerHt]
      .filter((a): a is string => !!a)
      .map(normalizeAnswer);
    const isCorrect = acceptedAnswers.includes(submitted);

    await attemptsRepo.save(
      attemptsRepo.create({
        questionId: question.id,
        contestantId: contestant.id,
        submittedAnswer: dto.answer,
        isCorrect,
      }),
    );

    if (!isCorrect) {
      return { correct: false, won: false, points: contestant.points };
    }

    // Atomic race: only the first correct answer claims the question.
    const result = await questionsRepo
      .createQueryBuilder()
      .update()
      .set({
        winnerContestantId: contestant.id,
        winnerName: contestant.name,
        answeredAt: new Date(),
      })
      .where('id = :id', { id: question.id })
      .andWhere('winner_contestant_id IS NULL')
      .execute();

    const won = (result.affected ?? 0) > 0;
    if (won) {
      contestant.points += question.pointValue;
      await contestantsRepo.increment({ id: contestant.id }, 'points', question.pointValue);
      if (settings.targetPoints != null && contestant.points >= settings.targetPoints) {
        await manager.save(manager.create(MonthlyWinner, {
          periodMonth: currentPeriodMonth(), contestantName: contestant.name,
          contestantImageUrl: contestant.imageUrl, points: contestant.points,
          prizeCents: settings.prizeCents,
        }));
        await contestantsRepo.createQueryBuilder().update().set({ points: 0 }).execute();
        settings.targetPoints = settings.nextTargetPoints ?? settings.targetPoints;
        settings.prizeCents = settings.nextPrizeCents ?? settings.prizeCents;
        settings.nextTargetPoints = null;
        settings.nextPrizeCents = null;
        await manager.save(settings);
      }
    }

    return { correct: true, won, points: contestant.points };
    });
  }

  async getHistory(): Promise<MonthlyWinner[]> {
    const history = await this.monthlyWinnersRepo.find({ order: { createdAt: 'DESC' } });
    const settings = await this.getSettings();
    if (!this.isPeriodEnded(settings)) return history;

    const [leader] = await this.contestantsRepo.find({
      order: { points: 'DESC', createdAt: 'ASC' }, take: 1,
    });
    if (!leader || leader.points <= 0) return history;
    if (history.some((winner) => winner.periodMonth === settings.currentPeriodMonth &&
      winner.contestantName === leader.name && winner.points === leader.points)) return history;

    // Include the completed contest before reset, without mutating history.
    // resetContest archives the same result permanently when the next contest starts.
    return [this.monthlyWinnersRepo.create({
      id: 'closed-' + settings.currentPeriodMonth,
      periodMonth: settings.currentPeriodMonth,
      contestantName: leader.name,
      contestantImageUrl: leader.imageUrl,
      points: leader.points,
      createdAt: new Date(),
    }), ...history];
  }

  // Called by the existing push scheduler. Selection remains at publication time:
  // no question is stored or disclosed ten minutes early.
  async publishDueWeeklyQuestion(): Promise<void> {
    const now = new Date();
    const day = newYorkParts(now);
    const noon = noonNewYork(day.year, day.month, day.day);
    if (now < noon) return;
    await this.settingsRepo.manager.transaction(manager => this.selectWeeklyQuestion(manager, noon));
  }

  private async selectWeeklyQuestion(manager: EntityManager, start: Date) {
    await this.getSettings(manager);
    const settings = await manager.findOneOrFail(ContestSettings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
    if (this.isPeriodEnded(settings)) return;
    const repo = manager.getRepository(DailyQuestion);
    const dayParts = newYorkParts(start);
    const end = noonNewYork(dayParts.year, dayParts.month, dayParts.day + 1);
    const existing = await repo.createQueryBuilder('q')
      .where('COALESCE(q.scheduled_at, q.created_at) >= :start AND COALESCE(q.scheduled_at, q.created_at) < :end', { start, end }).getOne();
    if (existing) return;
    const week = weekDate(start);
    const study = await manager.findOneBy(WeeklyQuestionnaire, { week, published: true });
    if (!study || start > new Date()) return;
    const used = new Set((await repo.findBy({ studyWeek: week })).map(q => q.studyQuestionId));
    const available = study.questions.filter(q => !used.has(q.id));
    if (!available.length) return;
    const q = available[randomInt(available.length)];
    const p = newYorkParts(start);
    const day = new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
    await repo.save(repo.create({
      studyWeek: week, studyQuestionId: q.id, scheduledAt: start,
      pointValue: study.points[String(day)] ?? 10,
      subject: study.category.en, subjectFr: study.category.fr, subjectHt: study.category.ht,
      questionText: q.en, questionTextFr: q.fr, questionTextHt: q.ht,
      correctAnswer: q.answer, correctAnswerFr: q.answer, correctAnswerHt: q.answer,
    }));
  }

  private async getLatestQuestion(manager?: EntityManager): Promise<DailyQuestion | null> {
    const now = new Date();
    const day = newYorkParts(now);
    const today = noonNewYork(day.year, day.month, day.day);
    const start = now < today ? noonNewYork(day.year, day.month, day.day - 1) : today;
    if (manager) await this.selectWeeklyQuestion(manager, start);
    else await this.settingsRepo.manager.transaction(m => this.selectWeeklyQuestion(m, start));
    const [question] = await (manager ? manager.getRepository(DailyQuestion) : this.questionsRepo)
      .createQueryBuilder('q')
      .where('COALESCE(q.scheduled_at, q.created_at) <= :now', { now })
      .andWhere('COALESCE(q.scheduled_at, q.created_at) >= :start', { start })
      .orderBy('COALESCE(q.scheduled_at, q.created_at)', 'DESC')
      .addOrderBy('q.created_at', 'DESC')
      .limit(1)
      .getMany();
    return question ?? null;
  }

  // Admin only. Blocked once the period has ended — reset is the only way
  // to start a new one.
  async createQuestion(dto: CreateQuestionDto): Promise<DailyQuestion> {
    return this.settingsRepo.manager.transaction(async manager => {
      await this.getSettings(manager);
      const settings = await manager.findOneOrFail(ContestSettings, {
        where: { id: 1 }, lock: { mode: 'pessimistic_write' },
      });
      if (this.isPeriodEnded(settings)) throw new ForbiddenException(CLOSED_MESSAGE);

      // The manual queue stays available as a fallback. Never allocate a slot
      // owned by a published weekly questionnaire, or one already occupied.
      const now = new Date();
      const today = newYorkParts(now);
      let scheduledAt = noonNewYork(today.year, today.month, today.day);
      if (scheduledAt <= now) scheduledAt = noonNewYork(today.year, today.month, today.day + 1);
      const repo = manager.getRepository(DailyQuestion);
      const existing = await repo.find({ select: { scheduledAt: true, createdAt: true } });
      const occupied = new Set(existing.map(q => {
        const day = newYorkParts(q.scheduledAt ?? q.createdAt);
        return noonNewYork(day.year, day.month, day.day).getTime();
      }));
      const weekly = await manager.find(WeeklyQuestionnaire, { where: { published: true } });
      const reserved = new Set(weekly.map(q => q.week));
      while (occupied.has(scheduledAt.getTime()) || reserved.has(weekDate(scheduledAt))) {
        const day = newYorkParts(scheduledAt);
        scheduledAt = noonNewYork(day.year, day.month, day.day + 1);
      }
      return repo.save(repo.create({
        scheduledAt,
        pointValue: this.validatePointValue(dto.pointValue ?? 10),
        subject: dto.subjectEn,
        questionText: dto.questionTextEn,
        correctAnswer: dto.correctAnswerEn,
        subjectFr: dto.subjectFr,
        questionTextFr: dto.questionTextFr,
        correctAnswerFr: dto.correctAnswerFr,
        subjectHt: dto.subjectHt,
        questionTextHt: dto.questionTextHt,
        correctAnswerHt: dto.correctAnswerHt,
      }));
    });
  }

  // Questions with a winner or any submitted answers are locked to protect
  // contest fairness and historical scores.
  private async editableQuestion(id: string): Promise<DailyQuestion> {
    const question = await this.questionsRepo.findOne({ where: { id } });
    if (!question) throw new NotFoundException('Question not found.');
    if (question.winnerContestantId || (question.scheduledAt && question.scheduledAt <= new Date()) || await this.attemptsRepo.count({ where: { questionId: id } })) {
      throw new ConflictException('Published or answered questions are locked and cannot be edited or deleted.');
    }
    return question;
  }

  async updateQuestion(id: string, dto: CreateQuestionDto): Promise<DailyQuestion> {
    const question = await this.editableQuestion(id);
    Object.assign(question, {
      subject: dto.subjectEn, questionText: dto.questionTextEn, correctAnswer: dto.correctAnswerEn,
      subjectFr: dto.subjectFr, questionTextFr: dto.questionTextFr, correctAnswerFr: dto.correctAnswerFr,
      subjectHt: dto.subjectHt, questionTextHt: dto.questionTextHt, correctAnswerHt: dto.correctAnswerHt,
    });
    const pointValue = this.validatePointValue(dto.pointValue ?? question.pointValue);
    if (pointValue !== question.pointValue) {
      const result = await this.questionsRepo.createQueryBuilder().update().set({
        subject: question.subject, questionText: question.questionText, correctAnswer: question.correctAnswer,
        subjectFr: question.subjectFr, questionTextFr: question.questionTextFr, correctAnswerFr: question.correctAnswerFr,
        subjectHt: question.subjectHt, questionTextHt: question.questionTextHt, correctAnswerHt: question.correctAnswerHt, pointValue,
      }).where('id = :id AND scheduled_at > clock_timestamp() AND winner_contestant_id IS NULL', { id }).execute();
      if (!result.affected) throw new ConflictException('Question value is locked after publication.');
      return this.questionsRepo.findOneByOrFail({ id });
    }
    // Update text only, never overwrite a concurrently configured point value.
    await this.questionsRepo.update(id, {
      subject: question.subject, questionText: question.questionText, correctAnswer: question.correctAnswer,
      subjectFr: question.subjectFr, questionTextFr: question.questionTextFr, correctAnswerFr: question.correctAnswerFr,
      subjectHt: question.subjectHt, questionTextHt: question.questionTextHt, correctAnswerHt: question.correctAnswerHt,
    });
    return this.questionsRepo.findOneByOrFail({ id });
  }

  async deleteQuestion(id: string): Promise<void> {
    await this.editableQuestion(id);
    await this.questionsRepo.delete(id);
  }

  async listQuestionsForAdmin(): Promise<DailyQuestion[]> {
    return this.questionsRepo.find({ order: { createdAt: 'DESC' } });
  }

  async deleteContestant(id: string): Promise<void> {
    await this.contestantsRepo.manager.transaction(async (manager) => {
      const contestant = await manager.findOne(Contestant, { where: { id } });
      if (!contestant) throw new NotFoundException('Contestant not found.');
      // Remove the participant's answers and clear any question they won.
      // Never delete other contestants or reset the entire competition.
      await manager.delete(QuestionAttempt, { contestantId: id });
      await manager.createQueryBuilder().update(DailyQuestion)
        .set({ winnerContestantId: () => 'NULL', winnerName: () => 'NULL', answeredAt: () => 'NULL' })
        .where('winner_contestant_id = :id', { id }).execute();
      await manager.delete(Contestant, id);
    });
  }

  async listContestantsForAdmin(): Promise<Contestant[]> {
    return this.contestantsRepo.find({ order: { points: 'DESC', createdAt: 'ASC' } });
  }

  // Admin only: archives the current leader as the winner of the period
  // that's ending, then resets scores and clears questions and attempts so a
  // fresh contest can start. Past monthly winners are kept as history.
  async resetContest(): Promise<void> {
    await this.settingsRepo.manager.transaction(async manager => {
      await this.getSettings(manager);
      const settings = await manager.findOneOrFail(ContestSettings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      if (settings.targetPoints != null || !this.isPeriodEnded(settings)) {
        throw new ForbiddenException('An ongoing competition cannot be reset.');
      }
      const [leader] = await manager.find(Contestant, { order: { points: 'DESC', createdAt: 'ASC' }, take: 1 });
      if (leader && leader.points > 0) {
        const existing = await manager.findOne(MonthlyWinner, { where: { periodMonth: settings.currentPeriodMonth, contestantName: leader.name, points: leader.points } });
        if (!existing) await manager.save(manager.create(MonthlyWinner, {
          periodMonth: settings.currentPeriodMonth, contestantName: leader.name,
          contestantImageUrl: leader.imageUrl, points: leader.points, prizeCents: 10000,
        }));
      }
      await manager.getRepository(Contestant).createQueryBuilder().update().set({ points: 0 }).execute();
      settings.currentPeriodMonth = currentPeriodMonth();
      settings.targetPoints = settings.nextTargetPoints;
      settings.prizeCents = settings.nextPrizeCents;
      settings.nextTargetPoints = null;
      settings.nextPrizeCents = null;
      await manager.save(settings);
    });
  }
}
