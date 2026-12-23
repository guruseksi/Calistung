const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const ID_PHONE_PATTERN = /(?:\+62|62|0)8[1-9][0-9\-\s]{6,12}/;
const NIK_PATTERN = /\b\d{16}\b/;

export function detectSensitivePii(text: string): string | null {
  if (!text) return null;
  if (EMAIL_PATTERN.test(text)) {
    return 'Terdeteksi pola alamat email. Hapus informasi pribadi anak atau kontak sebelum mengirim ke Studio Guru.';
  }
  if (ID_PHONE_PATTERN.test(text)) {
    return 'Terdeteksi pola nomor telepon. Hapus nomor telepon sebelum mengirim ke Studio Guru.';
  }
  if (NIK_PATTERN.test(text)) {
    return 'Terdeteksi deretan 16 digit angka yang menyerupai NIK. Hapus nomor identitas sebelum melanjutkan.';
  }
  return null;
}

export function generateParentGateChallenge(): { a: number; b: number; prompt: string; answer: number } {
  const a = 12 + Math.floor(Math.random() * 14); // 12..25
  const b = 3 + Math.floor(Math.random() * 4); // 3..6
  return {
    a,
    b,
    prompt: `Berapa hasil dari ${a} × ${b}?`,
    answer: a * b,
  };
}
