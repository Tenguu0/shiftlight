# DEPLOY — langkah Zulfan (dari HP, ±10 menit)

Deadline submit: **Selasa 15 Des 2026, 14:59 WIB**. Jangan deploy ulang
(production) setelah deadline sampai pemenang diumumkan 18 Des.

## 1. Buat / login akun Netlify (gratis)
1. Buka https://app.netlify.com/signup — daftar pakai GitHub (Tenguu0) biar sekalian nyambung.
2. Pilih plan **Free** (credit-based). Tidak perlu kartu.

## 2. Deploy Shiftlight — jalur GitHub (disarankan)
Jalur ini yang membuat Netlify otomatis: install `@netlify/database` →
provision database → jalankan migration (tabel + 9 entri contoh) → deploy.

1. Kode ada di folder ini (`~/workspace/hackathons/netlify-unwrapped/`).
   Minta Tsunade push ke repo GitHub baru, mis. `shiftlight` (atau upload
   `shiftlight-source.zip` ke repo baru lewat github.com dari HP:
   New repository → uploading an existing file → pilih zip-nya… GitHub tidak
   mengekstrak zip, jadi lebih enak Tsunade yang push; tap persetujuanmu saja).
2. Di Netlify: **Add new project → Import an existing project → GitHub** →
   pilih repo `shiftlight`.
3. Build settings: biarkan kosong/default — `netlify.toml` sudah mengatur
   publish `public/` + functions. Klik **Deploy**.
4. Tunggu ±1–2 menit sampai status **Published**. Catat URL situsnya
   (mis. `https://shiftlight-xxxx.netlify.app`). Boleh ganti nama di
   **Site configuration → Change site name** jadi `shiftlight` bila tersedia.

## 3. Verifikasi live (wajib sebelum submit)
1. Buka URL situs dari HP. Badge kanan atas harus bertuliskan
   **“● Live · Netlify Database”** (hijau). Kalau tertulis “Demo”, database
   belum ter-provision — kabari Tsunade, jangan submit dulu.
2. Board harus berisi 9 entri berlabel *sample*.
3. Tambah 1 entri asli (mis. handover shift-mu), lalu refresh halaman —
   entri harus tetap ada. Itu bukti database jalan.
4. Screenshot halaman utama (buat field screenshot di form submit bila diminta).

## 4. Submit di https://www.netlify.com/unwrapped/submit
Isi persis seperti ini (copy-paste):

- **App name:** `Shiftlight`
- **Describe your app in one line:**
  `The handover log for people who keep the lights on — handovers, wins, watch-outs and lessons, turned into a morning briefing.`
- **Theme:** Work tools (Track 2)
- **Netlify primitive used:** Netlify Database
- **Live site URL:** URL dari langkah 2.4
- **Netlify team:** slug team-mu — lihat URL dashboard `app.netlify.com/teams/<slug-ini>`
- **Test username / password:** kosongkan (tidak ada login)
- **Teammate:** kosongkan (solo)
- **How does your app use the primitive?**
  `Netlify Database is the product: every handover, win, watch-out and lesson is a row in a Postgres entries table created by a migration in netlify/database/migrations/. A Netlify Function queries it with @netlify/database (getDatabase/db.sql) for the shared board, search and type filters, SQL GROUP BY pattern stats (counts, top tags, average shift energy), and the auto-composed morning briefing. Ownership works without accounts: the browser holds a random token and only its SHA-256 hash is stored, so authors can delete only their own entries. Remove the database and there is no board, no briefing, no patterns.`
- Centang konfirmasi eligibility (18+, setuju rules) → **Submit**.

## 5. Setelah submit
- Situs tetap online & gratis sampai minimal 31 Des 2026.
- **JANGAN publish production deploy baru** setelah 15 Des 14:59 WIB sampai
  pemenang diumumkan (18 Des livestream) — aturan resmi.
- Kabari Tsunade URL live + screenshot konfirmasi submit.
