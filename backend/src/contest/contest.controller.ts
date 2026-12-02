import { Body, Controller, Get, Post, Query, Headers, Patch, UseGuards } from '@nestjs/common';
import { ContestService } from './contest.service';
import { ParticipantAuthService } from './participant-auth.service';
import { ParticipantLoginDto, ParticipantClaimDto, ParticipantRegisterDto, ParticipantProfileDto } from './dto/participant-auth.dto';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { SubmitAnswerDto } from './dto/submit-answer.dto';

@Controller('contest')
export class ContestController {
  constructor(private readonly contestService: ContestService, private readonly auth: ParticipantAuthService) {}

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('subscribe')
  subscribe(@Body() dto: ParticipantRegisterDto) {
    return this.auth.register(dto);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: ParticipantLoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('claim')
  claim(@Body() dto: ParticipantClaimDto) {
    return this.auth.claim(dto.email, dto.password, dto.confirmPassword);
  }

  @Get('me')
  me(@Headers('authorization') header?: string) {
    return this.auth.me(header);
  }

  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Patch('me')
  update(@Headers('authorization') header: string, @Body() dto: ParticipantProfileDto) {
    return this.auth.updateProfile(header, dto);
  }

  @Post('logout')
  logout(@Headers('authorization') header?: string) {
    return this.auth.logout(header);
  }

  @Get('leaderboard')
  async leaderboard() {
    const { goal, periodEnded, monthWinner, contestants } = await this.contestService.getLeaderboard();
    return {
      goal,
      periodEnded,
      monthWinner,
      contestants: contestants.map((c) => ({
        id: c.id,
        name: c.name,
        imageUrl: c.imageUrl,
        points: c.points,
        subscribedAt: c.createdAt,
      })),
    };
  }

  @Get('question')
  question(@Query('language') language?: 'en' | 'fr' | 'ht') {
    return this.contestService.getCurrentQuestion(language ?? 'en');
  }

  @Post('answer')
  async answer(@Body() dto: SubmitAnswerDto, @Headers('authorization') header?: string) {
    const participant = await this.auth.authenticate(header);
    return this.contestService.submitAnswer({ ...dto, email: participant.email });
  }

  @Get('history')
  history() {
    return this.contestService.getHistory();
  }
}
