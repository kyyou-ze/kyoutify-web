# Kyoutify — Situs Unduhan

Situs statis untuk mengunduh **Kyoutify**, pemutar musik lokal Android bergaya gelap minimalis.

Halaman ini dibuat dengan HTML, CSS, dan JavaScript tanpa build step. Palet, tipografi, dan bentuk antarmukanya mengikuti aplikasi: charcoal hangat, aksen sage dan pasir, Fraunces + Plus Jakarta Sans + JetBrains Mono.

## Struktur

```text
.
├── index.html
├── assets/
│   ├── css/style.css
│   ├── js/main.js          # mengambil rilis APK terbaru dari GitHub
│   ├── fonts/              # font yang sama dengan aplikasi
│   └── img/                # ikon, sampul, og:image
├── site.webmanifest
├── robots.txt
├── sitemap.xml
└── .nojekyll
```

## APK otomatis diperbarui

Situs **tidak perlu di-build ulang** setiap ada APK baru.

1. Workflow [`Build Kyoutify APK`](https://github.com/kyyou-ze/kyoutify-/blob/main/.github/workflows/Build-APK.yml) membangun APK dan menerbitkannya sebagai GitHub Release.
2. `assets/js/main.js` memanggil GitHub Releases API, mengambil rilis terbaru yang punya aset `.apk`, lalu memperbarui tombol unduh, versi, ukuran, tanggal, dan nama file.
3. Hasilnya di-cache di `localStorage` selama 10 menit agar tidak kena rate limit GitHub.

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

Repositori ini disiapkan untuk **GitHub Pages** dari branch `main`, folder `/` (root). Setiap push ke `main` langsung memperbarui situs.

Aktifkan di **Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)** bila perlu.

## Catatan

- APK saat ini adalah **debug build** dari CI. Signature dapat berubah jika `DEBUG_KEYSTORE_B64` belum diatur; dalam kondisi itu pembaruan mungkin perlu memasang ulang aplikasi.
- Tombol unduh mengarah langsung ke aset rilis GitHub, sehingga bandwidth APK tidak membebani GitHub Pages.
- Tidak ada analytics, cookie, atau pelacakan.
