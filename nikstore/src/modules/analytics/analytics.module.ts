import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { VisitDay, VisitDaySchema } from './entities/visit-day.schema';
import { Visitor, VisitorSchema } from './entities/visitor.schema';
import {
  DailyVisitor,
  DailyVisitorSchema,
} from './entities/daily-visitor.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: VisitDay.name, schema: VisitDaySchema },
      { name: Visitor.name, schema: VisitorSchema },
      { name: DailyVisitor.name, schema: DailyVisitorSchema },
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
