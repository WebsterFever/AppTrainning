import { BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';

export function validateParticipantPassword(password: string, confirmation: string): void {
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new BadRequestException('Password must contain at least 8 characters and at most 72 UTF-8 bytes.');
  }
  if (password !== confirmation) throw new BadRequestException('Passwords do not match.');
}

export async function hashParticipantPassword(password: string, confirmation: string): Promise<string> {
  validateParticipantPassword(password, confirmation);
  return bcrypt.hash(password, 12);
}

export async function verifyParticipantPassword(password: string, hash: string): Promise<boolean> {
  if (typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72) return false;
  return bcrypt.compare(password, hash);
}

export function digestParticipantToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function createParticipantToken(): { token: string; digest: string; expiresAt: Date } {
  const token = randomBytes(32).toString('hex');
  return { token, digest: digestParticipantToken(token), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) };
}
