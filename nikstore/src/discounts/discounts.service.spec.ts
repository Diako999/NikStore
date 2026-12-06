import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Types } from 'mongoose';
import { DiscountsService, isWithinDiscountWindow } from './discounts.service';
import { Discount } from './schemas/discount.schema';
import { DiscountUsage } from './schemas/discount-usage.schema';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import { EVENTS } from '../modules/notification/notification.listener';

interface MockDiscountModel {
  create: jest.Mock;
  findOne: jest.Mock;
  findById: jest.Mock;
  findByIdAndUpdate: jest.Mock;
  find: jest.Mock;
  countDocuments: jest.Mock;
  updateOne: jest.Mock;
}

interface MockUsageModel {
  create: jest.Mock;
  countDocuments: jest.Mock;
}

interface MockRedis {
  get: jest.Mock;
  set: jest.Mock;
  del: jest.Mock;
}

interface MockLogger {
  setContext: jest.Mock;
  log: jest.Mock;
  warn: jest.Mock;
  error: jest.Mock;
  debug: jest.Mock;
}

interface MockEventEmitter {
  emit: jest.Mock;
}

interface MockDiscountDoc {
  _id: Types.ObjectId;
  title: string;
  discountType: 'percentage' | 'fixed';
  value: number;
  code: string | null;
  endDate: Date | null;
  targetType: string;
  targetIds: Types.ObjectId[];
  isActive: boolean;
  usageCount: number;
  toObject: () => Record<string, unknown>;
}

const MOCK_REDIS: MockRedis = {
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
};

const MOCK_LOGGER: MockLogger = {
  setContext: jest.fn(),
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};

function makeDiscount(
  overrides: Partial<Omit<MockDiscountDoc, 'toObject'>> = {},
): MockDiscountDoc {
  const id = new Types.ObjectId();
  const base: Omit<MockDiscountDoc, 'toObject'> = {
    _id: id,
    title: 'تخفیف ویژه',
    discountType: 'percentage',
    value: 20,
    code: null,
    endDate: null,
    targetType: 'all',
    targetIds: [],
    isActive: true,
    usageCount: 0,
    ...overrides,
  };
  return {
    ...base,
    toObject: () => ({ ...base }),
  };
}

