import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { NotificationService } from './notification.service';
import { WebPushChannel } from './channels/web-push.channel';
import { PushSubscribeDto, PushUnsubscribeDto } from './dto/push-subscribe.dto';
import { AdminBroadcastDto } from './dto/admin-broadcast.dto';
import { AdminSmsDto } from './dto/admin-sms.dto';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserDocument } from '../user/entities/user.schema';

const uid = (u: UserDocument) => u._id.toString();

@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly notifService: NotificationService,
    private readonly webPush: WebPushChannel,
  ) {}

  // ── Phone / desktop push ─────────────────────────────────────
  // Public key the browser needs to subscribe; null = push not configured on the server.
  @Get('push/public-key')
  getPushKey() {
    return { publicKey: this.webPush.publicKey() };
  }

  @Post('push/subscribe')
  async pushSubscribe(
    @CurrentUser() user: UserDocument,
    @Body() dto: PushSubscribeDto,
    @Req() req: Request,
  ) {
    await this.webPush.subscribe(
      uid(user),
      dto,
      String(req.headers['user-agent'] ?? ''),
    );
    return { subscribed: true };
  }

  @Post('push/unsubscribe')
  async pushUnsubscribe(
    @CurrentUser() user: UserDocument,
    @Body() dto: PushUnsubscribeDto,
  ) {
    await this.webPush.unsubscribe(uid(user), dto.endpoint);
    return { subscribed: false };
  }

  // ── User ──────────────────────────────────────────────────────
  @Get()
  getMyNotifications(
    @CurrentUser() user: UserDocument,
    @Query() query: NotificationQueryDto,
  ) {
    return this.notifService.getUserNotifications(uid(user), query);
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: UserDocument) {
    return this.notifService.getUnreadCount(uid(user));
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.notifService.markRead(uid(user), id);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: UserDocument) {
    return this.notifService.markAllRead(uid(user));
  }

  // ── Admin ─────────────────────────────────────────────────────
  @UseGuards(AdminGuard)
  @Post('admin/broadcast')
  broadcast(@Body() dto: AdminBroadcastDto) {
    return this.notifService.adminBroadcast(dto);
  }

  @UseGuards(AdminGuard)
  @Post('admin/sms')
  sendSms(@Body() dto: AdminSmsDto) {
    return this.notifService.adminSendSms(dto);
  }

  @UseGuards(AdminGuard)
  @Get('admin/broadcast-logs')
  getBroadcastLogs(@Query() query: NotificationQueryDto) {
    return this.notifService.adminListBroadcastLogs(query);
  }

  @UseGuards(AdminGuard)
  @Get('admin/sms-logs')
  getSmsLogs(@Query() query: NotificationQueryDto) {
    return this.notifService.adminListSmsLogs(query);
  }

  @UseGuards(AdminGuard)
  @Delete('admin/broadcast-log/:id')
  deleteBroadcastLog(@Param('id') id: string) {
    return this.notifService.adminDeleteBroadcastLog(id);
  }

  @UseGuards(AdminGuard)
  @Delete('admin/:id')
  remove(@Param('id') id: string) {
    return this.notifService.adminDelete(id);
  }
}
