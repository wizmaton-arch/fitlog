// Enkripsi backup & hash PIN memakai Web Crypto (PBKDF2-SHA256 + AES-GCM 256).
const enc = new TextEncoder()
const dec = new TextDecoder()
const ITER = 310_000

function toB64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

async function baseKey(password: string) {
  return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey', 'deriveBits'])
}
async function aesKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations = ITER) {
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    await baseKey(password),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptJSON(data: unknown, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await aesKey(password, salt)
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data))))
  return JSON.stringify({ app: 'fitlog', v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: toB64(salt), iv: toB64(iv), data: toB64(ct) })
}

export async function decryptJSON<T>(text: string, password: string): Promise<T> {
  let file: { app?: string; iter?: number; salt: string; iv: string; data: string }
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('File bukan backup FitLog.')
  }
  if (file.app !== 'fitlog') throw new Error('File bukan backup FitLog.')
  const key = await aesKey(password, fromB64(file.salt), file.iter ?? ITER)
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(file.iv) }, key, fromB64(file.data))
    return JSON.parse(dec.decode(pt)) as T
  } catch {
    throw new Error('Password salah atau file rusak.')
  }
}

export function randomSalt(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(16)))
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromB64(salt), iterations: ITER, hash: 'SHA-256' },
    await baseKey(pin),
    256,
  )
  return toB64(new Uint8Array(bits))
}
