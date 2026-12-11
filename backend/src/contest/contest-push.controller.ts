import { Body, Controller, Get, Post, Headers, BadRequestException, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { createHash } from 'crypto';
import { ParticipantAuthService } from './participant-auth.service';
import { ContestPushSubscription } from './push-subscription.entity';

@Controller('contest/push')
@UseGuards(ThrottlerGuard)
@Throttle({default:{limit:20,ttl:60000}})
export class ContestPushController {
  constructor(private readonly db: DataSource, private readonly auth: ParticipantAuthService) {}
  @Get('key')
  key() {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) throw new ServiceUnavailableException('Push unavailable');
    return { publicKey: process.env.VAPID_PUBLIC_KEY };
  }
  @Post('subscribe')
  async subscribe(@Headers('authorization') header: string, @Body() body: any) {
    await this.auth.authenticate(header);
    this.key();
    const endpoint = body?.endpoint;
    const p256dh = body?.keys?.p256dh;
    const auth = body?.keys?.auth;
    if (typeof endpoint !== 'string' || endpoint.length > 2048 || typeof p256dh !== 'string' || !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || typeof auth !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(auth)) throw new BadRequestException('Invalid subscription');
    let url: URL;
    try { url = new URL(endpoint); } catch { throw new BadRequestException('Invalid endpoint'); }
    const host = url.hostname;
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !(host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com' || host === 'web.push.apple.com' || host.endsWith('.push.apple.com') || host.endsWith('.notify.windows.com'))) throw new BadRequestException('Unsupported push provider');
    const id = createHash('sha256').update(endpoint).digest('hex');
    await this.db.getRepository(ContestPushSubscription).upsert({id,endpoint,p256dh,auth,language:['ht','fr','en'].includes(body.language)?body.language:'ht'},['id']);
    return {enabled:true};
  }
  @Post('unsubscribe')
  async unsubscribe(@Headers('authorization') header: string, @Body() body: any) {
    await this.auth.authenticate(header);
    if (typeof body?.endpoint !== 'string' || typeof body?.auth !== 'string') throw new BadRequestException('Invalid subscription');
    await this.db.getRepository(ContestPushSubscription).delete({id:createHash('sha256').update(body.endpoint).digest('hex'),auth:body.auth});
    return {enabled:false};
  }
}
