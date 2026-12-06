import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Tag, TagDocument } from './entities/tag.schema';
import { Product, ProductDocument } from '../product/entities/product.schema';
import { Blog, BlogDocument } from '../blog/entities/blog.schema';

/** Trim and collapse inner whitespace so "  مد   زنانه " and "مد زنانه" are the same tag. */
export function normalizeTagName(name: string): string {
  return String(name ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Old data: several tags saved as ONE string ("مد، پاییزه") because the former input split on ASCII commas only. */
export function splitTagNames(raw: string): string[] {
  return String(raw ?? '')
    .split(/[،,]/)
    .map(normalizeTagName)
    .filter(Boolean);
}

@Injectable()
export class TagService {
  constructor(
    @InjectModel(Tag.name) private readonly tagModel: Model<TagDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Blog.name) private readonly blogModel: Model<BlogDocument>,
  ) {}

  findAll(): Promise<TagDocument[]> {
    return this.tagModel
      .find()
      .sort({ name: 1 })
      .collation({ locale: 'fa' })
      .lean<TagDocument[]>();
  }

  /** Creates the tag, or returns the existing one — saving the same name twice is not an error. */
  async create(name: string): Promise<TagDocument> {
    const clean = normalizeTagName(name);
    const existing = await this.tagModel
      .findOne({ name: clean })
      .lean<TagDocument>();
    if (existing) return existing;
    try {
      const created = await this.tagModel.create({ name: clean });
      return created.toObject() as TagDocument;
    } catch (err) {
      // A parallel request created it first (unique index) — hand back that one.
      if ((err as { code?: number }).code === 11000) {
        const again = await this.tagModel
          .findOne({ name: clean })
          .lean<TagDocument>();
        if (again) return again;
      }
      throw err;
    }
  }

  async remove(id: string): Promise<void> {
    const res = await this.tagModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundException('برچسب یافت نشد');
  }

  /**
   * Adds every tag already used by a product or blog post to the library (existing ones are
   * skipped). Returns how many were added.
   */
  async syncFromContent(): Promise<{ added: number; total: number }> {
    const [fromProducts, fromPosts] = await Promise.all([
      this.productModel.distinct('tags') as Promise<string[]>,
      this.blogModel.distinct('tags') as Promise<string[]>,
    ]);
    const wanted = new Set(
      [...fromProducts, ...fromPosts].flatMap(splitTagNames),
    );
    const have = new Set(
      (await this.tagModel.find().select('name').lean<TagDocument[]>()).map(
        (t) => t.name,
      ),
    );
    const missing = [...wanted].filter((n) => !have.has(n) && n.length <= 40);
    if (missing.length)
      await this.tagModel.insertMany(
        missing.map((name) => ({ name })),
        { ordered: false },
      );
    return { added: missing.length, total: have.size + missing.length };
  }
}
