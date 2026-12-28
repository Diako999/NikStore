import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DailyVisitorDocument = DailyVisitor & Document;

/**
 * "This visitor was already counted today" marker. Only needed for the rest of the day, so
 * Mongo deletes it after 3 days — the numbers live on in VisitDay.
 */
@Schema({ timestamps: false })
export class DailyVisitor {
  @Prop({ required: true })
  day: string;

  @Prop({ required: true })
  vid: string;

  @Prop({ type: Date, default: Date.now, expires: 60 * 60 * 24 * 3 })
  createdAt: Date;
}

export const DailyVisitorSchema = SchemaFactory.createForClass(DailyVisitor);
DailyVisitorSchema.index({ day: 1, vid: 1 }, { unique: true });
