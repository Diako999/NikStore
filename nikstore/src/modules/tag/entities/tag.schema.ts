import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TagDocument = Tag & Document;

/** A saved ("pre-built") tag the admin can pick for products and blog posts. */
@Schema({ timestamps: true })
export class Tag {
  @Prop({ required: true, unique: true, trim: true, maxlength: 40 })
  name: string;
}

export const TagSchema = SchemaFactory.createForClass(Tag);
