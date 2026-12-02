import { IsEmail, IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';
import { SubscribeContestantDto } from './subscribe-contestant.dto';

export class ParticipantLoginDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MaxLength(72)
  password: string;
}

export class ParticipantClaimDto extends ParticipantLoginDto {
  @IsString()
  @MaxLength(72)
  confirmPassword: string;
}

export class ParticipantRegisterDto extends SubscribeContestantDto {
  @IsString()
  @MaxLength(72)
  password: string;

  @IsString()
  @MaxLength(72)
  confirmPassword: string;
}

export class ParticipantProfileDto extends SubscribeContestantDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(72)
  currentPassword: string;

  @IsOptional()
  @IsString()
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsString()
  @MaxLength(72)
  confirmPassword?: string;
}

export class ParticipantResetDto {
  @IsString()
  @MaxLength(72)
  password: string;

  @IsString()
  @MaxLength(72)
  confirmPassword: string;
}
