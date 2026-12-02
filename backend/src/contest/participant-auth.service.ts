import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, MoreThan } from 'typeorm';
import { Contestant } from './contestant.entity';
import { createParticipantToken, digestParticipantToken, hashParticipantPassword, verifyParticipantPassword } from './participant-password';

@Injectable()
export class ParticipantAuthService {
  constructor(@InjectRepository(Contestant) private readonly repo: Repository<Contestant>) {}

  private async find(email: string) {
    return this.repo.createQueryBuilder('c').addSelect('c.passwordHash')
      .where('LOWER(c.email) = :email', { email: email.trim().toLowerCase() }).getOne();
  }

  private profile(c: Contestant) {
    return { id: c.id, name: c.name, email: c.email, phone: c.phone, imageUrl: c.imageUrl, points: c.points };
  }

  async claim(email: string, password: string, confirmation: string) {
    const c = await this.find(email);
    if (!c || c.passwordHash) throw new UnauthorizedException('Account cannot be claimed. Please log in.');
    const passwordHash = await hashParticipantPassword(password, confirmation);
    const session = createParticipantToken();
    const result = await this.repo.update({ id: c.id, passwordHash: IsNull() }, {
      passwordHash, sessionDigest: session.digest, sessionExpiresAt: session.expiresAt,
    });
    if (!result.affected) throw new ConflictException('Account already claimed.');
    return { participant: this.profile(c), token: session.token };
  }

  async login(email: string, password: string) {
    const c = await this.find(email);
    if (c && !c.passwordHash) throw new UnauthorizedException('Please register first.');
    if (!c?.passwordHash || !await verifyParticipantPassword(password, c.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    const session = createParticipantToken();
    const result = await this.repo.update({ id: c.id, passwordHash: c.passwordHash }, {
      sessionDigest: session.digest, sessionExpiresAt: session.expiresAt,
    });
    if (!result.affected) throw new UnauthorizedException('Credentials changed. Please log in again.');
    return { participant: this.profile(c), token: session.token };
  }

  async authenticate(header?: string): Promise<Contestant> {
    if (!header || !/^Bearer [a-f0-9]{64}$/.test(header)) throw new UnauthorizedException('Please log in.');
    const c = await this.repo.findOneBy({
      sessionDigest: digestParticipantToken(header.slice(7)), sessionExpiresAt: MoreThan(new Date()),
    });
    if (!c) throw new UnauthorizedException('Session expired. Please log in.');
    return c;
  }

  async register(input: { name: string; email: string; phone: string; imageUrl: string; password: string; confirmPassword: string }) {
    const email = input.email.trim().toLowerCase();
    const legacy = await this.find(email);
    if (legacy?.passwordHash) throw new ConflictException('Email already registered. Please log in.');
    const passwordHash = await hashParticipantPassword(input.password, input.confirmPassword);
    const session = createParticipantToken();
    if (legacy) {
      const result = await this.repo.update({ id: legacy.id, passwordHash: IsNull() }, { name: input.name.trim(), phone: input.phone.trim(), imageUrl: input.imageUrl, passwordHash, sessionDigest: session.digest, sessionExpiresAt: session.expiresAt });
      if (!result.affected) throw new ConflictException('Email already registered. Please log in.');
      return { participant: this.profile(await this.repo.findOneByOrFail({ id: legacy.id })), token: session.token };
    }
    const c = this.repo.create({ name: input.name.trim(), email, phone: input.phone.trim(),
      imageUrl: input.imageUrl, passwordHash, sessionDigest: session.digest, sessionExpiresAt: session.expiresAt });
    try { await this.repo.save(c); } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Email already registered.');
      throw error;
    }
    return { participant: this.profile(c), token: session.token };
  }

  async updateProfile(header: string | undefined, input: { name: string; email: string; phone: string; imageUrl: string; currentPassword: string; password?: string; confirmPassword?: string }) {
    const c = await this.authenticate(header);
    const existing = await this.find(c.email);
    if (!existing?.passwordHash || !await verifyParticipantPassword(input.currentPassword, existing.passwordHash)) {
      throw new UnauthorizedException('Incorrect current password.');
    }
    const email = input.email.trim().toLowerCase();
    const duplicate = await this.find(email);
    if (duplicate && duplicate.id !== c.id) throw new ConflictException('Email already registered.');
    const changes: Partial<Contestant> = { name: input.name.trim(), email, phone: input.phone.trim(), imageUrl: input.imageUrl };
    if (input.password !== undefined) {
      changes.passwordHash = await hashParticipantPassword(input.password, input.confirmPassword ?? '');
      changes.sessionDigest = null;
      changes.sessionExpiresAt = null;
    }
    try {
      const result = await this.repo.update({ id: c.id, sessionDigest: digestParticipantToken(header!.slice(7)), passwordHash: existing.passwordHash }, changes);
      if (!result.affected) throw new UnauthorizedException('Session changed. Please log in.');
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new ConflictException('Email already registered.');
      throw error;
    }
    return { participant: this.profile(Object.assign(c, changes)), requiresLogin: input.password !== undefined };
  }

  async resetPassword(id: string, password: string, confirmation: string) {
    const passwordHash = await hashParticipantPassword(password, confirmation);
    const result = await this.repo.update({ id }, { passwordHash, sessionDigest: null, sessionExpiresAt: null });
    if (!result.affected) throw new ConflictException('Participant not found.');
    return { success: true };
  }

  async me(header?: string) {
    return this.profile(await this.authenticate(header));
  }

  async logout(header?: string) {
    const c = await this.authenticate(header);
    await this.repo.update({ id: c.id, sessionDigest: digestParticipantToken(header!.slice(7)) }, {
      sessionDigest: null, sessionExpiresAt: null,
    });
    return { success: true };
  }
}
