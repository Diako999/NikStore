import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Types } from 'mongoose';
import { DiscountsService } from './discounts.service';
import { Discount } from './schemas/discount.schema';
import { DiscountUsage } from './schemas/discount-usage.schema';
import { AppLoggerService } from '../common/logger/app-logger.service';
import { REDIS_CLIENT } from '../redis/redis.module';

const chain = (v: unknown) => ({
  select: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(v),
});

describe('DiscountsService — special offer', () => {
  const pid = new Types.ObjectId().toString();
  const model = {
    findOne: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    updateOne: jest.fn(),
  };
  const redis = { get: jest.fn(), set: jest.fn(), del: jest.fn() };
  let service: DiscountsService;

  const dto = (over: Record<string, unknown> = {}) =>
    ({
      isVisible: true,
      title: 'فروش ویژه',
      discountType: 'percentage',
      value: 30,
      productIds: [pid],
      categoryIds: [],
      ...over,
    }) as never;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        DiscountsService,
        { provide: getModelToken(Discount.name), useValue: model },
        { provide: getModelToken(DiscountUsage.name), useValue: {} },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
          },
        },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        { provide: REDIS_CLIENT, useValue: redis },
      ],
    }).compile();
    service = moduleRef.get(DiscountsService);
  });

  it('creates the offer as a flagged discount on the picked products', async () => {
    model.findOne.mockReturnValue(chain(null));
    model.create.mockResolvedValue({ toObject: () => ({}) });
    await service.saveFlashSale(dto());
    const [saved] = model.create.mock.calls[0] as [
      Record<string, unknown> & { productIds: unknown[] },
    ];
    expect(saved).toMatchObject({
      isFlashSale: true,
      isActive: true,
      targetType: 'selection',
      code: null,
    });
    expect(saved.productIds.map(String)).toEqual([pid]);
  });

  it('updates the existing offer instead of making a second one', async () => {
    model.findOne.mockReturnValue(chain({ _id: 'offer' }));
    model.findByIdAndUpdate.mockReturnValue(chain({ _id: 'offer' }));
    await service.saveFlashSale(dto({ isVisible: false }));
    expect(model.create).not.toHaveBeenCalled();
    expect(model.findByIdAndUpdate).toHaveBeenCalled();
  });

  it('refuses to show an offer with nothing in it or one that already ended', async () => {
    await expect(
      service.saveFlashSale(dto({ productIds: [] })),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.saveFlashSale(dto({ endDate: '2020-01-01T00:00:00.000Z' })),
    ).rejects.toThrow(BadRequestException);
    await expect(service.saveFlashSale(dto({ value: 120 }))).rejects.toThrow(
      BadRequestException,
    );
    expect(model.create).not.toHaveBeenCalled();
  });

  it('adds and removes one product, and needs the offer to exist first', async () => {
    model.findOne.mockReturnValue(chain({ _id: 'offer' }));
    await service.setFlashSaleProduct(pid, true);
    await service.setFlashSaleProduct(pid, false);
    const ops = model.updateOne.mock.calls.map((c: unknown[]) =>
      Object.keys(c[1] as object),
    );
    expect(ops).toEqual([['$addToSet'], ['$pull']]);

    model.findOne.mockReturnValue(chain(null));
    await expect(service.setFlashSaleProduct(pid, true)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('is live only while visible and before its end', async () => {
    const offer = (over: Record<string, unknown>) =>
      JSON.stringify([{ isFlashSale: true, ...over }]);
    redis.get.mockResolvedValueOnce(offer({ endDate: '2999-01-01' }));
    expect(await service.getLiveFlashSale()).not.toBeNull();
    redis.get.mockResolvedValueOnce(offer({ endDate: '2020-01-01' }));
    expect(await service.getLiveFlashSale()).toBeNull();
    redis.get.mockResolvedValueOnce('[{"isFlashSale":false}]');
    expect(await service.getLiveFlashSale()).toBeNull();
  });
});
