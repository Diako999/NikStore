import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Headers,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AnalyticsService } from './analytics.service';
import { TrackVisitDto } from './dto/track-visit.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Called by the storefront on every page view. Public; counts nothing personal. */
  @Post('hit')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async hit(
    @Body() dto: TrackVisitDto,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.analytics.track(dto.vid, userAgent);
  }

  /** Dashboard numbers: today / yesterday / all time, plus a per-day series. */
  @Get('admin/visits')
  @UseGuards(JwtAuthGuard, AdminGuard)
  summary(@Query('days', new DefaultValuePipe(30), ParseIntPipe) days: number) {
    return this.analytics.getSummary(days);
  }
}
