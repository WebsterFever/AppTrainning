import { Controller, Delete, Body, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ParticipantAuthService } from './participant-auth.service';
import { ParticipantResetDto } from './dto/participant-auth.dto';
import { ContestService } from './contest.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('admin/contest')
export class AdminContestController {
  constructor(private readonly contestService: ContestService, private readonly auth: ParticipantAuthService) {}

  @Get('weekly')
  weekly() { return this.contestService.listWeekly(); }

  @Patch('weekly/:week')
  saveWeekly(@Param('week') week: string, @Body() body: unknown) { return this.contestService.saveWeekly(week, body); }

  @Get('settings')
  settings() {
    return this.contestService.readConfiguration();
  }

  @Patch('settings')
  saveSettings(@Body('targetPoints') targetPoints: number, @Body('prizeCents') prizeCents: number) {
    return this.contestService.saveConfiguration(targetPoints, prizeCents);
  }

  @Post('questions')
  createQuestion(@Body() dto: CreateQuestionDto) {
    return this.contestService.createQuestion(dto);
  }

  @Patch('questions/:id')
  updateQuestion(@Param('id') id: string, @Body() dto: CreateQuestionDto) {
    return this.contestService.updateQuestion(id, dto);
  }

  @Delete('questions/:id')
  deleteQuestion(@Param('id') id: string) {
    return this.contestService.deleteQuestion(id);
  }

  @Get('questions')
  listQuestions() {
    return this.contestService.listQuestionsForAdmin();
  }

  @Get('contestants')
  listContestants() {
    return this.contestService.listContestantsForAdmin();
  }

  @Patch('contestants/:id/password')
  resetPassword(@Param('id') id: string, @Body() dto: ParticipantResetDto) {
    return this.auth.resetPassword(id, dto.password, dto.confirmPassword);
  }

  @Delete('contestants/:id')
  deleteContestant(@Param('id') id: string) {
    return this.contestService.deleteContestant(id);
  }

  @Delete('reset')
  reset() {
    return this.contestService.resetContest();
  }
}
