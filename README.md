# Mushaf Cerdas · 30 Juz (Developer Cerdas)

Aplikasi edukasi menghafal & murojaah Al-Qur'an 30 Juz berbasis halaman **Mushaf Madinah (604 halaman)** oleh **Developer Cerdas | CV. Istana Barcode Computer**.

## 1. Menjalankan Server Node.js (Lokal)
```bash
npm install
npm start
```
Buka di browser:
- **Aplikasi Utama:** `http://localhost:3077`
- **Landing Page:** `http://localhost:3077/landing`

## 2. Build Versi Statis Offline (Untuk GitHub Pages & Android Capacitor)
```bash
npm run build-static
```
Hasilnya tersimpan di folder `dist/` (berisi seluruh UI + 30 file data Juz statis + penyimpanan `localStorage`).
- **GitHub Pages:** Upload/publish isi folder `dist/` (bisa langsung dites di `http://localhost:3077/?offline=1`).
- **Android APK / AAB (setelah menginstal Android Studio / JDK 17+):**
  ```bash
  npm install @capacitor/core @capacitor/cli @capacitor/android
  npx cap add android
  npx cap sync android
  npx cap open android
  ```

## 3. Sinkronisasi Ulang Data Al-Qur'an
Data 30 Juz (604 halaman Mushaf Madinah + terjemahan Indonesia Kemenag) disimpan lokal di `data/quran.sqlite`:
- Juz 30 saja (cepat): `npm run sync-juz30`
- Seluruh 30 Juz (604 halaman): `npm run sync-all`
