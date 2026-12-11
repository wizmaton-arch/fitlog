// Open Food Facts: database produk kemasan (gratis, tanpa API key).
export interface OffProduct { name: string; brand?: string; kcal: number; protein: number; carbs: number; fat: number; servingGrams?: number }

export async function lookupBarcode(code: string): Promise<OffProduct | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_id,brands,nutriments,serving_quantity`
  const res = await fetch(url, { referrerPolicy: 'no-referrer' })
  if (res.status === 404) return null
  if (!res.ok) throw new Error('Open Food Facts tidak bisa dihubungi (HTTP ' + res.status + ').')
  const body = await res.json()
  if (body.status !== 1 || !body.product) return null
  const p = body.product
  const n = p.nutriments ?? {}
  const kcal = n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)
  return {
    name: p.product_name_id || p.product_name || 'Produk ' + code,
    brand: p.brands?.split(',')[0]?.trim(),
    kcal: Math.round(kcal),
    protein: n.proteins_100g ?? 0,
    carbs: n.carbohydrates_100g ?? 0,
    fat: n.fat_100g ?? 0,
    servingGrams: Number(p.serving_quantity) || undefined,
  }
}

export interface OffSearchResult extends OffProduct { code: string }

function toProduct(p: Record<string, any>): OffProduct { // eslint-disable-line @typescript-eslint/no-explicit-any
  const n = p.nutriments ?? {}
  const kcal = n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : 0)
  return {
    name: p.product_name_id || p.product_name || 'Produk ' + p.code,
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0]?.trim() : undefined,
    kcal: Math.round(Number(kcal) || 0),
    protein: Number(n.proteins_100g) || 0,
    carbs: Number(n.carbohydrates_100g) || 0,
    fat: Number(n.fat_100g) || 0,
    servingGrams: Number(p.serving_quantity) || undefined,
  }
}

/** Cari produk kemasan berdasarkan nama. Produk yang dijual di Indonesia didahulukan. */
export async function searchProducts(query: string): Promise<OffSearchResult[]> {
  const params = new URLSearchParams({
    search_terms: query, search_simple: '1', action: 'process', json: '1', page_size: '30',
    fields: 'code,product_name,product_name_id,brands,nutriments,serving_quantity,countries_tags',
  })
  const res = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?${params}`, { referrerPolicy: 'no-referrer' })
  if (res.status === 429) throw new Error('Terlalu banyak pencarian. Tunggu sebentar lalu coba lagi.')
  if (!res.ok) throw new Error('Open Food Facts tidak bisa dihubungi (HTTP ' + res.status + ').')
  const body = await res.json()
  const products: Record<string, any>[] = Array.isArray(body.products) ? body.products : [] // eslint-disable-line @typescript-eslint/no-explicit-any
  return products
    .filter((p) => p.code && p.nutriments && (p.nutriments['energy-kcal_100g'] != null || p.nutriments['energy_100g'] != null))
    .sort((a, b) => Number((b.countries_tags ?? []).includes('en:indonesia')) - Number((a.countries_tags ?? []).includes('en:indonesia')))
    .map((p) => ({ ...toProduct(p), code: String(p.code) }))
}
