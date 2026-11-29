/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { ProductService } from './product.service';
import { Product } from './entities/product.schema';
import { Category } from '../category/entities/category.schema';
import { Color } from '../color/entities/color.schema';
import { Brand } from '../brand/entities/brand.schema';
import { AppLoggerService } from '../../common/logger/app-logger.service';
import { DiscountsService } from '../../discounts/discounts.service';
import { UploadService } from '../upload/upload.service';

/** Mongoose-style query chain: every builder method returns the chain, lean() resolves. */
function chain(result: unknown) {
  const c: any = {};
  for (const m of ['select', 'sort', 'skip', 'limit', 'populate'])
    c[m] = jest.fn().mockReturnValue(c);
  c.lean = jest.fn().mockResolvedValue(result);
  return c;
}

describe('ProductService — brand filter by slug & per-variant discounted prices', () => {
  const brandId = new Types.ObjectId();
  let service: ProductService;
  let productModel: any;
  let brandModel: any;
  let discounts: {
    getActiveDiscounts: jest.Mock;
    calculateDiscountedPrice: jest.Mock;
  };

  beforeEach(async () => {
    productModel = {
      find: jest.fn().mockReturnValue(chain([])),
      findOne: jest.fn(),
      countDocuments: jest.fn().mockResolvedValue(0),
      findByIdAndUpdate: jest.fn().mockReturnValue({ exec: jest.fn() }),
    };
    brandModel = {
      findOne: jest.fn().mockReturnValue(chain({ _id: brandId })),
    };
    discounts = {
      getActiveDiscounts: jest.fn().mockResolvedValue([]),
      // 10% off whatever price it is given
      calculateDiscountedPrice: jest.fn(
        ({ originalPrice }: { originalPrice: number }) =>
          Promise.resolve({
            finalPrice: Math.round(originalPrice * 0.9),
            discountAmount: Math.round(originalPrice * 0.1),
            discountPercentage: 10,
            activeDiscount: null,
          }),
      ),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductService,
        { provide: getModelToken(Product.name), useValue: productModel },
        {
          provide: getModelToken(Category.name),
          useValue: { find: jest.fn().mockReturnValue(chain([])) },
        },
        {
          provide: getModelToken(Color.name),
          useValue: { find: jest.fn().mockReturnValue(chain([])) },
        },
        { provide: getModelToken(Brand.name), useValue: brandModel },
        {
          provide: AppLoggerService,
          useValue: {
            setContext: jest.fn(),
            log: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
            debug: jest.fn(),
          },
        },
        { provide: DiscountsService, useValue: discounts },
        { provide: UploadService, useValue: { deleteFile: jest.fn() } },
      ],
    }).compile();
    service = moduleRef.get(ProductService);
  });

  describe('findAll — brand filter', () => {
    const filterUsed = () =>
      (productModel.find as jest.Mock).mock.calls[0][0] as {
        brand: Types.ObjectId;
      };

    it('resolves a brand SLUG (what the home brand chips link to) to the brand id', async () => {
      await service.findAll({ brand: 'little-pieces' });
      expect(brandModel.findOne).toHaveBeenCalledWith({
        slug: 'little-pieces',
      });
      expect(filterUsed().brand.toString()).toBe(brandId.toString());
    });

    it('uses a 24-hex id directly without a slug lookup', async () => {
      const id = new Types.ObjectId().toString();
      await service.findAll({ brand: id });
      expect(brandModel.findOne).not.toHaveBeenCalled();
      expect(filterUsed().brand.toString()).toBe(id);
    });

    it('an unknown brand gives an EMPTY list, never "all products"', async () => {
      brandModel.findOne.mockReturnValue(chain(null));
      await service.findAll({ brand: 'does-not-exist' });
      const used = filterUsed().brand;
      expect(used).toBeInstanceOf(Types.ObjectId);
      expect(used.toString()).not.toBe(brandId.toString());
    });

    it('adds no brand condition when the filter is absent', async () => {
      await service.findAll({});
      expect(
        (productModel.find as jest.Mock).mock.calls[0][0].brand,
      ).toBeUndefined();
    });
  });

  describe('findBySlug — discounted price per variant', () => {
    const product = () => ({
      _id: new Types.ObjectId(),
      name: 'کت',
      minPrice: 1000,
      category: { _id: new Types.ObjectId(), name: 'کت' },
      brand: {
        _id: brandId,
        name: 'Little Pieces',
        slug: 'little-pieces',
        logo: '/uploads/logos/x.webp',
      },
      variants: [
        { _id: new Types.ObjectId(), price: 1000, attributes: [] },
        { _id: new Types.ObjectId(), price: 2000, attributes: [] },
      ],
    });

    beforeEach(() => {
      productModel.findOne.mockReturnValue(chain(product()));
    });

    it('prices every variant on its OWN price (the page used to show the raw price)', async () => {
      const res = await service.findBySlug('coat');
      expect(
        res.variants.map((v: any) => [
          v.price,
          v.finalPrice,
          v.discountPercentage,
        ]),
      ).toEqual([
        [1000, 900, 10],
        [2000, 1800, 10],
      ]);
      const priced = discounts.calculateDiscountedPrice.mock.calls.map(
        (c) => c[0].originalPrice,
      );
      expect(priced).toEqual(expect.arrayContaining([1000, 2000]));
    });

    it('passes the real brand id (from the populated brand) to the discount engine', async () => {
      await service.findBySlug('coat');
      for (const [args] of discounts.calculateDiscountedPrice.mock.calls)
        expect(args.brandId).toBe(brandId.toString());
    });

    it('returns the populated brand so the page can show its name and logo', async () => {
      const res = await service.findBySlug('coat');
      expect(res.brand).toMatchObject({
        name: 'Little Pieces',
        slug: 'little-pieces',
      });
    });
  });
});
