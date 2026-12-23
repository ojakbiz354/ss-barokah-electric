# SS Barokah Electrical Enterprise — Web App (Vercel Ready)

Laman web rasmi **SS Barokah Electrical Enterprise** untuk perkhidmatan:
- **Electrical Works** (Lampu, Kipas, Plug Point, Wiring, DB Box/Trip, Water Heater & Ujian Earthing)
- **Aircond — Service & Install**
- **Construction & Renovation**
- Liputan: **Seluruh Klang Valley** · Setiap hari **8 pagi – 10 malam** · WhatsApp **012-575 3177**

Termasuk **Portal Admin (`#admin`)** terbina untuk jana & cetak Sebut Harga (Quotation) / Invois A4, kongsi ringkasan ke WhatsApp, dan kemas kini galeri kerja serta ulasan pelanggan.

---

## Cara Daftar & Deploy Atas Akaun Pelanggan Sendiri (Vercel — Percuma)

### Kaedah 1: Guna GitHub + Vercel (Paling Disyorkan — Senang Kemas Kini)
1. **Daftar akaun GitHub** menggunakan **emel pelanggan sendiri** di https://github.com/signup.
2. Cipta repositori baharu (contoh: `ss-barokah-electric`) dan muat naik semua fail dalam folder ini (`index.html`, `styles.css`, `app.js`, `config.js`, `vercel.json`, dan folder `images/`).
3. **Daftar akaun Vercel** di https://vercel.com/signup menggunakan pilihan **Continue with GitHub** (akaun GitHub pelanggan tadi).
4. Tekan **Add New → Project**, pilih repositori `ss-barokah-electric`, dan tekan **Deploy** (Framework Preset: **Other** — tiada tetapan build diperlukan).
5. Siap! Laman web akan terus hidup di URL seperti `https://ss-barokah-electric.vercel.app` (atau nama projek yang dipilih) **100% di bawah akaun milik pelanggan**.
6. *(Pilihan)* Jika pelanggan ada domain sendiri (contoh `ssbarokahelectric.com`), pergi ke **Project Settings → Domains** di Vercel dan tambah domain tersebut.

### Kaedah 2: Deploy Terus Guna Vercel CLI (Tanpa GitHub)
Jika pelanggan mahu daftar Vercel guna emel sahaja:
```bash
npx vercel login
# Log masuk guna emel pelanggan
npx vercel --prod
```

---

## Cara Ubah Maklumat / Gambar Kerja
- **Cara Pantas (Kod):** Edit fail `config.js` dan gantikan fail gambar di dalam folder `images/`.
- **Portal Admin:** Buka pautan **`Portal Admin`** di bahagian bawah laman web (atau tambah `#admin` di hujung URL).
  - Log masuk lalai: Email `admin@ssbarokah.com` · Password `admin123` *(boleh tukar kata laluan di tab **Profil & WhatsApp**)*.
  - Kemas kini nombor akaun bank syarikat di tab **Profil & WhatsApp** supaya terpapar secara automatik pada setiap Sebut Harga & Invois A4.