describe('DiscountsService — discount created notification', () => {
  let service: DiscountsService;
  let discountModel: MockDiscountModel;
  let eventEmitter: MockEventEmitter;

  beforeEach(async () => {
    discountModel = {
      create: jest.fn(),
      findOne: jest
        .fn()
        .mockReturnValue({ lean: jest.fn().mockResolvedValue(null) }),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      find: jest.fn(),
      countDocuments: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({}),
    };

    const usageModel: MockUsageModel = {
      create: jest.fn(),
      countDocuments: jest.fn().mockResolvedValue(0),
    };

    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountsService,
        { provide: getModelToken(Discount.name), useValue: discountModel },
        { provide: getModelToken(DiscountUsage.name), useValue: usageModel },
        { provide: REDIS_CLIENT, useValue: MOCK_REDIS },
        { provide: AppLoggerService, useValue: MOCK_LOGGER },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();

    service = module.get(DiscountsService);
    jest.clearAllMocks();
  });

  // ── create — notification event ───────────────────────────────

  it('emits DISCOUNT_CREATED after creating an auto-apply discount', async () => {
    const doc = makeDiscount({ code: null });
    discountModel.create.mockResolvedValue(doc);

    await service.create({
      title: 'تخفیف ویژه',
      discountType: 'percentage',
      value: 20,
      targetType: 'all',
      targetIds: [],
    });

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EVENTS.DISCOUNT_CREATED,
      expect.objectContaining({
        isCoupon: false,
        code: null,
      }),
    );
  });

  it('emits DISCOUNT_CREATED with isCoupon=true when code is set', async () => {
    const doc = makeDiscount({ code: 'SAVE20' });
    discountModel.create.mockResolvedValue(doc);

    await service.create({
      title: 'کد تخفیف',
      code: 'SAVE20',
      discountType: 'percentage',
      value: 20,
      targetType: 'all',
      targetIds: [],
    });

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EVENTS.DISCOUNT_CREATED,
      expect.objectContaining({ isCoupon: true, code: 'SAVE20' }),
    );
  });

  it('emits DISCOUNT_CREATED with endDate when discount is time-limited', async () => {
    const endDate = new Date('2026-08-01');
    const doc = makeDiscount({ code: null, endDate });
    discountModel.create.mockResolvedValue(doc);

    await service.create({
      title: 'تخفیف موقت',
      discountType: 'percentage',
      value: 15,
      targetType: 'all',
      targetIds: [],
      startDate: '2026-07-01',
      endDate: '2026-08-01',
    });

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EVENTS.DISCOUNT_CREATED,
      expect.objectContaining({ endDate }),
    );
  });

  it('includes correct discountId in emitted event', async () => {
    const id = new Types.ObjectId();
    const doc = makeDiscount({ _id: id });
    discountModel.create.mockResolvedValue(doc);

    await service.create({
      title: 'تخفیف',
      discountType: 'percentage',
      value: 10,
      targetType: 'all',
      targetIds: [],
    });

    expect(eventEmitter.emit).toHaveBeenCalledWith(
      EVENTS.DISCOUNT_CREATED,
      expect.objectContaining({ discountId: id.toString() }),
    );
  });

  // ── create — guard checks ──────────────────────────────────────

  it('throws BadRequestException when endDate is before startDate', async () => {
    await expect(
      service.create({
        title: 'تخفیف',
        discountType: 'percentage',
        value: 10,
        targetType: 'all',
        targetIds: [],
        startDate: '2026-08-01',
        endDate: '2026-07-01',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('throws ConflictException when code already exists', async () => {
    discountModel.findOne.mockReturnValue({
      lean: jest
        .fn()
        .mockResolvedValue({ _id: new Types.ObjectId(), code: 'DUP' }),
    });

    await expect(
      service.create({
        title: 'تخفیف',
        code: 'DUP',
        discountType: 'percentage',
        value: 10,
        targetType: 'all',
        targetIds: [],
      }),
    ).rejects.toThrow(ConflictException);

    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('does NOT emit event when creation throws', async () => {
    discountModel.create.mockRejectedValue(new Error('db error'));

    await expect(
      service.create({
        title: 'تخفیف',
        discountType: 'percentage',
        value: 10,
        targetType: 'all',
        targetIds: [],
      }),
    ).rejects.toThrow('db error');

    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });
});

describe('DiscountsService — coupon claim / release', () => {
  let service: DiscountsService;
  const did = new Types.ObjectId();
  const uid = new Types.ObjectId().toString();

  const discountModel = {
    findById: jest.fn(),
    updateOne: jest.fn(),
  };
  const usageModel = {
    countDocuments: jest.fn(),
    create: jest.fn(),
    deleteOne: jest.fn(),
    findOneAndDelete: jest.fn(),
    updateOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    discountModel.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ perUserLimit: 1 }),
      }),
    });
    usageModel.countDocuments.mockResolvedValue(0);
    usageModel.create.mockResolvedValue({ _id: new Types.ObjectId() });
    discountModel.updateOne.mockResolvedValue({ modifiedCount: 1 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountsService,
        { provide: getModelToken(Discount.name), useValue: discountModel },
        { provide: getModelToken(DiscountUsage.name), useValue: usageModel },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
          },
        },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        {
          provide: REDIS_CLIENT,
          useValue: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
        },
      ],
    }).compile();
    service = module.get(DiscountsService);
  });

  it('claims a use: inserts a numbered usage then bumps the counter', async () => {
    const id = await service.claimCoupon(did.toString(), uid, 5000);
    expect(typeof id).toBe('string');
    expect(usageModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ seq: 1, orderId: null }),
    );
    expect(discountModel.updateOne).toHaveBeenCalled();
  });

  it('rejects when the per-user limit is already reached', async () => {
    usageModel.countDocuments.mockResolvedValue(1);
    await expect(
      service.claimCoupon(did.toString(), uid, 5000),
    ).rejects.toThrow(BadRequestException);
    expect(usageModel.create).not.toHaveBeenCalled();
  });

  it('turns a duplicate-key collision (parallel redemption) into a 400', async () => {
    usageModel.create.mockRejectedValue({ code: 11000 });
    await expect(
      service.claimCoupon(did.toString(), uid, 5000),
    ).rejects.toThrow(BadRequestException);
    expect(discountModel.updateOne).not.toHaveBeenCalled();
  });

  it('rolls the usage row back when the global cap is full', async () => {
    discountModel.updateOne.mockResolvedValue({ modifiedCount: 0 });
    await expect(
      service.claimCoupon(did.toString(), uid, 5000),
    ).rejects.toThrow(/ظرفیت/);
    expect(usageModel.deleteOne).toHaveBeenCalled();
  });

  it('releaseCouponByOrder deletes the usage and decrements the counter', async () => {
    usageModel.findOneAndDelete.mockResolvedValue({ discountId: did });
    await service.releaseCouponByOrder(new Types.ObjectId().toString());
    expect(discountModel.updateOne).toHaveBeenCalledWith(
      { _id: did, usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
    );
  });
});

