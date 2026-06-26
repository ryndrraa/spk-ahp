# SPK AHP Handphone Mahasiswa

Aplikasi web Sistem Pendukung Keputusan untuk memilih handphone terbaik bagi mahasiswa menggunakan metode **Analytical Hierarchy Process (AHP)**. Data awal, matriks perbandingan, rumus normalisasi, dan ranking mengikuti `SPK_AHP_HANDPHONE TERBAIK UNTUK MAHASISWA.xlsx`.

## Fitur

- CRUD kriteria dinamis dengan jenis `cost` atau `benefit`.
- Matriks perbandingan berpasangan menggunakan skala Saaty.
- Perhitungan bobot, lambda maks, CI, RI, dan CR secara otomatis.
- CRUD alternatif handphone beserta nilai seluruh kriteria.
- Normalisasi cost, benefit, dan skor langsung yang sudah dinormalisasi.
- Ranking akhir dan rincian kontribusi sesuai rumus pada workbook Excel.
- Seed awal berisi 6 kriteria dan 8 alternatif dari tabel utama workbook Excel.

## Teknologi

- Frontend: HTML, CSS, dan JavaScript tanpa framework.
- Backend: Node.js dan Express.js.
- Database: MySQL dengan driver `mysql2`.

## Menjalankan Aplikasi

1. Pastikan Node.js 18+ dan MySQL aktif.
2. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial MySQL. Laragon pada komputer ini memakai port `3307`, sedangkan instalasi MySQL standar biasanya memakai `3306`.
3. Instal dependency:

   ```powershell
   npm install
   ```

4. Buat tabel dan masukkan data awal:

   ```powershell
   npm run db:setup
   ```

5. Jalankan server:

   ```powershell
   npm run dev
   ```

6. Buka `http://localhost:3000`.

## Perhitungan

Bobot kriteria dihitung dari rata-rata baris matriks yang telah dinormalisasi. Matriks dianggap konsisten jika `CR <= 0,1`.

- Cost: `nilai minimum / nilai alternatif`
- Benefit: `nilai alternatif / nilai maksimum`
- Nilai akhir: `SUM(normalisasi x bobot)`

Seluruh kriteria benefit, termasuk skor prosesor dan skor kamera, dinormalisasi dengan `nilai / maksimum` sesuai formula pada workbook Excel. Seed menghasilkan `CR = 0,020928` dan ranking awal yang sama dengan sheet `3_Normalisasi Ranking`.

## Pengujian

```powershell
npm test
```

Pengujian memastikan bobot, CR, nilai akhir, dan urutan ranking awal sesuai workbook Excel.
