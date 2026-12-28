import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type VisitorDocument = Visitor & Document;

/** Every anonymous visitor id ever seen — its count is the all-time unique visitors. */
@Schema({ timestamps: false })
export class Visitor {
  @Prop({ required: true, unique: true })
  vid: string;

  @Prop({ required: true })
  firstDay: string;
}

export const VisitorSchema = SchemaFactory.createForClass(Visitor);