describe('isWithinDiscountWindow', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const day = (n: number) => new Date(now.getTime() + n * 86_400_000);

  it('is live when no dates are set', () => {
    expect(isWithinDiscountWindow({}, now)).toBe(true);
    expect(
      isWithinDiscountWindow({ startDate: null, endDate: null }, now),
    ).toBe(true);
  });

  it('start date only: live once it has started, no end', () => {
    expect(isWithinDiscountWindow({ startDate: day(-1) }, now)).toBe(true);
    expect(isWithinDiscountWindow({ startDate: day(1) }, now)).toBe(false);
  });

  it('end date only: live until it ends', () => {
    expect(isWithinDiscountWindow({ endDate: day(1) }, now)).toBe(true);
    expect(isWithinDiscountWindow({ endDate: day(-1) }, now)).toBe(false);
  });

  it('both dates: live only between them', () => {
    expect(
      isWithinDiscountWindow({ startDate: day(-1), endDate: day(1) }, now),
    ).toBe(true);
    expect(
      isWithinDiscountWindow({ startDate: day(1), endDate: day(2) }, now),
    ).toBe(false);
    expect(
      isWithinDiscountWindow({ startDate: day(-2), endDate: day(-1) }, now),
    ).toBe(false);
  });

  it('accepts ISO strings (dates come back from Redis as strings)', () => {
    expect(
      isWithinDiscountWindow(
        { startDate: day(-1).toISOString(), endDate: day(1).toISOString() },
        now,
      ),
    ).toBe(true);
  });
});

