# Kyoutify — Situs Unduhan

Situs statis untuk mengunduh **Kyoutify**, pemutar musik lokal Android bergaya gelap minimalis.

Halaman ini dibuat dengan HTML, CSS, dan JavaScript tanpa build step. Palet, tipografi, dan bentuk antarmukanya mengikuti aplikasi: charcoal hangat, aksen sage dan pasir, Fraunces + Plus Jakarta Sans + JetBrains Mono.

## Struktur

```text
.
├── index.html
├── api/
│   └── release.js          # proxy opsional di Vercel (tanpa cache)
├── assets/
│   ├── css/style.css
│   ├── js/main.js          # mengambil rilis APK terbaru dari GitHub
│   ├── fonts/              # font yang sama dengan aplikasi
│   └── img/                # ikon, sampul, og:image
├── site.webmanifest
├── robots.txt
├── sitemap.xml
├── vercel.json
└── .nojekyll
```

## APK otomatis diperbarui

Situs **tidak perlu di-build ulang** setiap ada APK baru.

1. Workflow [`Build Kyoutify APK`](https://github.com/kyyou-ze/kyoutify-/blob/main/.github/workflows/Build-APK.yml) membangun APK dan menerbitkannya sebagai GitHub Release.
2. Di Vercel, `api/release.js` mengambil rilis terbaru **tanpa cache** agar APK baru langsung terlihat.
3. `assets/js/main.js` memakai proxy tersebut bila tersedia. Di GitHub Pages atau hosting statis lain, ia langsung memanggil GitHub Releases API.
4. Tombol unduh, versi, ukuran, tanggal, dan nama file diperbarui dari rilis terbaru yang punya aset `.apk`.
5. `localStorage` hanya dipakai sebagai fallback saat API gagal; data selalu diambil ulang saat halaman dibuka.

Kalau suatu saat repositori aplikasi berubah, ubah satu baris ini di `assets/js/main.js`:

```js
const REPO = 'kyyou-ze/kyoutify-';
```

### Alur rilis

Setiap push ke `main` (atau `workflow_dispatch`) akan menjalankan build dan membuat rilis dengan tag `build-<nomor-run>`.

```text
push ke main
   └─ GitHub Actions build APK
        ├─ upload artifact
        └─ publish Release  ──►  situs mengambil /releases terbaru
```

Jika belum ada rilis berisi APK, tombol unduh diarahkan ke halaman Releases agar tetap bisa diakses manual.

## Menjalankan lokal

Karena memakai `fetch` ke GitHub API, jalankan lewat server lokal (bukan `file://`):

```bash
npx serve .
# atau
python3 -m http.server 8080
```

Buka `http://localhost:8080`.

## Deploy

Repositori ini bisa dipasang di root domain, subdomain, atau path seperti `domain.com/kyoutify/` tanpa mengubah kode. Semua aset memakai path relatif, dan canonical/OG otomatis mengikuti domain yang sedang dipakai.

### Vercel (disarankan)

1. Import repositori `kyyou-ze/kyoutify-web` di Vercel.
2. Framework preset: **Other**. Build command boleh kosong, output directory `.` (root).
3. Tidak perlu environment variable. Kalau ingin kuota GitHub API lebih lega, tambahkan `GITHUB_TOKEN` (token read-only tanpa scope khusus untuk repo publik) dan opsional `KYOUTIFY_REPO` bila nama repo berubah.
4. Hubungkan domain/subdomain. `vercel.json` sudah mengatur trailing slash, cache `no-store`, dan header keamanan dasar.
5. Untuk domain bersama, arahkan path `/kyoutify` ke project ini atau pakai subdomain `kyoutify.domain.com`. Keduanya didukung.

`api/release.js` otomatis aktif di Vercel. Di hosting statis biasa, file itu diabaikan dan situs tetap jalan lewat GitHub API.

### GitHub Pages (opsional)

Repositori ini juga sudah pernah disiapkan untuk **GitHub Pages** dari branch `main`, folder `/` (root). Aktifkan di **Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)** bila ingin mirror.

### Backend bot (`bot.goyomi.my.id`)

`bot.goyomi.my.id` adalah backend HTTP API untuk bot/agribot, **bukan** hosting file statis. Jangan mengarahkan path situs Kyoutify ke hostname itu.

Kalau ingin API rilis Kyoutify dilayani backend sendiri, tambahkan endpoint proxy di backend bot (mis. `GET /api/kyoutify/release`) lalu arahkan `PROXY_API` di `assets/js/main.js` ke URL absolut endpoint tersebut. Tanpa itu, Vercel tetap memakai `api/release.js` bawaan dan situs tidak butuh backend sama sekali.

Untuk hosting statis selain Vercel, cukup pakai static file server biasa (mis. `npx serve .`) dan pastikan URL berakhir dengan `/`.

## Catatan

- APK saat ini adalah **debug build** dari CI. Signature dapat berubah jika `DEBUG_KEYSTORE_B64` belum diatur; dalam kondisi itu pembaruan mungkin perlu memasang ulang aplikasi.
- Tombol unduh mengarah langsung ke aset rilis GitHub, sehingga bandwidth APK tidak membebani GitHub Pages.
- Tidak ada analytics, cookie, atau pelacakan.
