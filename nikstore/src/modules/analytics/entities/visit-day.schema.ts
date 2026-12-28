import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type VisitDayDocument = VisitDay & Document;

/** One counter document per calendar day (Asia/Tehran, "YYYY-MM-DD"). */
@Schema({ timestamps: false })
export class VisitDay {
  @Prop({ required: true, unique: true })
  day: string;

  /** Page views — every page a visitor opens counts. */
  @Prop({ default: 0 })
  views: number;

  /** Unique visitors that day. */
  @Prop({ default: 0 })
  visitors: number;
}

export const VisitDaySchema = SchemaFactory.createForClass(VisitDay);
