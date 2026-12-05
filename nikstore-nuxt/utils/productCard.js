// Turns an API product (list item) into what <ProductCard> shows. One mapper for every page
// (home rows, listings, favorites, related products) so a discount looks the same everywhere.
export function toCardProduct(p) {
  const original = Number(p.minPrice) || 0
  const final = Number(p.finalPrice ?? p.minPrice ?? 0) || 0
  const hasDiscount = original > 0 && final > 0 && final < original
  // Prefer the server's rounded percentage; derive one if it is missing.
  const percent = hasDiscount
    ? Math.max(1, Math.min(99, Math.round(Number(p.discountPercentage) || ((original - final) / original) * 100)))
    : 0
  return {
    _id: p._id,
    slug: p.slug,
    name: p.name,
    price: final,
    originalPrice: hasDiscount ? original : null,
    discountPercent: percent,
    image: p.thumbnail || p.images?.[0] || '',
  }
}
