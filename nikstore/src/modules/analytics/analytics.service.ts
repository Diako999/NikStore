import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { VisitDay, VisitDayDocument } from './entities/visit-day.schema';
import { Visitor, VisitorDocument } from './entities/visitor.schema';
import {
  DailyVisitor,
  DailyVisitorDocument,
} from './entities/daily-visitor.schema';

const DUPLICATE_KEY = 11000;
export const MAX_DAYS = 90;

/** Search-engine crawlers, link previews, uptime monitors and scripts — not customers. */
const BOT_UA =
  /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch/i;

/** Calendar day in Iran ("YYYY-MM-DD"), so "today" rolls over at Tehran midnight, not UTC. */
export function tehranDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** The `count` days ending at `lastDay` (inclusive), oldest first. Pure calendar maths, no timezone. */
export function lastDays(lastDay: string, count: number): string[] {
  const [y, m, d] = lastDay.split('-').map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    out.push(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10));
  }
  return out;
}

export interface VisitPoint {
  day: string;
  visitors: number;
  views: number;
}

export interface VisitSummary {
  today: VisitPoint;
  yesterday: VisitPoint;
  total: { visitors: number; views: number };
  daily: VisitPoint[];
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectModel(VisitDay.name) private dayModel: Model<VisitDayDocument>,
    @InjectModel(Visitor.name) private visitorModel: Model<VisitorDocument>,
    @InjectModel(DailyVisitor.name)
    private dailyModel: Model<DailyVisitorDocument>,
  ) {}

  /** Records one page view. Never throws — a broken counter must not affect shoppers. */
  async track(vid: string, userAgent?: string): Promise<{ counted: boolean }> {
    if (!vid || (userAgent && BOT_UA.test(userAgent))) {
      return { counted: false };
    }
    const day = tehranDay();
    try {
      let firstToday = false;
      try {
        await this.dailyModel.create({ day, vid });
        firstToday = true;
      } catch (err) {
        if ((err as { code?: number }).code !== DUPLICATE_KEY) throw err;
      }

      if (firstToday) {
        // upsert so the same id seen on many days is still one all-time visitor
        await this.visitorModel.updateOne(
          { vid },
          { $setOnInsert: { vid, firstDay: day } },
          { upsert: true },
        );
      }

      await this.dayModel.updateOne(
        { day },
        { $inc: { views: 1, visitors: firstToday ? 1 : 0 } },
        { upsert: true },
      );
      return { counted: true };
    } catch (err) {
      this.logger.warn(`visit not recorded: ${String(err)}`);
      return { counted: false };
    }
  }

  async getSummary(days = 30): Promise<VisitSummary> {
    const span = Math.min(Math.max(Math.trunc(days) || 30, 2), MAX_DAYS);
    const today = tehranDay();
    const list = lastDays(today, span);

    const [rows, totals, totalVisitors] = await Promise.all([
      this.dayModel
        .find({ day: { $gte: list[0], $lte: today } })
        .select('day visitors views')
        .lean<VisitPoint[]>(),
      this.dayModel.aggregate<{ _id: null; views: number }>([
        { $group: { _id: null, views: { $sum: '$views' } } },
      ]),
      this.visitorModel.estimatedDocumentCount(),
    ]);

    const byDay = new Map(rows.map((r) => [r.day, r]));
    const daily: VisitPoint[] = list.map((day) => ({
      day,
      visitors: byDay.get(day)?.visitors ?? 0,
      views: byDay.get(day)?.views ?? 0,
    }));

    return {
      today: daily[daily.length - 1],
      yesterday: daily[daily.length - 2],
      total: { visitors: totalVisitors, views: totals[0]?.views ?? 0 },
      daily,
    };
  }
}
