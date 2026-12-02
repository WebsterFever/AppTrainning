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
    if (c && !c.passwordHash) return { requiresPassword: true };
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
