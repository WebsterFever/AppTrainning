import { Column, Entity, PrimaryColumn } from 'typeorm';

// Singleton row (id always 1) tracking which month the contest is currently in.
@Entity('contest_settings')
export class ContestSettings {
  @PrimaryColumn({ default: 1 })
  id: number;

  @Column({ name: 'current_period_month' })
  currentPeriodMonth: string; // "YYYY-MM"

  @Column({ name: 'target_points', type: 'integer', nullable: true })
  targetPoints: number | null;

  @Column({ name: 'prize_cents', type: 'integer', nullable: true })
  prizeCents: number | null;

  @Column({ name: 'next_target_points', type: 'integer', nullable: true })
  nextTargetPoints: number | null;

  @Column({ name: 'next_prize_cents', type: 'integer', nullable: true })
  nextPrizeCents: number | null;
}
