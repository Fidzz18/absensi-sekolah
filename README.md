# Sistem Absensi Sekolah — Versi Next.js (struktur seragam dengan VERA)

Ini versi Next.js dari starter project sebelumnya, dibuat supaya strukturnya konsisten dengan project VERA kamu (App Router, `src/lib`, `.env.local`, dll).

## Struktur Folder

```
absensi-sekolah/
├── .next/                        <- Hasil build (auto-generated, sudah di-build sekali di sini)
├── database/
│   └── schema.sql                 <- Schema Supabase (sama persis dengan versi vanilla)
├── src/
│   ├── app/                       <- Routing (App Router) — tiap page.js = 1 halaman
│   │   ├── page.js                 <- Login ("/")
│   │   ├── layout.js               <- Root layout
│   │   ├── globals.css
│   │   ├── siswa/
│   │   │   ├── dashboard/page.js
│   │   │   └── scan/page.js
│   │   ├── guru/
│   │   │   ├── dashboard/page.js
│   │   │   ├── sesi/page.js        <- Generate QR rotating
│   │   │   └── rekap/page.js       <- Rekap + export Excel
│   │   ├── wali-kelas/dashboard/page.js
│   │   ├── bk/dashboard/page.js
│   │   └── kepsek/dashboard/page.js
│   ├── components/
│   │   └── TopNav.js               <- Komponen shared (nav + logout)
│   └── lib/                        <- SEMUA LOGIC ada di sini, terpisah dari JSX
│       ├── supabaseClient.js
│       ├── auth.js
│       ├── sessionGuru.js
│       ├── scanSiswa.js
│       ├── rekap.js
│       └── exportExcel.js
├── jsconfig.json                  <- Path alias @/ (sama seperti VERA)
├── next.config.mjs
├── package.json
└── .env.local                     <- Isi kredensial Supabase kamu di sini
```

## Pola Pemisahan HTML/Logic

Sama seperti versi vanilla, cuma sekarang dalam bentuk React:
- **`src/app/**/page.js`** — isinya JSX (markup) + pemanggilan fungsi dari `lib/`. Hampir tidak ada logic mentah di sini, cuma `useState`/`useEffect` buat sambungin ke UI.
- **`src/lib/*.js`** — semua fungsi murni (fetch data, validasi, kalkulasi) — sama isinya dengan versi vanilla, cuma di-import pakai `@/lib/...` bukan `<script src="...">`.

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Isi kredensial Supabase
Edit `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ....
```

### 3. Jalankan schema
Sama seperti sebelumnya — jalankan `database/schema.sql` di Supabase SQL Editor, lalu isi data awal (term aktif, kelas, mapel, user, dll — lihat urutan di README versi vanilla kalau perlu).

### 4. Jalankan development server
```bash
npm run dev
```
Buka `http://localhost:3000`

### 5. Build production (ini yang generate folder `.next`)
```bash
npm run build
npm start
```

> **Catatan:** folder `.next` itu **hasil build otomatis**, bukan sesuatu yang ditulis manual — makanya di `.gitignore` folder ini dikecualikan (jangan di-push ke GitHub). Di project ini saya sudah jalankan `npm run build` sekali supaya foldernya ada dan kamu bisa lihat hasilnya, tapi begitu kamu jalanin `npm install` + `npm run build` sendiri, folder itu bakal ke-generate ulang otomatis.

## Bedanya dengan versi vanilla HTML/JS

| | Vanilla | Next.js (ini) |
|---|---|---|
| Routing | Multi file `.html` manual | Folder-based (`app/guru/sesi/page.js` → `/guru/sesi`) |
| State | DOM manipulation manual | React state (`useState`) |
| Import | `<script type="module">` | `import ... from "@/lib/..."` |
| Build step | Tidak ada | Ada (`npm run build` → `.next/`) |
| Deploy | Static hosting apa saja | Vercel (atau Node.js server) |

Fungsi-fungsi di `src/lib/` isinya **sama persis** secara logic dengan versi vanilla (`rekap.js`, `exportExcel.js` dipindah langsung) — jadi kalau kamu udah paham versi vanilla, versi ini tinggal beda cara manggilnya aja.

## Yang Belum Dibuat

Sama seperti versi vanilla: halaman untuk **Waka Kurikulum**, **Admin/TU**, **Super Admin** belum dibuatkan — polanya tinggal ikutin struktur yang sudah ada (folder baru di `src/app/`, logic baru di `src/lib/`).
