import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  HomeSection,
  HomeSectionDocument,
  HomeSectionSource,
} from './entities/home-section.schema';
import {
  CreateHomeSectionDto,
  ReorderHomeSectionsDto,
  UpdateHomeSectionDto,
} from './dto/home-section.dto';
import {
  SiteSettings,
  SiteSettingsDocument,
} from '../settings/entities/site-settings.schema';
import {
  Category,
  CategoryDocument,
} from '../category/entities/category.schema';
import { Brand, BrandDocument } from '../brand/entities/brand.schema';
import { ProductService } from '../product/product.service';
import { ProductQueryDto } from '../product/dto/product-query.dto';
import { AppLoggerService } from '../../common/logger/app-logger.service';

const SORT = { sortOrder: 1, createdAt: 1 } as const;

/** The landing page as it was before it became editable — in the same order. */
const DEFAULT_SECTIONS = [
  { type: 'search' },
  { type: 'categories' },
  { type: 'offer' },
  {
    type: 'products',
    title: 'جدیدترین محصولات',
    source: 'newest',
    layout: 'row',
    limit: 4,
  },
  { type: 'banners' },
  {
    type: 'products',
    title: 'پرفروش‌ترین‌ها',
    source: 'bestseller',
    layout: 'grid',
    limit: 2,
  },
  { type: 'brands', title: 'برندهای ما' },
  { type: 'blog', title: 'آخرین مطالب وبلاگ' },
  { type: 'trust' },
];

@Injectable()
export class HomeSectionService {
  private seeding: Promise<void> | null = null;

  constructor(
    @InjectModel(HomeSection.name)
    private sectionModel: Model<HomeSectionDocument>,
    @InjectModel(SiteSettings.name)
    private settingsModel: Model<SiteSettingsDocument>,
    @InjectModel(Category.name) private categoryModel: Model<CategoryDocument>,
    @InjectModel(Brand.name) private brandModel: Model<BrandDocument>,
    private readonly productService: ProductService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(HomeSectionService.name);
  }

  /**
   * Creates the two default sections exactly once (a flag on the site settings records it),
   * so a section an admin deletes later does not come back.
   */
  private ensureSeeded(): Promise<void> {
    this.seeding ??= (async () => {
      let claimed: unknown = await this.settingsModel.findOneAndUpdate(
        { _key: 'default', homeSectionsSeeded: { $ne: true } },
        { $set: { homeSectionsSeeded: true } },
      );
      if (!claimed && !(await this.settingsModel.exists({ _key: 'default' }))) {
        // Fresh database: the settings document does not exist yet.
        claimed = await this.settingsModel
          .create({ _key: 'default', homeSectionsSeeded: true })
          .catch(() => null); // lost the race to another instance
      }
      if (!claimed) return; // already seeded earlier
      if ((await this.sectionModel.estimatedDocumentCount()) > 0) return;
      await this.sectionModel.insertMany(
        DEFAULT_SECTIONS.map((s, i) => ({
          ...s,
          sortOrder: i,
          isActive: true,
        })),
      );
      this.logger.log('Default home sections created');
    })().catch((e) => {
      this.seeding = null;
      throw e;
    });
    return this.seeding;
  }

  /** Admin — every section, hidden ones included. */
  async findAll() {
    await this.ensureSeeded();
    return this.sectionModel.find().sort(SORT).select('-__v').lean();
  }

  /** Public — active sections with their products already resolved (and priced). */
  async findPublic() {
    await this.ensureSeeded();
    const sections = await this.sectionModel
      .find({ isActive: true })
      .sort(SORT)
      .select('-__v')
      .lean();

    const out = await Promise.all(
      sections.map(async (s) => {
        // Blocks other than product sections fetch their own content on the storefront.
        if (s.type !== 'products') {
          return { _id: s._id, type: s.type, title: s.title };
        }
        const query: Partial<ProductQueryDto> = {
          page: 1,
          limit: s.limit,
          sort: s.source === 'bestseller' ? 'bestseller' : 'newest',
        };
        let link = `/products?sort=${query.sort}`;
        if (s.source === 'category' && s.categoryId) {
          const cat = await this.categoryModel
            .findById(s.categoryId)
            .select('slug')
            .lean<{ slug: string }>();
          if (!cat) return null; // category was deleted
          query.category = String(s.categoryId);
          link = `/category/${cat.slug}`;
        } else if (s.source === 'brand' && s.brandId) {
          const brand = await this.brandModel
            .findById(s.brandId)
            .select('slug')
            .lean<{ slug: string }>();
          if (!brand) return null;
          query.brand = String(s.brandId);
          link = `/products?brand=${brand.slug}`;
        }
        const { products } = await this.productService.findAll(query);
        if (!products.length) return null;
        return {
          _id: s._id,
          type: s.type,
          title: s.title,
          source: s.source,
          layout: s.layout,
          link,
          products,
        };
      }),
    );
    return out.filter((s): s is NonNullable<typeof s> => s !== null);
  }

