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
