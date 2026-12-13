import { Column, Entity, PrimaryColumn } from 'typeorm';

export interface WeeklyStudyQuestion {
  id: string;
  en: string;
  fr: string;
  ht: string;
  answer: string;
}

@Entity('weekly_questionnaires')
export class WeeklyQuestionnaire {
  // Sunday date in America/New_York, YYYY-MM-DD.
  @PrimaryColumn({ type: 'varchar', length: 10 })
  week: string;

  @Column({ type: 'jsonb' })
  category: { en: string; fr: string; ht: string };

  @Column({ type: 'jsonb' })
  questions: WeeklyStudyQuestion[];

  @Column({ type: 'jsonb', default: '{}' })
  points: Record<string, number>;

  @Column({ default: false })
  published: boolean;
}
