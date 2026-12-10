# FitLog

App pribadi untuk mencatat latihan, kalori, dan progres berat badan. Berbentuk PWA (bisa di-install di HP) dan jalan offline.

## Fitur

- **Makan**: database makanan Indonesia (bisa ditambah/diedit sendiri), scan barcode (Open Food Facts), foto → perkiraan kalori dengan AI Gemini (opsional), input cepat. Kategori sarapan/siang/malam/camilan, plus pelacak puasa (IF).
- **Target otomatis**: kalori dan makro dihitung dari profil (Mifflin-St Jeor + aktivitas − defisit sesuai target turun per minggu), diperbarui saat berat berubah.
- **Latihan**: catat set × repetisi × beban (atau durasi), riwayat dan PR per gerakan, ulangi sesi sebelumnya.
- **Library gerakan**: 880+ gerakan dengan gambar animasi dan instruksi (bisa diterjemahkan dengan Gemini), filter per otot, alat, dan jenis.
- **Progres**: grafik berat + rata-rata 7 hari, perkiraan tanggal capai target, kalori 14 hari, air, langkah, dan tidur.

## Keamanan & privasi

- **Semua data hanya ada di HP Anda** (IndexedDB). Tidak ada server dan tidak ada akun. Repo ini hanya berisi kode, tanpa data pribadi.
- API key Gemini disimpan di HP, tidak pernah masuk ke repo.
- Content Security Policy ketat: app hanya bisa menghubungi Gemini (saat Anda memakai fitur AI) dan Open Food Facts (saat scan barcode). Tanpa tracker, analytics, atau CDN pihak ketiga.
- Backup dienkripsi AES-GCM 256 dengan password (PBKDF2, 310.000 iterasi).
- Kunci PIN opsional.
- `noindex` + `robots.txt` agar tidak diindeks mesin pencari.

**Penting:** karena data hanya ada di HP, buat backup secara berkala (Pengaturan → Backup) dan simpan file-nya di Google Drive. Jangan commit file `.fitlog` ke repo.

## Deploy ke GitHub Pages

1. Push repo ini ke GitHub (branch `main`).
2. Di GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Setiap push ke `main` akan otomatis build dan deploy. URL: `https://<username>.github.io/<nama-repo>/`.
4. Buka URL di Chrome Android → menu ⋮ → **Install app / Tambahkan ke layar utama**.

## Pengembangan lokal

```bash
npm install
npm run dev      # server pengembangan
npm run build    # build produksi ke dist/
```

## Sumber data

- Gerakan: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (domain publik). Gambar dikompres ke WebP dan disajikan dari app sendiri.
- Makanan awal: perkiraan per 100 g berdasarkan Tabel Komposisi Pangan Indonesia dan sumber umum. Silakan koreksi di app.
- Produk kemasan: [Open Food Facts](https://world.openfoodfacts.org) (ODbL).