describe('DiscountsService — validation, delete and the active-discount query', () => {
  let service: DiscountsService;
  const discountModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    findByIdAndDelete: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    deleteMany: jest.fn(),
    find: jest.fn(),
  };
  const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DiscountsService,
        { provide: getModelToken(Discount.name), useValue: discountModel },
        { provide: getModelToken(DiscountUsage.name), useValue: {} },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
          },
        },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        { provide: REDIS_CLIENT, useValue: redis },
      ],
    }).compile();
    service = module.get(DiscountsService);
  });

  const dto = (over: Record<string, unknown> = {}) =>
    ({
      title: 'x',
      discountType: 'percentage',
      value: 10,
      targetType: 'all',
      ...over,
    }) as never;

  it('rejects a 0 value (the admin form defaults to 0, so a forgotten field used to save a useless discount)', async () => {
    await expect(service.create(dto({ value: 0 }))).rejects.toThrow(
      BadRequestException,
    );
    expect(discountModel.create).not.toHaveBeenCalled();
  });

  it('rejects a percentage above 100', async () => {
    await expect(service.create(dto({ value: 150 }))).rejects.toThrow(/۱۰۰/);
  });

  it('allows a fixed amount above 100 (it is toman, not a percentage)', async () => {
    discountModel.create.mockResolvedValue({
      _id: new Types.ObjectId(),
      title: 'x',
      discountType: 'fixed',
      value: 50000,
      toObject: () => ({}),
    });
    await expect(
      service.create(dto({ discountType: 'fixed', value: 50000 })),
    ).resolves.toBeDefined();
  });

  it('rejects a targeted discount that names nothing to apply to', async () => {
    for (const targetType of ['products', 'categories', 'brands', 'selection'])
      await expect(service.create(dto({ targetType }))).rejects.toThrow(
        BadRequestException,
      );
    expect(discountModel.create).not.toHaveBeenCalled();
  });

  it('stores products and categories together for a "selection" discount', async () => {
    const pid = new Types.ObjectId().toString();
    const cid = new Types.ObjectId().toString();
    discountModel.create.mockResolvedValue({
      _id: new Types.ObjectId(),
      title: 'x',
      discountType: 'percentage',
      value: 10,
      toObject: () => ({}),
    });
    await service.create(
      dto({ targetType: 'selection', productIds: [pid], targetIds: [cid] }),
    );
    const saved = (
      discountModel.create.mock.calls as [
        { productIds: unknown[]; targetIds: unknown[] },
      ][]
    )[0][0];
    expect(saved.productIds.map(String)).toEqual([pid]);
    expect(saved.targetIds.map(String)).toEqual([cid]);
  });

  describe("a product's own discount", () => {
    const pid = new Types.ObjectId().toString();
    const chain = (v: unknown) => ({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(v),
    });

    it('creates one targeted at exactly that product, without any notification event', async () => {
      discountModel.findOne.mockReturnValue(chain(null));
      discountModel.create.mockResolvedValue({
        toObject: () => ({ _id: 'd1' }),
      });
      await service.upsertOwnedByProduct(pid, 'کت', {
        discountType: 'percentage',
        value: 20,
        endDate: '2026-12-31T00:00:00.000Z',
      });
      const saved = (
        discountModel.create.mock.calls as [Record<string, any>][]
      )[0][0];
      expect(saved).toMatchObject({
        title: 'تخفیف کت',
        targetType: 'products',
        isActive: true,
        code: null,
      });
      expect((saved.targetIds as unknown[]).map(String)).toEqual([pid]);
      expect(String(saved.ownerProductId)).toBe(pid);
    });

    it('updates the existing one instead of making a second', async () => {
      discountModel.findOne.mockReturnValue(chain({ _id: 'existing' }));
      discountModel.findByIdAndUpdate.mockReturnValue(
        chain({ _id: 'existing' }),
      );
      await service.upsertOwnedByProduct(pid, 'کت', {
        discountType: 'fixed',
        value: 50000,
      });
      expect(discountModel.create).not.toHaveBeenCalled();
      expect(discountModel.findByIdAndUpdate).toHaveBeenCalled();
    });

    it('refuses a 0 value, a percentage above 100 and an end before the start', async () => {
      await expect(
        service.upsertOwnedByProduct(pid, 'x', {
          discountType: 'percentage',
          value: 0,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.upsertOwnedByProduct(pid, 'x', {
          discountType: 'percentage',
          value: 120,
        }),
      ).rejects.toThrow(/۱۰۰/);
      await expect(
        service.upsertOwnedByProduct(pid, 'x', {
          discountType: 'fixed',
          value: 10,
          startDate: '2026-12-10T00:00:00.000Z',
          endDate: '2026-12-01T00:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(discountModel.create).not.toHaveBeenCalled();
    });

    it('removeOwnedByProduct deletes it and clears the cache only when something was deleted', async () => {
      discountModel.deleteMany
        .mockResolvedValueOnce({ deletedCount: 1 })
        .mockResolvedValueOnce({ deletedCount: 0 });
      redis.del.mockClear();
      await service.removeOwnedByProduct(pid);
      expect(redis.del).toHaveBeenCalledTimes(1);
      await service.removeOwnedByProduct(pid);
      expect(redis.del).toHaveBeenCalledTimes(1);
    });
  });

  it('remove() really deletes the record and clears the active-discount cache', async () => {
    discountModel.findByIdAndDelete.mockResolvedValue({ _id: 'x' });
    await service.remove(new Types.ObjectId().toString());
    expect(discountModel.findByIdAndDelete).toHaveBeenCalled();
    expect(redis.del).toHaveBeenCalledWith('active_discounts');
  });

  it('remove() of an unknown id is a 404', async () => {
    discountModel.findByIdAndDelete.mockResolvedValue(null);
    await expect(
      service.remove(new Types.ObjectId().toString()),
    ).rejects.toThrow(NotFoundException);
  });

  it('the active-discount query includes open-ended date windows (start only / end only)', async () => {
    discountModel.find.mockReturnValue({
      select: () => ({ lean: () => Promise.resolve([]) }),
    });
    await service.refreshCache();
    const [query] = discountModel.find.mock.calls[0] as [
      { $and: { $or: Record<string, unknown>[] }[] },
    ];
    const windows = query.$and[0].$or;
    expect(windows).toHaveLength(4);
    expect(windows).toEqual(
      expect.arrayContaining([
        { startDate: null, endDate: null },
        { startDate: { $lte: expect.any(Date) as Date }, endDate: null },
        { startDate: null, endDate: { $gte: expect.any(Date) as Date } },
      ]),
    );
  });
});