  private assertTarget(
    source: HomeSectionSource,
    categoryId?: unknown,
    brandId?: unknown,
  ) {
    if (source === 'category' && !categoryId)
      throw new BadRequestException('دسته‌بندی را انتخاب کنید');
    if (source === 'brand' && !brandId)
      throw new BadRequestException('برند را انتخاب کنید');
  }

  /** Only the id that matches the source is kept. */
  private targetFields(
    source: HomeSectionSource,
    categoryId?: string | null,
    brandId?: string | null,
  ) {
    return {
      categoryId:
        source === 'category' && categoryId
          ? new Types.ObjectId(categoryId)
          : null,
      brandId:
        source === 'brand' && brandId ? new Types.ObjectId(brandId) : null,
    };
  }

  async create(dto: CreateHomeSectionDto) {
    await this.ensureSeeded();
    const isProducts = dto.type === 'products';
    const title = (dto.title ?? '').trim();
    if (isProducts && !title)
      throw new BadRequestException('عنوان بخش را وارد کنید');
    if (!isProducts && (await this.sectionModel.exists({ type: dto.type })))
      throw new BadRequestException('این بخش قبلاً به صفحه اصلی اضافه شده است');
    const source = isProducts ? (dto.source ?? 'newest') : 'newest';
    if (isProducts) this.assertTarget(source, dto.categoryId, dto.brandId);

    const sortOrder = await this.sectionModel.countDocuments();
    const section = await this.sectionModel.create({
      type: dto.type,
      title,
      source,
      layout: dto.layout ?? 'row',
      limit: dto.limit ?? 6,
      isActive: dto.isActive ?? true,
      sortOrder,
      ...this.targetFields(
        isProducts ? source : 'newest',
        dto.categoryId,
        dto.brandId,
      ),
    });
    this.logger.log('Home section created', {
      id: String(section._id),
      type: dto.type,
    });
    return section.toObject();
  }

  async update(id: string, dto: UpdateHomeSectionDto) {
    const current = await this.sectionModel.findById(id);
    if (!current) throw new NotFoundException('بخش یافت نشد');
    // The block type never changes — delete and add a new block instead.
    const isProducts = current.type === 'products';
    const source = isProducts ? (dto.source ?? current.source) : current.source;
    const categoryId =
      dto.categoryId ??
      (dto.source ? undefined : current.categoryId?.toString());
    const brandId =
      dto.brandId ?? (dto.source ? undefined : current.brandId?.toString());
    if (isProducts) {
      this.assertTarget(source, categoryId, brandId);
      if (dto.title !== undefined && !dto.title.trim())
        throw new BadRequestException('عنوان بخش را وارد کنید');
    }

    current.set({
      ...(dto.title !== undefined && { title: dto.title.trim() }),
      ...(isProducts && dto.layout !== undefined && { layout: dto.layout }),
      ...(isProducts && dto.limit !== undefined && { limit: dto.limit }),
      ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      source,
      ...this.targetFields(source, categoryId, brandId),
    });
    await current.save();
    this.logger.log('Home section updated', { id });
    return current.toObject();
  }

  async remove(id: string): Promise<void> {
    const res = await this.sectionModel.findByIdAndDelete(id);
    if (!res) throw new NotFoundException('بخش یافت نشد');
    this.logger.log('Home section deleted', { id });
  }

  async reorder(dto: ReorderHomeSectionsDto): Promise<void> {
    await this.sectionModel.bulkWrite(
      dto.ids.map((sid, idx) => ({
        updateOne: {
          filter: { _id: sid },
          update: { $set: { sortOrder: idx } },
        },
      })),
    );
  }
}
