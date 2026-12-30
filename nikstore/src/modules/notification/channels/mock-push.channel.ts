import { Injectable, Logger } from '@nestjs/common';
import {
  ChannelPayload,
  PushNotificationChannel,
} from './notification-channel.abstract';

@Injectable()
export class MockPushChannel extends PushNotificationChannel {
  private readonly logger = new Logger(MockPushChannel.name);

  send(payload: ChannelPayload): Promise<void> {
    this.logger.log(
      `🔔 [MOCK PUSH] → ${payload.userId} | ${payload.title}: ${payload.body}`,
    );
    return Promise.resolve();
  }

  sendToUsers(
    userIds: string[],
    payload: Omit<ChannelPayload, 'userId'>,
  ): Promise<void> {
    this.logger.log(
      `🔔 [MOCK PUSH] → ${userIds.length} users | ${payload.title}: ${payload.body}`,
    );
    return Promise.resolve();
  }
}
