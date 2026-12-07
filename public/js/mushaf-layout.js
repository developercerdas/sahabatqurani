// Aturan resmi perataan baris Mushaf Madinah 15 Baris (sesuai Quran.com)
const CENTER_ALIGNED_PAGES = new Set([1, 2]);

const CENTER_ALIGNED_PAGE_LINES = {
  255: new Set([2]),
  528: new Set([9]),
  534: new Set([6]),
  545: new Set([6]),
  586: new Set([1]),
  593: new Set([2]),
  594: new Set([5]),
  600: new Set([10]),
  602: new Set([5, 15]),
  603: new Set([10, 15]),
  604: new Set([4, 9, 14, 15]),
};

/**
 * Menentukan apakah suatu baris mushaf harus diratakan tengah
 * mengikuti pola cetakan Mushaf Madinah di Quran.com.
 */
export function isCenterAlignedMushafLine(
  pageNumber,
  lineNumber,
  { isSingleSurah = false, tokenCount = 0 } = {}
) {
  if (CENTER_ALIGNED_PAGES.has(pageNumber)) return true;
  if (CENTER_ALIGNED_PAGE_LINES[pageNumber]?.has(lineNumber)) return true;
  if (isSingleSurah && tokenCount > 0 && tokenCount <= 3) return true;
  return false;
}

/**
 * Membersihkan penanda akhir ayat karena font UthmanicHafs1Ver18 (Quran.com)
 * sudah otomatis menggambar bingkai rosela Mushaf Madinah pada angka Arab Timur.
 */
export function formatAyahEndSymbol(text = '') {
  return String(text || '').replace(/\u06DD/g, '').trim();
}

/**
 * Menyesuaikan skala huruf tiap baris mushaf agar selalu muat penuh 1 baris
 * di dalam lebar kertas tanpa terpotong pada layar ponsel.
 */
export function fitMushafLines(paperEl) {
  if (!paperEl || !paperEl.isConnected) return;
  const lines = paperEl.querySelectorAll('.mushaf-line--justified');
  for (const line of lines) {
    line.style.removeProperty('--mushaf-fit-scale');
    const available = line.clientWidth;
    const needed = line.scrollWidth;
    if (available > 0 && needed > available + 1) {
      const ratio = Math.max(0.68, Math.min(1, (available - 4) / needed));
      line.style.setProperty('--mushaf-fit-scale', ratio.toFixed(3));
    }
  }
}
