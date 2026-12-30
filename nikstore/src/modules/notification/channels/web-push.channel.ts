import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as webpush from 'web-push';
import {
  ChannelPayload,
  PushNotificationChannel,
} from './notification-channel.abstract';
import { isPushEndpoint } from '../push-endpoint';
import {
  PushSubscriptionDocument,
  PushSubscriptionRecord,
} from '../entities/push-subscription.schema';

const TTL_SECONDS = 60 * 60 * 24; // a phone that is off for a day still gets it, older is stale
const BATCH = 50;

/**
 * Real phone/desktop notifications through the Web Push protocol (works with the storefront's
 * service worker, `public/sw.js`). Needs VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY (+ VAPID_SUBJECT);
 * without them it only logs, so local dev and tests keep working.
 */
@Injectable()
export class WebPushChannel
  extends PushNotificationChannel
  implements OnModuleInit
{
  private readonly logger = new Logger(WebPushChannel.name);
  private ready = false;

  constructor(
    @InjectModel(PushSubscriptionRecord.name)
    private readonly subModel: Model<PushSubscriptionDocument>,
    private readonly config: ConfigService,
  ) {
    super();
  }

  onModuleInit(): void {
    const publicKey = this.config.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = this.config.get<string>('VAPID_PRIVATE_KEY');
    if (!publicKey || !privateKey) {
      this.logger.warn(
        'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY not set — phone push notifications are disabled',
      );
      return;
    }
    try {
      webpush.setVapidDetails(
        this.config.get<string>('VAPID_SUBJECT') || 'mailto:admin@nikstoree.ir',
        publicKey,
        privateKey,
      );
      this.ready = true;
    } catch (err) {
      this.logger.error(
        `Invalid VAPID keys — push disabled: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  publicKey(): string | null {
    return this.ready
      ? (this.config.get<string>('VAPID_PUBLIC_KEY') ?? null)
      : null;
  }

  // ── Subscriptions ─────────────────────────────────────────────
  async subscribe(
    userId: string,
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    userAgent = '',
  ): Promise<void> {
    if (!isPushEndpoint(sub.endpoint)) {
      throw new BadRequestException('Invalid push endpoint');
    }
    // Upsert on the device's endpoint: signing in as someone else on the same phone moves it.
    await this.subModel.updateOne(
      { endpoint: sub.endpoint },
      {
        $set: {
          userId: new Types.ObjectId(userId),
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          userAgent: userAgent.slice(0, 300),
        },
      },
      { upsert: true },
    );
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.subModel.deleteOne({
      endpoint,
      userId: new Types.ObjectId(userId),
    });
  }

  // ── Sending ───────────────────────────────────────────────────
  async send(payload: ChannelPayload): Promise<void> {
    if (!this.ready) {
      this.logger.debug(
        `Push skipped (VAPID not configured): ${payload.title}`,
      );
      return;
    }
    await this.deliver({ userId: new Types.ObjectId(payload.userId) }, payload);
  }

  async sendToUsers(
    userIds: string[],
    payload: Omit<ChannelPayload, 'userId'>,
  ): Promise<void> {
    if (!this.ready || !userIds.length) return;
    await this.deliver(
      { userId: { $in: userIds.map((id) => new Types.ObjectId(id)) } },
      payload,
    );
  }

  /** Where tapping the phone notification should land. */
  static targetUrl(data?: Record<string, any>): string {
    const orderId: unknown = data?.orderId;
    return typeof orderId === 'string' && /^[a-f\d]{24}$/i.test(orderId)
      ? `/user/orders/${orderId}`
      : '/user/notifications';
  }

  private async deliver(
    filter: Record<string, unknown>,
    payload: Omit<ChannelPayload, 'userId'>,
  ): Promise<void> {
    const body = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: WebPushChannel.targetUrl(payload.data),
    });

    const cursor = this.subModel.find(filter).lean().cursor();
    const dead: string[] = [];
    let sent = 0;
    let batch: PushSubscriptionRecord[] = [];

    const flush = async () => {
      const results = await Promise.allSettled(
        batch.map((s) =>
          webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            body,
            { TTL: TTL_SECONDS, urgency: 'high' },
          ),
        ),
      );
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') return void sent++;
        const status = (r.reason as { statusCode?: number })?.statusCode;
        // 404/410 = the user revoked permission or uninstalled — forget the device.
        if (status === 404 || status === 410) dead.push(batch[i].endpoint);
        else
          this.logger.warn(
            `Push failed (${status ?? 'network'}) for one device`,
          );
      });
      batch = [];
    };

    for await (const sub of cursor) {
      const record = sub as PushSubscriptionRecord;
      // Never call a stored endpoint that is not a real push service (defence in depth).
      if (!isPushEndpoint(record.endpoint)) {
        dead.push(record.endpoint);
        continue;
      }
      batch.push(record);
      if (batch.length >= BATCH) await flush();
    }
    if (batch.length) await flush();

    if (dead.length) {
      await this.subModel.deleteMany({ endpoint: { $in: dead } });
    }
    this.logger.log(
      `Push "${payload.title}" delivered to ${sent} device(s), ${dead.length} expired`,
    );
  }
}
