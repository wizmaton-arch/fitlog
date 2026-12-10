import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window { BarcodeDetector?: new (opts?: { formats: string[] }) => { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> } }
}

export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [err, setErr] = useState('')
  const [manual, setManual] = useState('')
  const supported = typeof window !== 'undefined' && !!window.BarcodeDetector

  useEffect(() => {
    if (!supported) return
    let stream: MediaStream | null = null
    let timer: number | undefined
    let stopped = false
    const detector = new window.BarcodeDetector!({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] })
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const v = video.current!
        v.srcObject = s
        await v.play()
        const tick = async () => {
          if (stopped) return
          try {
            const codes = await detector.detect(v)
            if (codes[0]?.rawValue) {
              navigator.vibrate?.(60)
              onCode(codes[0].rawValue)
              return
            }
          } catch { /* frame belum siap */ }
          timer = window.setTimeout(tick, 250)
        }
        tick()
      })
      .catch(() => setErr('Tidak bisa mengakses kamera. Izinkan akses kamera untuk situs ini, atau ketik barcode di bawah.'))
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [supported, onCode])

  return (
    <div className="stack">
      {supported ? <video ref={video} className="scanner" muted playsInline /> : <div className="banner warn">Browser ini tidak mendukung scan barcode. Gunakan Chrome di Android, atau ketik barcode di bawah.</div>}
      {err && <div className="error">{err}</div>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) onCode(manual.trim()) }}>
        <input inputMode="numeric" placeholder="Ketik nomor barcode" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} />
        <button>Cari</button>
      </form>
    </div>
  )
}
