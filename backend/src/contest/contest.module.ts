import { WeeklyQuestionnaire } from './weekly-questionnaire.entity';
import { ContestPushController } from './contest-push.controller';
import { ContestPushSubscription, ContestPushDelivery, ContestPushKeys } from './push-subscription.entity';
import { ContestPushService } from './contest-push.service';
import { ParticipantAuthService } from './participant-auth.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Contestant } from './contestant.entity';
import { DailyQuestion } from './daily-question.entity';
import { QuestionAttempt } from './question-attempt.entity';
import { MonthlyWinner } from './monthly-winner.entity';
import { ContestSettings } from './contest-settings.entity';
import { ContestService } from './contest.service';
import { ContestController } from './contest.controller';
import { AdminContestController } from './admin-contest.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Contestant,
      DailyQuestion,
      WeeklyQuestionnaire,
      QuestionAttempt,
      MonthlyWinner,
      ContestSettings,
      ContestPushSubscription,
      ContestPushDelivery,
      ContestPushKeys,
    ]),
  ],
  controllers: [ContestController, AdminContestController, ContestPushController],
  providers: [ContestService, ParticipantAuthService, ContestPushService],
})
export class ContestModule {}
