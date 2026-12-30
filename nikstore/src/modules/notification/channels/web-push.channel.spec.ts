import { Types } from 'mongoose';
import * as webpush from 'web-push';
import { WebPushChannel } from './web-push.channel';

jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
}));

const sendNotification = webpush.sendNotification as jest.Mock;

const sub = (n: number) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
  p256dh: 'p',
  auth: 'a',
});

function build(vapid = true, subs: ReturnType<typeof sub>[] = []) {
  const subModel = {
    updateOne: jest.fn().mockResolvedValue({}),
    deleteOne: jest.fn().mockResolvedValue({}),
    deleteMany: jest.fn().mockResolvedValue({}),
    find: jest.fn().mockReturnValue({
      lean: () => ({
        cursor: () => ({
          async *[Symbol.asyncIterator]() {
            await Promise.resolve();
            for (const s of subs) yield s;
          },
        }),
      }),
    }),
  };
  const config = {
    get: (k: string) =>
      vapid
        ? (
            {
              VAPID_PUBLIC_KEY: 'pub',
              VAPID_PRIVATE_KEY: 'priv',
              VAPID_SUBJECT: 'mailto:a@b.c',
            } as Record<string, string>
          )[k]
        : undefined,
  };
  const channel = new WebPushChannel(subModel as never, config as never);
  channel.onModuleInit();
  return { channel, subModel };
}

describe('WebPushChannel', () => {
  beforeEach(() => jest.clearAllMocks());

  it('is disabled and sends nothing without VAPID keys', async () => {
    const { channel } = build(false, [sub(1)]);
    expect(channel.publicKey()).toBeNull();
    await channel.sendToUsers([new Types.ObjectId().toString()], {
      title: 't',
      body: 'b',
    });
    expect(sendNotification).not.toHaveBeenCalled();
  });

  it('exposes the public key when configured', () => {
    expect(build().channel.publicKey()).toBe('pub');
  });

  it('sends the title/body/url to every device of the users', async () => {
    sendNotification.mockResolvedValue({});
    const { channel } = build(true, [sub(1), sub(2)]);
    const orderId = new Types.ObjectId().toString();
    await channel.sendToUsers([new Types.ObjectId().toString()], {
      title: 'سفارش',
      body: 'ارسال شد',
      data: { orderId },
    });
    expect(sendNotification).toHaveBeenCalledTimes(2);
    const payload: unknown = JSON.parse(
      (sendNotification.mock.calls[0] as [unknown, string])[1],
    );
    expect(payload).toEqual({
      title: 'سفارش',
      body: 'ارسال شد',
      url: `/user/orders/${orderId}`,
    });
  });

  it('forgets devices the push service reports as gone (410) but keeps others', async () => {
    sendNotification
      .mockRejectedValueOnce({ statusCode: 410 })
      .mockRejectedValueOnce({ statusCode: 500 })
      .mockResolvedValueOnce({});
    const { channel, subModel } = build(true, [sub(1), sub(2), sub(3)]);
    await channel.send({
      userId: new Types.ObjectId().toString(),
      title: 't',
      body: 'b',
    });
    expect(subModel.deleteMany).toHaveBeenCalledWith({
      endpoint: { $in: ['https://fcm.googleapis.com/fcm/send/1'] },
    });
  });

  it('links to the notifications page unless the data names a valid order', () => {
    expect(WebPushChannel.targetUrl()).toBe('/user/notifications');
    expect(WebPushChannel.targetUrl({ orderId: '../x' })).toBe(
      '/user/notifications',
    );
  });

  it('upserts a subscription by endpoint and removes only the owner’s', async () => {
    const { channel, subModel } = build();
    const uid = new Types.ObjectId().toString();
    await channel.subscribe(
      uid,
      {
        endpoint: 'https://fcm.googleapis.com/e',
        keys: { p256dh: 'p', auth: 'a' },
      },
      'UA',
    );
    expect(subModel.updateOne).toHaveBeenCalledWith(
      { endpoint: 'https://fcm.googleapis.com/e' },
      expect.anything(),
      { upsert: true },
    );
    await channel.unsubscribe(uid, 'https://fcm.googleapis.com/e');
    expect(subModel.deleteOne).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: 'https://fcm.googleapis.com/e' }),
    );
  });

  it('refuses to register an endpoint that is not a push service', async () => {
    const { channel, subModel } = build();
    await expect(
      channel.subscribe(
        new Types.ObjectId().toString(),
        {
          endpoint: 'https://169.254.169.254/latest',
          keys: { p256dh: 'p', auth: 'a' },
        },
        'UA',
      ),
    ).rejects.toThrow('Invalid push endpoint');
    expect(subModel.updateOne).not.toHaveBeenCalled();
  });

  it('never calls a stored endpoint that is not a push service, and forgets it', async () => {
    sendNotification.mockResolvedValue({});
    const bad = {
      endpoint: 'https://internal.local/hook',
      p256dh: 'p',
      auth: 'a',
    };
    const { channel, subModel } = build(true, [bad, sub(1)]);
    await channel.send({
      userId: new Types.ObjectId().toString(),
      title: 't',
      body: 'b',
    });
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(subModel.deleteMany).toHaveBeenCalledWith({
      endpoint: { $in: ['https://internal.local/hook'] },
    });
  });
});
