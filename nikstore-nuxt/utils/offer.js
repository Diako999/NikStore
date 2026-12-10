import { formatPrice, toPersianDigits } from '~/utils/format'

/** The admin's own line, or one built from the discount. */
export function offerSubtitle(offer) {
  if (offer?.subtitle) return offer.subtitle
  if (!offer?.value) return ''
  return offer.discountType === 'percentage'
    ? `${toPersianDigits(offer.value)}٪ تخفیف روی محصولات منتخب`
    : `${formatPrice(offer.value)} تخفیف روی محصولات منتخب`
}
