import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PushSubscriptionDocument = PushSubscriptionRecord & Document;

// One browser/phone a customer allowed notifications on. A person can have several
// (phone + laptop); the browser's push `endpoint` is unique per device.
@Schema({ timestamps: true, collection: 'push_subscriptions' })
export class PushSubscriptionRecord {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true })
  endpoint: string;

  @Prop({ type: String, required: true })
  p256dh: string;

  @Prop({ type: String, required: true })
  auth: string;

  @Prop({ type: String, default: '' })
  userAgent: string;
}

export const PushSubscriptionSchema = SchemaFactory.createForClass(
  PushSubscriptionRecord,
);
