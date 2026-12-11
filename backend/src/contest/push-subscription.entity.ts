import { Entity, Column, PrimaryColumn, CreateDateColumn } from 'typeorm';

@Entity('contest_push_subscriptions')
export class ContestPushSubscription {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'text' })
  endpoint: string;

  @Column({ type: 'varchar', length: 200 })
  p256dh: string;

  @Column({ type: 'varchar', length: 100 })
  auth: string;

  @Column({ type: 'varchar', length: 2, default: 'ht' })
  language: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('contest_push_deliveries')
export class ContestPushDelivery {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  subscriptionId: string;

  @PrimaryColumn({ type: 'uuid' })
  questionId: string;

  @PrimaryColumn({ type: 'varchar', length: 12 })
  kind: string;

  @CreateDateColumn()
  createdAt: Date;
}

@Entity('contest_push_keys')
export class ContestPushKeys {
  @PrimaryColumn({type:'varchar',length:16})
  id: string;
  @Column({type:'text'})
  publicKey: string;
  @Column({type:'text',select:false})
  privateKey: string;
}
