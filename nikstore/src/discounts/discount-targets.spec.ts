import { discountTargetsProduct } from './discounts.service';

const ids = { productId: 'p1', categoryId: 'c1', brandId: 'b1' };
const d = (over: Record<string, unknown>) =>
  ({ targetIds: [], brandIds: [], productIds: [], ...over }) as never;

describe('discountTargetsProduct', () => {
  it('all matches everything', () => {
    expect(discountTargetsProduct(d({ targetType: 'all' }), ids)).toBe(true);
  });

  it('products / categories / brands match only their own kind', () => {
    expect(
      discountTargetsProduct(
        d({ targetType: 'products', targetIds: ['p1'] }),
        ids,
      ),
    ).toBe(true);
    expect(
      discountTargetsProduct(
        d({ targetType: 'products', targetIds: ['c1'] }),
        ids,
      ),
    ).toBe(false);
    expect(
      discountTargetsProduct(
        d({ targetType: 'categories', targetIds: ['c1'] }),
        ids,
      ),
    ).toBe(true);
    expect(
      discountTargetsProduct(
        d({ targetType: 'brands', brandIds: ['b1'] }),
        ids,
      ),
    ).toBe(true);
    expect(
      discountTargetsProduct(d({ targetType: 'brands', brandIds: ['b1'] }), {
        ...ids,
        brandId: undefined,
      }),
    ).toBe(false);
  });

  describe('selection (products + categories in one discount)', () => {
    it('matches a listed product even if its category is not listed', () => {
      expect(
        discountTargetsProduct(
          d({
            targetType: 'selection',
            productIds: ['p1'],
            targetIds: ['other'],
          }),
          ids,
        ),
      ).toBe(true);
    });

    it('matches a product through its category', () => {
      expect(
        discountTargetsProduct(
          d({
            targetType: 'selection',
            productIds: ['other'],
            targetIds: ['c1'],
          }),
          ids,
        ),
      ).toBe(true);
    });

    it('matches through a brand', () => {
      expect(
        discountTargetsProduct(
          d({ targetType: 'selection', brandIds: ['b1'] }),
          ids,
        ),
      ).toBe(true);
    });

    it('does not match an unrelated product', () => {
      expect(
        discountTargetsProduct(
          d({ targetType: 'selection', productIds: ['x'], targetIds: ['y'] }),
          ids,
        ),
      ).toBe(false);
    });

    it('works for old records that have no productIds field', () => {
      expect(
        discountTargetsProduct(
          { targetType: 'selection', targetIds: ['c1'], brandIds: [] } as never,
          ids,
        ),
      ).toBe(true);
    });
  });
});
