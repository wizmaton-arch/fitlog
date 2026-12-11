import { DEFAULT_GEMINI_MODEL, getKV, RETIRED_GEMINI_MODELS, type GeminiSettings } from '../db'

export interface AiFoodItem { name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number }

async function settings(): Promise<GeminiSettings> {
  const s = await getKV<GeminiSettings>('gemini')
  if (!s?.key) throw new Error('API key Gemini belum diisi. Buka Pengaturan → AI Gemini.')
  const model = !s.model || RETIRED_GEMINI_MODELS.includes(s.model) ? DEFAULT_GEMINI_MODEL : s.model
  return { key: s.key, model }
}

async function call(parts: unknown[], schema: unknown): Promise<unknown> {
  const { key, model } = await settings()
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    referrerPolicy: 'no-referrer',
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = body?.error?.message || `HTTP ${res.status}`
    if (res.status === 429) throw new Error('Batas pemakaian gratis Gemini tercapai. Coba lagi nanti. (' + msg + ')')
    if (/no longer available|not found|is not supported/i.test(msg))
      throw new Error(`Model "${model}" tidak tersedia. Ganti nama model di Pengaturan → AI Gemini dengan model yang disebut di pesan ini atau yang tercantum di AI Studio. (${msg})`)
    throw new Error('Gemini error: ' + msg)
  }
  const text = body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new Error('Gemini tidak memberi jawaban (mungkin diblokir filter keamanan).')
  return JSON.parse(text)
}

/** Perkecil foto ke maks 1024 px JPEG agar hemat kuota & cepat. */
export async function fileToJpegBase64(file: File, max = 1024): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL('image/jpeg', 0.8)
  return url.slice(url.indexOf(',') + 1)
}

export async function analyzeFoodPhoto(file: File, note: string): Promise<AiFoodItem[]> {
  const data = await fileToJpegBase64(file)
  const prompt = `Kamu ahli gizi. Identifikasi setiap makanan/minuman di foto ini (konteks: makanan Indonesia).
Untuk tiap item, perkirakan berat porsi yang terlihat dalam gram, lalu total kalori (kkal), protein, karbohidrat, dan lemak (gram) UNTUK PORSI ITU (bukan per 100 g).
Perhitungkan minyak dari menggoreng/menumis. Gunakan nama dalam Bahasa Indonesia.${note ? `\nCatatan dari pengguna: ${note}` : ''}`
  const num = { type: 'NUMBER' }
  const out = (await call(
    [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data } }],
    {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: { name: { type: 'STRING' }, grams: num, kcal: num, protein: num, carbs: num, fat: num },
            required: ['name', 'grams', 'kcal', 'protein', 'carbs', 'fat'],
          },
        },
      },
      required: ['items'],
    },
  )) as { items: AiFoodItem[] }
  return out.items ?? []
}

export async function translateInstructions(name: string, lines: string[]): Promise<string[]> {
  const out = (await call(
    [{ text: `Terjemahkan instruksi gerakan latihan "${name}" berikut ke Bahasa Indonesia yang natural dan jelas. Pertahankan jumlah dan urutan langkah.\n\n${JSON.stringify(lines)}` }],
    { type: 'OBJECT', properties: { steps: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['steps'] },
  )) as { steps: string[] }
  return out.steps
}

export async function testGemini(): Promise<void> {
  await call([{ text: 'Balas dengan {"ok": true}' }], { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } } })
}
