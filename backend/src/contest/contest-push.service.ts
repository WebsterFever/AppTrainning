import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ContestService } from './contest.service';
import { DailyQuestion } from './daily-question.entity';
import { ContestPushSubscription, ContestPushDelivery, ContestPushKeys } from './push-subscription.entity';
import { contestPushMessage } from './push-messages';
import { dueContestPush } from './push-schedule';

@Injectable()
export class ContestPushService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private readonly logger = new Logger(ContestPushService.name);
  constructor(private readonly db: DataSource, private readonly contest: ContestService) {}
  async onModuleInit() {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
      const repo = this.db.getRepository(ContestPushKeys);
      const keys = require('web-push').generateVAPIDKeys();
      await repo.createQueryBuilder().insert().values({id:'default', ...keys}).orIgnore().execute();
      const stored = await repo.createQueryBuilder('k').addSelect('k.privateKey').where('k.id = :id',{id:'default'}).getOneOrFail();
      process.env.VAPID_PUBLIC_KEY = stored.publicKey;
      process.env.VAPID_PRIVATE_KEY = stored.privateKey;
    }
    this.timer = setInterval(() => void this.tick(), 15000);
    void this.tick();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const push = require('web-push');
      const now = new Date();
      // Ensure the current weekly daily question exists before the notification window.
      await this.contest.publishDueWeeklyQuestion();
      const questions = await this.db.getRepository(DailyQuestion).createQueryBuilder('q')
        .where('q.scheduled_at BETWEEN :start AND :end', {start: new Date(now.getTime()-60000), end: new Date(now.getTime()+600000)}).getMany();
      for (const q of questions) {
        if (!q.scheduledAt) continue;
        const kind = dueContestPush(q.scheduledAt, now);
        if (!kind) continue;
        const subscriptions = await this.db.getRepository(ContestPushSubscription).find();
        for (const s of subscriptions) {
          const claim = await this.db.getRepository(ContestPushDelivery).createQueryBuilder().insert()
            .values({subscriptionId:s.id,questionId:q.id,kind}).orIgnore().returning('*').execute();
          if (!claim.raw.length) continue;
          try {
            await push.sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}}, JSON.stringify(contestPushMessage(s.language,q.pointValue,kind,q.id)), {
              TTL: 60, timeout: 10000, vapidDetails: {subject:'https://webstertechnologyschool.com',publicKey:process.env.VAPID_PUBLIC_KEY,privateKey:process.env.VAPID_PRIVATE_KEY}
            });
          } catch (error) {
            const status = (error as {statusCode?:number}).statusCode;
            if (status === 404 || status === 410) await this.db.getRepository(ContestPushSubscription).delete(s.id);
            this.logger.warn('Contest push delivery failed: '+(status ?? 'network error'));
          }
        }
      }
    } catch { this.logger.error('Contest push scheduler failed'); }
    finally { this.running = false; }
  }
}
