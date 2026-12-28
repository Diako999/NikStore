/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { AnalyticsService, lastDays, tehranDay } from './analytics.service';
import { VisitDay } from './entities/visit-day.schema';
import { Visitor } from './entities/visitor.schema';
import { DailyVisitor } from './entities/daily-visitor.schema';

describe('tehranDay', () => {
  it('rolls over at Tehran midnight (UTC+3:30), not UTC midnight', () => {
    expect(tehranDay(new Date('2026-12-28T20:00:00Z'))).toBe('2026-12-28'); // 23:30 in Tehran
    expect(tehranDay(new Date('2026-12-28T20:30:00Z'))).toBe('2026-12-29'); // 00:00 in Tehran
  });
});

describe('lastDays', () => {
  it('lists consecutive days ending at the given day, across month and year ends', () => {
    expect(lastDays('2027-01-02', 4)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });
});

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let dayModel: any;
  let visitorModel: any;
  let dailyModel: any;
  const VID = 'a1b2c3d4-e5f6-4789-a1b2-c3d4e5f6a7b8';

  beforeEach(async () => {
    dayModel = {
      updateOne: jest.fn().mockResolvedValue({}),
      find: jest.fn(),
      aggregate: jest.fn(),
    };
    visitorModel = {
      updateOne: jest.fn().mockResolvedValue({}),
      estimatedDocumentCount: jest.fn().mockResolvedValue(0),
    };
    dailyModel = { create: jest.fn().mockResolvedValue({}) };
    const ref = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: getModelToken(VisitDay.name), useValue: dayModel },
        { provide: getModelToken(Visitor.name), useValue: visitorModel },
        { provide: getModelToken(DailyVisitor.name), useValue: dailyModel },
      ],
    }).compile();
    service = ref.get(AnalyticsService);
  });

  describe('track', () => {
    it("counts a visitor's first page today as a view and a unique visitor", async () => {
      await expect(service.track(VID, 'Mozilla/5.0 iPhone')).resolves.toEqual({
        counted: true,
      });
      expect(visitorModel.updateOne).toHaveBeenCalledWith(
        { vid: VID },
        { $setOnInsert: { vid: VID, firstDay: expect.any(String) } },
        { upsert: true },
      );
      expect(dayModel.updateOne.mock.calls[0][1]).toEqual({
        $inc: { views: 1, visitors: 1 },
      });
    });

    it('counts a repeat page the same day as a view only', async () => {
      dailyModel.create.mockRejectedValue({ code: 11000 });
      await service.track(VID);
      expect(visitorModel.updateOne).not.toHaveBeenCalled();
      expect(dayModel.updateOne.mock.calls[0][1]).toEqual({
        $inc: { views: 1, visitors: 0 },
      });
    });

    it('ignores bots and empty ids', async () => {
      await expect(service.track(VID, 'Googlebot/2.1')).resolves.toEqual({
        counted: false,
      });
      await expect(service.track('', 'Mozilla/5.0')).resolves.toEqual({
        counted: false,
      });
      expect(dailyModel.create).not.toHaveBeenCalled();
    });

    it('never throws when the database fails', async () => {
      dailyModel.create.mockRejectedValue(new Error('db down'));
      await expect(service.track(VID, 'Mozilla/5.0')).resolves.toEqual({
        counted: false,
      });
    });
  });

  describe('getSummary', () => {
    it('fills days without visits with zeros and returns today, yesterday and totals', async () => {
      const today = tehranDay();
      const [, yesterday] = lastDays(today, 2).reverse();
      dayModel.find.mockReturnValue({
        select: () => ({
          lean: () =>
            Promise.resolve([
              { day: today, visitors: 3, views: 9 },
              { day: yesterday, visitors: 2, views: 4 },
            ]),
        }),
      });
      dayModel.aggregate.mockResolvedValue([{ _id: null, views: 120 }]);
      visitorModel.estimatedDocumentCount.mockResolvedValue(57);

      const res = await service.getSummary(7);

      expect(res.daily).toHaveLength(7);
      expect(res.daily[0].visitors).toBe(0);
      expect(res.today).toEqual({ day: today, visitors: 3, views: 9 });
      expect(res.yesterday).toEqual({ day: yesterday, visitors: 2, views: 4 });
      expect(res.total).toEqual({ visitors: 57, views: 120 });
    });

    it('works on an empty database and clamps the range', async () => {
      dayModel.find.mockReturnValue({
        select: () => ({ lean: () => Promise.resolve([]) }),
      });
      dayModel.aggregate.mockResolvedValue([]);
      const res = await service.getSummary(100000);
      expect(res.daily).toHaveLength(90);
      expect(res.total).toEqual({ visitors: 0, views: 0 });
      expect(res.today.views).toBe(0);
    });
  });
});
