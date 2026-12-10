import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import Redis from 'ioredis';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { REDIS_CLIENT } from '../redis/redis.module';
import { Discount, DiscountDocument } from './schemas/discount.schema';
import {
  DiscountUsage,
  DiscountUsageDocument,
} from './schemas/discount-usage.schema';
import { ProductDiscountDto } from './dto/product-discount.dto';
import { FlashSaleDto } from './dto/flash-sale.dto';
import { CreateDiscountDto } from './dto/create-discount.dto';
import { UpdateDiscountDto } from './dto/update-discount.dto';
import { AppLoggerService } from '../common/logger/app-logger.service';
import {
  EVENTS,
  DiscountCreatedEvent,
} from '../modules/notification/notification.listener';

/**
 * A discount is live when "now" is after its start date (if it has one) and before its end
 * date (if it has one). Either end may be open — "from 1 Dec, no end" and "until 5 Dec" are
 * valid. (Previously both dates were required together, so a discount with only one date
 * never became active.)
 */
export function isWithinDiscountWindow(
  d: { startDate?: Date | string | null; endDate?: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (d.startDate && now < new Date(d.startDate)) return false;
  if (d.endDate && now > new Date(d.endDate)) return false;
  return true;
}

const CACHE_KEY = 'active_discounts';
const CACHE_TTL = 300;

export interface DiscountPriceResult {
  finalPrice: number;
  discountAmount: number;
  discountPercentage: number;
  activeDiscount: { id: string; endDate: Date | null } | null;
}

export interface PaginatedDiscounts {
  discounts: DiscountDocument[];
  total: number;
  totalPages: number;
}

export interface CouponValidateResult {
  isValid: boolean;
  discountAmount: number;
  message: string;
  discountId?: string;
}

/** Does this discount's target cover the given product / category / brand? */
export function discountTargetsProduct(
  d: Pick<DiscountDocument, 'targetType' | 'targetIds' | 'brandIds'> & {
    productIds?: unknown[];
  },
  ids: { productId: string; categoryId: string; brandId?: string },
): boolean {
  const has = (list: unknown[] | undefined, id?: string) =>
    !!id && (list ?? []).some((x) => String(x) === id);
  switch (d.targetType) {
    case 'all':
      return true;
    case 'products':
      return has(d.targetIds, ids.productId);
    case 'categories':
      return has(d.targetIds, ids.categoryId);
    case 'brands':
      return has(d.brandIds, ids.brandId);
    case 'brand_category':
      return has(d.targetIds, ids.categoryId) || has(d.brandIds, ids.brandId);
    case 'selection':
      return (
        has(d.productIds, ids.productId) ||
        has(d.targetIds, ids.categoryId) ||
        has(d.brandIds, ids.brandId)
      );
    default:
      return false;
  }
}

@Injectable()
export class DiscountsService {
  constructor(
    @InjectModel(Discount.name)
    private readonly discountModel: Model<DiscountDocument>,
    @InjectModel(DiscountUsage.name)
    private readonly usageModel: Model<DiscountUsageDocument>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly logger: AppLoggerService,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext('DiscountsService');
  }

  // ── CRUD ──────────────────────────────────────────────────────

  /** 0 (or a % above 100) is never a meaningful discount — reject it with a clear message. */
  private assertValueRules(
    discountType: string | undefined,
    value: number | undefined,
  ): void {
    if (value === undefined) return;
    if (!(value > 0))
      throw new BadRequestException('مقدار تخفیف باید بزرگ‌تر از صفر باشد');
    if (discountType === 'percentage' && value > 100)
      throw new BadRequestException('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد');
  }

  /** A discount that targets something must name at least one product/category/brand. */
  private assertTargets(dto: {
    targetType?: string;
    targetIds?: string[];
    productIds?: string[];
    brandIds?: string[];
  }): void {
    const nT = dto.targetIds?.length ?? 0;
    const nP = dto.productIds?.length ?? 0;
    const nB = dto.brandIds?.length ?? 0;
    const need: Record<string, boolean> = {
      products: nT > 0,
      categories: nT > 0,
      brands: nB > 0,
      brand_category: nT + nB > 0,
      selection: nT + nP + nB > 0,
    };
    if (dto.targetType && dto.targetType in need && !need[dto.targetType])
      throw new BadRequestException(
        'حداقل یک محصول، دسته‌بندی یا برند را انتخاب کنید',
      );
  }

  async create(dto: CreateDiscountDto): Promise<DiscountDocument> {
    this.assertValueRules(dto.discountType, dto.value);
    this.assertTargets(dto);
    // Validate date range
    if (dto.startDate && dto.endDate) {
      if (new Date(dto.startDate) >= new Date(dto.endDate))
        throw new BadRequestException(
          'تاریخ پایان باید بعد از تاریخ شروع باشد',
        );
    }

    // Check code uniqueness if provided
    if (dto.code) {
      const normalizedCode = dto.code.toUpperCase().trim();
      const existing = await this.discountModel
        .findOne({ code: normalizedCode })
        .lean();
      if (existing)
        throw new ConflictException(
          `کد تخفیف "${normalizedCode}" قبلاً ثبت شده است`,
        );
    }

    const discount = await this.discountModel.create({
      ...dto,
      code: dto.code ? dto.code.toUpperCase().trim() : null,
      kind: null, // deprecated — null for all new records
      targetIds: (dto.targetIds ?? []).map((id) => new Types.ObjectId(id)),
      productIds: (dto.productIds ?? []).map((id) => new Types.ObjectId(id)),
      maxDiscountAmount: dto.maxDiscountAmount ?? null,
      minOrderAmount: dto.minOrderAmount ?? null,
      minQuantity: dto.minQuantity ?? null,
      maxUsageCount: dto.maxUsageCount ?? null,
      perUserLimit: dto.perUserLimit ?? 1,
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      priority: dto.priority ?? 0,
    });

    await this.invalidateCache();
    this.logger.log('Discount created', {
      id: discount._id.toString(),
      code: dto.code ?? 'auto-apply',
      title: dto.title,
    });

    const discountObj = discount.toObject() as DiscountDocument;

    // Fire-and-forget: notify eligible users about the new discount/coupon
    const notifEvent: DiscountCreatedEvent = {
      discountId: discount._id.toString(),
      title: discount.title,
      discountType: discount.discountType,
      value: discount.value,
      isCoupon: !!discount.code,
      code: discount.code ?? null,
      endDate: discount.endDate ?? null,
    };
    this.eventEmitter.emit(EVENTS.DISCOUNT_CREATED, notifEvent);
    this.logger.log('Discount notification event emitted', {
      id: notifEvent.discountId,
      isCoupon: notifEvent.isCoupon,
    });

    return discountObj;
  }

  async findAll(query: {
    page: number;
    limit: number;
    isActive?: boolean;
    kind?: string; // backward compat
    hasCode?: boolean; // true → only coupons; false → only auto-apply
  }): Promise<PaginatedDiscounts> {
    const { page = 1, limit = 20, isActive, kind, hasCode } = query;
    // The special offer has its own screen.
    const filter: Record<string, any> = { isFlashSale: { $ne: true } };

    if (isActive !== undefined) filter.isActive = isActive;

    // hasCode takes priority over kind for new UI; kind kept for backward compat
    if (hasCode === true || kind === 'coupon') {
      filter.code = { $ne: null };
    } else if (hasCode === false) {
      filter.code = null;
    } else if (kind === 'time_limited') {
      filter.code = null;
      filter.startDate = { $ne: null };
    }

    const skip = (page - 1) * limit;
    const [discounts, total] = await Promise.all([
      this.discountModel
        .find(filter)
        .select('-__v')
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean<DiscountDocument[]>(),
      this.discountModel.countDocuments(filter),
    ]);

    return { discounts, total, totalPages: Math.ceil(total / limit) };
  }

  async findById(id: string): Promise<DiscountDocument> {
    this.assertId(id);
    const discount = await this.discountModel
      .findById(id)
      .select('-__v')
      .lean<DiscountDocument>();
    if (!discount) throw new NotFoundException('تخفیف یافت نشد');
    return discount;
  }

  async update(id: string, dto: UpdateDiscountDto): Promise<DiscountDocument> {
    this.assertId(id);
    if (dto.value !== undefined) {
      const type =
        dto.discountType ??
        (await this.discountModel.findById(id).select('discountType').lean())
          ?.discountType;
      this.assertValueRules(type, dto.value);
    }

    if (dto.startDate && dto.endDate) {
      if (new Date(dto.startDate) >= new Date(dto.endDate))
        throw new BadRequestException(
          'تاریخ پایان باید بعد از تاریخ شروع باشد',
        );
    }

    // Check code uniqueness on update (exclude self)
    if (dto.code) {
      const normalizedCode = dto.code.toUpperCase().trim();
      const existing = await this.discountModel
        .findOne({ code: normalizedCode, _id: { $ne: new Types.ObjectId(id) } })
        .lean();
      if (existing)
        throw new ConflictException(
          `کد تخفیف "${normalizedCode}" قبلاً ثبت شده است`,
        );
    }

    const updateData: Record<string, any> = { ...dto };
    if (dto.code !== undefined)
      updateData.code = dto.code ? dto.code.toUpperCase().trim() : null;
    if (dto.targetIds)
      updateData.targetIds = dto.targetIds.map((i) => new Types.ObjectId(i));
    if (dto.productIds)
      updateData.productIds = dto.productIds.map((i) => new Types.ObjectId(i));
    if (dto.startDate !== undefined)
      updateData.startDate = dto.startDate ? new Date(dto.startDate) : null;
    if (dto.endDate !== undefined)
      updateData.endDate = dto.endDate ? new Date(dto.endDate) : null;

    const updated = await this.discountModel
      .findByIdAndUpdate(
        id,
        { $set: updateData },
        { new: true, runValidators: true },
      )
      .select('-__v')
      .lean<DiscountDocument>();

    if (!updated) throw new NotFoundException('تخفیف یافت نشد');
    await this.invalidateCache();
    this.logger.log('Discount updated', { id });
    return updated;
  }

  // ── The special offer (home page countdown box) ───────────────

  /** The stored offer, visible or not (admin screen). */
  async findFlashSale(): Promise<DiscountDocument | null> {
    return this.discountModel
      .findOne({ isFlashSale: true })
      .select('-__v')
      .lean<DiscountDocument>();
  }

  /** The offer as customers should see it right now, or null. */
  async getLiveFlashSale(): Promise<DiscountDocument | null> {
    const active = await this.getActiveDiscounts();
    const now = new Date();
    return (
      active.find((d) => d.isFlashSale && isWithinDiscountWindow(d, now)) ??
      null
    );
  }

  /** Creates or updates the offer. Silent: no customer notification. */
  async saveFlashSale(dto: FlashSaleDto): Promise<DiscountDocument> {
    this.assertValueRules(dto.discountType, dto.value);
    if (dto.isVisible) {
      if (!dto.productIds.length && !dto.categoryIds.length)
        throw new BadRequestException(
          'برای نمایش فروش ویژه، حداقل یک محصول یا دسته‌بندی انتخاب کنید',
        );
      if (dto.endDate && new Date(dto.endDate) <= new Date())
        throw new BadRequestException('زمان پایان باید در آینده باشد');
    }

    const data = {
      title: dto.title,
      description: dto.subtitle ?? '',
      discountType: dto.discountType,
      value: dto.value,
      maxDiscountAmount: null,
      startDate: null,
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      isActive: dto.isVisible,
      targetType: 'selection' as const,
      productIds: dto.productIds.map((i) => new Types.ObjectId(i)),
      targetIds: dto.categoryIds.map((i) => new Types.ObjectId(i)),
      brandIds: [] as Types.ObjectId[],
      code: null,
      kind: null,
      isFlashSale: true,
    };

    const existing = await this.findFlashSale();
    const saved = existing
      ? await this.discountModel
          .findByIdAndUpdate(
            existing._id,
            { $set: data },
            { new: true, runValidators: true },
          )
          .select('-__v')
          .lean<DiscountDocument>()
      : (await this.discountModel.create(data)).toObject();
    await this.invalidateCache();
    this.logger.log('Special offer saved', { visible: dto.isVisible });
    return saved as DiscountDocument;
  }

  /** The product form's "include in the special offer" checkbox. */
  async setFlashSaleProduct(
    productId: string,
    included: boolean,
  ): Promise<void> {
    this.assertId(productId);
    const offer = await this.findFlashSale();
    if (!offer)
      throw new BadRequestException(
        'اول در صفحه «فروش ویژه» عنوان و درصد تخفیف را تنظیم کنید',
      );
    const oid = new Types.ObjectId(productId);
    await this.discountModel.updateOne(
      { _id: offer._id },
      included
        ? { $addToSet: { productIds: oid } }
        : { $pull: { productIds: oid } },
    );
    await this.invalidateCache();
  }

  // ── A product's own discount (edited from the product form) ───

  /** The discount owned by this product, or null. */
  async findOwnedByProduct(
    productId: string,
  ): Promise<DiscountDocument | null> {
    this.assertId(productId);
    return this.discountModel
      .findOne({ ownerProductId: new Types.ObjectId(productId) })
      .select('-__v')
      .lean<DiscountDocument>();
  }

  /** Creates or updates the product's single own discount. Silent: no customer notification. */
  async upsertOwnedByProduct(
    productId: string,
    productName: string,
    dto: ProductDiscountDto,
  ): Promise<DiscountDocument> {
    this.assertId(productId);
    this.assertValueRules(dto.discountType, dto.value);
    if (
      dto.startDate &&
      dto.endDate &&
      new Date(dto.startDate) >= new Date(dto.endDate)
    )
      throw new BadRequestException('تاریخ پایان باید بعد از تاریخ شروع باشد');

    const oid = new Types.ObjectId(productId);
    const data = {
      title: `تخفیف ${productName}`.slice(0, 200),
      discountType: dto.discountType,
      value: dto.value,
      maxDiscountAmount: null,
      startDate: dto.startDate ? new Date(dto.startDate) : null,
      endDate: dto.endDate ? new Date(dto.endDate) : null,
      isActive: dto.isActive ?? true,
      targetType: 'products' as const,
      targetIds: [oid],
      productIds: [] as Types.ObjectId[],
      brandIds: [] as Types.ObjectId[],
      ownerProductId: oid,
      code: null,
      kind: null,
    };

    const existing = await this.discountModel
      .findOne({ ownerProductId: oid })
      .select('_id')
      .lean<{ _id: Types.ObjectId }>();
    const saved = existing
      ? await this.discountModel
          .findByIdAndUpdate(
            existing._id,
            { $set: data },
            { new: true, runValidators: true },
          )
          .select('-__v')
          .lean<DiscountDocument>()
      : (await this.discountModel.create(data)).toObject();
    await this.invalidateCache();
    this.logger.log('Product discount saved', { productId });
    return saved as DiscountDocument;
  }

  /** Removes the product's own discount (also used when the product is deleted). */
  async removeOwnedByProduct(productId: string): Promise<void> {
    this.assertId(productId);
    const res = await this.discountModel.deleteMany({
      ownerProductId: new Types.ObjectId(productId),
    });
    if (res.deletedCount) await this.invalidateCache();
  }

  /**
   * Deletes the discount for real. It used to only set isActive=false, so a "deleted"
   * discount stayed in the admin list forever. Past orders keep their own copy of the
   * discount amount and coupon code, so nothing else depends on the record.
   */
  async remove(id: string): Promise<void> {
    this.assertId(id);
    const result = await this.discountModel.findByIdAndDelete(id);
    if (!result) throw new NotFoundException('تخفیف یافت نشد');
    await this.invalidateCache();
    this.logger.log('Discount deleted', { id });
  }

  async toggle(id: string): Promise<DiscountDocument> {
    this.assertId(id);
    const discount = await this.discountModel.findById(id);
    if (!discount) throw new NotFoundException('تخفیف یافت نشد');
    discount.isActive = !discount.isActive;
    await discount.save();
    await this.invalidateCache();
    this.logger.log('Discount toggled', { id, isActive: discount.isActive });
    return discount.toObject() as DiscountDocument;
  }

  // ── Active discounts (auto-apply, no code) ────────────────────

  async getActiveDiscounts(): Promise<DiscountDocument[]> {
    try {
      const cached = await this.redis.get(CACHE_KEY);
      if (cached) return JSON.parse(cached) as DiscountDocument[];
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Redis unavailable for active-discounts cache, falling back to DB: ${message}`,
      );
    }
    return this.refreshCache();
  }

  async refreshCache(): Promise<DiscountDocument[]> {
    const now = new Date();

    // Only auto-apply discounts (code = null) enter the public cache
    const active = await this.discountModel
      .find({
        isActive: true,
        code: null,
        $and: [
          {
            $or: [
              // No time restriction → always active
              { startDate: null, endDate: null },
              // Started, no end date
              { startDate: { $lte: now }, endDate: null },
              // No start date, not yet ended
              { startDate: null, endDate: { $gte: now } },
              // Inside a closed range
              { startDate: { $lte: now }, endDate: { $gte: now } },
            ],
          },
          {
            $or: [
              { maxUsageCount: null },
              { $expr: { $lt: ['$usageCount', '$maxUsageCount'] } },
            ],
          },
        ],
      })
      .select('-__v')
      .lean<DiscountDocument[]>();

    try {
      await this.redis.set(CACHE_KEY, JSON.stringify(active), 'EX', CACHE_TTL);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Redis unavailable, skipping active-discounts cache write: ${message}`,
      );
    }
    this.logger.log(
      `Cache refreshed: ${active.length} active auto-apply discounts`,
    );
    return active;
  }

  // ── Coupon validation ─────────────────────────────────────────

  async validateCoupon(
    userId: string,
    code: string,
    cartTotal: number,
  ): Promise<CouponValidateResult> {
    const discount = await this.discountModel
      .findOne({ code: code.toUpperCase().trim(), isActive: true })
      .lean<DiscountDocument>();

    if (!discount)
      return {
        isValid: false,
        discountAmount: 0,
        message: 'کد تخفیف یافت نشد',
      };

    const now = new Date();

    if (discount.startDate && now < new Date(discount.startDate))
      return {
        isValid: false,
        discountAmount: 0,
        message: 'کد تخفیف هنوز فعال نشده است',
      };

    if (discount.endDate && now > new Date(discount.endDate))
      return {
        isValid: false,
        discountAmount: 0,
        message: 'کد تخفیف منقضی شده است',
      };

    if (discount.minOrderAmount && cartTotal < discount.minOrderAmount)
      return {
        isValid: false,
        discountAmount: 0,
        message: `حداقل مبلغ سفارش برای این کد: ${discount.minOrderAmount.toLocaleString()} تومان`,
      };

    if (discount.maxUsageCount && discount.usageCount >= discount.maxUsageCount)
      return {
        isValid: false,
        discountAmount: 0,
        message: 'ظرفیت این کد تخفیف تکمیل شده است',
      };

    // Per-user limit check
    const perUserLimit = discount.perUserLimit ?? 1;
    const userUsageCount = await this.usageModel.countDocuments({
      discountId: discount._id,
      userId: new Types.ObjectId(userId),
    });
    if (userUsageCount >= perUserLimit)
      return {
        isValid: false,
        discountAmount: 0,
        message: 'شما قبلاً از این کد تخفیف استفاده کرده‌اید',
      };

    // Calculate discount amount
    let amount: number;
    if (discount.discountType === 'percentage') {
      const raw = Math.floor((cartTotal * discount.value) / 100);
      amount = discount.maxDiscountAmount
        ? Math.min(raw, discount.maxDiscountAmount)
        : raw;
    } else {
      amount = Math.min(discount.value, cartTotal);
    }

    this.logger.log('Coupon validated', {
      code,
      userId,
      cartTotal,
      discountAmount: amount,
    });

    return {
      isValid: true,
      discountAmount: amount,
      message: `تخفیف ${amount.toLocaleString()} تومان اعمال می‌شود`,
      discountId: discount._id.toString(),
    };
  }

  /**
   * Atomically claims one use of a coupon *before* the order is created.
   * Enforces the per-user limit (unique `seq` index) and the global cap
   * (conditional `$inc`) so parallel checkouts can't over-redeem. Returns the
   * usage id to pass to `attachCouponOrder` / `releaseCoupon`.
   */
  async claimCoupon(
    discountId: string,
    userId: string,
    discountAmount: number,
  ): Promise<string> {
    const did = new Types.ObjectId(discountId);
    const uid = new Types.ObjectId(userId);

    const discount = await this.discountModel
      .findById(did)
      .select('perUserLimit')
      .lean<DiscountDocument>();
    if (!discount) throw new BadRequestException('کد تخفیف یافت نشد');
    const perUserLimit = discount.perUserLimit ?? 1;

    const used = await this.usageModel.countDocuments({
      discountId: did,
      userId: uid,
    });
    if (used >= perUserLimit)
      throw new BadRequestException(
        'شما قبلاً از این کد تخفیف استفاده کرده‌اید',
      );

    let usageId: string;
    try {
      const usage = await this.usageModel.create({
        discountId: did,
        userId: uid,
        orderId: null,
        discountAmount,
        seq: used + 1,
      });
      usageId = usage._id.toString();
    } catch (err) {
      if ((err as { code?: number }).code === 11000)
        throw new BadRequestException(
          'درخواست همزمان برای این کد تخفیف ثبت شد. دوباره تلاش کنید',
        );
      throw err;
    }

    const res = await this.discountModel.updateOne(
      {
        _id: did,
        $expr: {
          $lt: [
            '$usageCount',
            { $ifNull: ['$maxUsageCount', Number.MAX_SAFE_INTEGER] },
          ],
        },
      },
      { $inc: { usageCount: 1 } },
    );
    if (res.modifiedCount !== 1) {
      await this.usageModel.deleteOne({ _id: usageId });
      throw new BadRequestException('ظرفیت این کد تخفیف تکمیل شده است');
    }

    this.logger.log('Coupon claimed', { discountId, userId, usageId });
    return usageId;
  }

  async attachCouponOrder(usageId: string, orderId: string): Promise<void> {
    await this.usageModel.updateOne(
      { _id: usageId },
      { orderId: new Types.ObjectId(orderId) },
    );
  }

  /** Undo a claim (order creation failed). Safe to call twice. */
  async releaseCoupon(usageId: string): Promise<void> {
    const usage = await this.usageModel.findOneAndDelete({ _id: usageId });
    if (usage)
      await this.discountModel.updateOne(
        { _id: usage.discountId, usageCount: { $gt: 0 } },
        { $inc: { usageCount: -1 } },
      );
  }

  /** Give the coupon back when its order is cancelled. */
  async releaseCouponByOrder(orderId: string): Promise<void> {
    const usage = await this.usageModel.findOneAndDelete({
      orderId: new Types.ObjectId(orderId),
    });
    if (usage)
      await this.discountModel.updateOne(
        { _id: usage.discountId, usageCount: { $gt: 0 } },
        { $inc: { usageCount: -1 } },
      );
  }

  // ── Price calculation (for product service) ───────────────────

  async calculateDiscountedPrice(params: {
    originalPrice: number;
    productId: string;
    categoryId: string;
    brandId?: string;
    quantity?: number;
  }): Promise<DiscountPriceResult> {
    const { originalPrice, productId, categoryId, brandId, quantity } = params;

    const basePrice = originalPrice;

    const activeDiscounts = await this.getActiveDiscounts();
    const now = new Date();

    const applicable = activeDiscounts.filter((d) => {
      // Target check
      const targetMatch = discountTargetsProduct(d, {
        productId,
        categoryId,
        brandId,
      });
      if (!targetMatch) return false;

      // Time window (either end may be open)
      if (!isWithinDiscountWindow(d, now)) return false;

      // Quantity check
      if (d.minQuantity && (!quantity || quantity < d.minQuantity))
        return false;

      return true;
    });

    if (!applicable.length) {
      return {
        finalPrice: basePrice,
        discountAmount: 0,
        discountPercentage: 0,
        activeDiscount: null,
      };
    }

    // Pick best discount (highest priority, then highest amount)
    let best: {
      amount: number;
      discount: DiscountDocument;
      priority: number;
    } | null = null;

    for (const d of applicable) {
      let amount: number;
      if (d.discountType === 'percentage') {
        const raw = Math.floor((basePrice * d.value) / 100);
        amount = d.maxDiscountAmount ? Math.min(raw, d.maxDiscountAmount) : raw;
      } else {
        amount = Math.min(d.value, basePrice);
      }
      const prio = d.priority ?? 0;
      if (
        !best ||
        prio > best.priority ||
        (prio === best.priority && amount > best.amount)
      ) {
        best = { amount, discount: d, priority: prio };
      }
    }

    const discountAmount = best!.amount;
    const finalPrice = Math.max(0, basePrice - discountAmount);
    const discountPercentage =
      basePrice > 0 ? Math.round((discountAmount / basePrice) * 100) : 0;

    return {
      finalPrice,
      discountAmount,
      discountPercentage,
      activeDiscount: {
        id: best!.discount._id.toString(),
        endDate: best!.discount.endDate ?? null,
      },
    };
  }

  async invalidateCache(): Promise<void> {
    await this.redis.del(CACHE_KEY);
  }

  async incrementUsage(discountId: string): Promise<void> {
    await this.discountModel.updateOne(
      { _id: new Types.ObjectId(discountId) },
      { $inc: { usageCount: 1 } },
    );
  }

  private assertId(id: string): void {
    if (!Types.ObjectId.isValid(id))
      throw new BadRequestException('شناسه معتبر نیست');
  }
}
