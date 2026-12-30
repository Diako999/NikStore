export interface ChannelPayload {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, any>;
}

export abstract class SmsNotificationChannel {
  abstract send(phone: string, body: string): Promise<void>;
}

export abstract class PushNotificationChannel {
  /** Push to every device the given user has allowed notifications on. */
  abstract send(payload: ChannelPayload): Promise<void>;
  /** The same message to many users at once (admin broadcasts). `payload.userId` is ignored. */
  abstract sendToUsers(
    userIds: string[],
    payload: Omit<ChannelPayload, 'userId'>,
  ): Promise<void>;
}
