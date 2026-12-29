import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type HomeSectionDocument = HomeSection & Document;

/**
 * Every block of the landing page. `products` can be added many times; each of the others
 * (they pull their content from the admin screens that already manage it) at most once.
 */
export const HOME_BLOCK_TYPES = [
  'search',
  'categories',
  'offer',
  'products',
  'banners',
  'brands',
  'blog',
  'trust',
] as const;
export type HomeBlockType = (typeof HOME_BLOCK_TYPES)[number];

/** Where a landing-page product section takes its products from. */
export const HOME_SECTION_SOURCES = [
  'newest',
  'bestseller',
  'category',
  'brand',
] as const;
export type HomeSectionSource = (typeof HOME_SECTION_SOURCES)[number];

export const HOME_SECTION_LAYOUTS = ['row', 'grid'] as const;
export type HomeSectionLayout = (typeof HOME_SECTION_LAYOUTS)[number];

/**
 * One product section of the storefront landing page («جدیدترین محصولات», a category's
 * products, …). Admins add, reorder, hide and delete these.
 */
@Schema({ timestamps: true })
export class HomeSection {
  _id: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: HOME_BLOCK_TYPES,
    default: 'products',
  })
  type: HomeBlockType;

  /** Heading shown above the block (required for product sections, optional otherwise). */
  @Prop({ default: '', trim: true, maxlength: 60 }) title: string;

  /** Only for type = 'products' */
  @Prop({ type: String, enum: HOME_SECTION_SOURCES, default: 'newest' })
  source: HomeSectionSource;

  /** Used when source = 'category' */
  @Prop({ type: Types.ObjectId, ref: 'Category', default: null })
  categoryId: Types.ObjectId | null;

  /** Used when source = 'brand' */
  @Prop({ type: Types.ObjectId, ref: 'Brand', default: null })
  brandId: Types.ObjectId | null;

  /** 'row' = sideways scroller, 'grid' = two columns */
  @Prop({ type: String, enum: HOME_SECTION_LAYOUTS, default: 'row' })
  layout: HomeSectionLayout;

  @Prop({ default: 6, min: 2, max: 12 }) limit: number;

  @Prop({ default: true, index: true }) isActive: boolean;

  @Prop({ default: 0 }) sortOrder: number;
}

export const HomeSectionSchema = SchemaFactory.createForClass(HomeSection);
