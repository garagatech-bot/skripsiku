/* ==== PENGATURAN APLIKASI ====
 * API_URL : tempel URL Web App Google Apps Script (berakhiran /exec).
 * Identitas dosen (nama, gelar, instansi, PIN) diatur dari menu ⚙ Pengaturan
 * di dasbor dosen. Nilai DOSEN di bawah hanya cadangan saat pertama dibuka.
 * Panel Pengembang: ketuk logo di halaman masuk 5x, atau buka alamat ...?dev
 */
window.LB_CONFIG = {
  // Server bawaan (Google Apps Script milik dosen utama). Server dosen lain diatur di Panel Pengembang.
  API_URL: 'https://script.google.com/macros/s/AKfycbxK_NcaCx2_sFC8SKYX1XNht-1Cn4o6TJ7rhbv1CPs5HEbTTS2sRkww9_PhWPR6jwaR/exec',
  // Hash PIN pengembang. Ganti PIN awal di Panel Pengembang → Keamanan, lalu tempel hash barunya di sini.
  DEV_PIN_HASH: '0ece2784eec73d4d46899f5f57dabb898323c67746e51f7ba10b171a7dd1c7ef',
  APP_NAME: 'SKRIPSIKU',
  TAGLINE: 'Setiap langkah adalah kemajuan',
  DOSEN: '',
  DOSEN_SINGKAT: 'Dosen'
};
