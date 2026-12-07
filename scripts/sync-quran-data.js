import { openQuranDb } from '../src/db.js';

const API_BASE = 'https://api.quran.com/api/v4';
const args = process.argv.slice(2);
const syncAll = args.includes('--all') || !args.some((a) => a.startsWith('--juz='));
const juzArg = args.find((a) => a.startsWith('--juz='));
const targetJuz = juzArg ? Number(juzArg.split('=')[1]) : null;

function cleanTranslation(html = '') {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

async function fetchChapterVerses(chapterId) {
  const verses = [];
  let page = 1;
  while (true) {
    const url = `${API_BASE}/verses/by_chapter/${chapterId}?words=true&word_fields=text_qpc_hafs,text_uthmani,page_number,line_number&translations=33&translation_fields=text&per_page=50&page=${page}`;
    const data = await fetchJson(url);
    if (Array.isArray(data.verses)) {
      verses.push(...data.verses);
    }
    if (!data.pagination?.next_page) break;
    page = data.pagination.next_page;
  }
  return verses;
}

async function run() {
  const db = openQuranDb();
  console.log('Mengambil daftar 114 surah...');
  const chaptersRes = await fetchJson(`${API_BASE}/chapters?language=id`);
  const chapters = chaptersRes.chapters || [];

  const insertSurah = db.prepare(`
    INSERT OR REPLACE INTO surahs
      (id, name_simple, name_arabic, name_indonesian, revelation_place, bismillah_pre, verses_count, page_start, page_end)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    for (const ch of chapters) {
      insertSurah.run(
        ch.id,
        ch.name_simple,
        ch.name_arabic,
        ch.translated_name?.name || ch.name_simple,
        ch.revelation_place || '',
        ch.bismillah_pre ? 1 : 0,
        ch.verses_count,
        ch.pages?.[0] || 1,
        ch.pages?.[1] || 1
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  console.log(`Tersimpan ${chapters.length} surah.`);

  // Determine chapters to sync
  let chapterIds = chapters.map((c) => c.id);
  if (!syncAll && targetJuz === 30) {
    chapterIds = chapterIds.filter((id) => id >= 78);
    console.log('Mode cepat: sinkronisasi Juz 30 (Surah 78-114)...');
  } else {
    console.log('Sinkronisasi penuh 30 Juz (Surah 1-114, 604 halaman Mushaf Madinah)...');
  }

  const insertVerse = db.prepare(`
    INSERT OR REPLACE INTO verses
      (verse_key, chapter_id, verse_number, page_number, juz_number, translation_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const deleteVerseWords = db.prepare('DELETE FROM words WHERE verse_key = ?');
  const insertWord = db.prepare(`
    INSERT INTO words
      (verse_key, position, char_type, text_uthmani, page_number, line_number, audio_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Fetch in batches of 6 chapters concurrently
  const CONCURRENCY = 6;
  let completed = 0;

  for (let i = 0; i < chapterIds.length; i += CONCURRENCY) {
    const batch = chapterIds.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (chId) => ({
        chId,
        verses: await fetchChapterVerses(chId),
      }))
    );

    db.exec('BEGIN');
    try {
      for (const { chId, verses } of results) {
        for (const v of verses) {
          const translation = cleanTranslation(v.translations?.[0]?.text || '');
          insertVerse.run(
            v.verse_key,
            chId,
            v.verse_number,
            v.page_number,
            v.juz_number,
            translation
          );
          deleteVerseWords.run(v.verse_key);
          for (const w of v.words || []) {
            insertWord.run(
              v.verse_key,
              w.position,
              w.char_type_name || 'word',
              w.text_qpc_hafs || w.text_uthmani || w.text || '',
              w.page_number || v.page_number,
              w.line_number || 1,
              w.audio_url || null
            );
          }
        }
        completed++;
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    process.stdout.write(`\rProgress surah: ${completed}/${chapterIds.length}`);
  }
  console.log('\nMembangun indeks halaman Mushaf Madinah...');

  // Rebuild pages table from verses/words
  const pageRows = db.prepare(`
    SELECT
      w.page_number,
      MIN(v.juz_number) AS juz_number,
      GROUP_CONCAT(DISTINCT v.chapter_id) AS surah_csv
    FROM words w
    JOIN verses v ON v.verse_key = w.verse_key
    GROUP BY w.page_number
    ORDER BY w.page_number ASC
  `).all();

  const getPageRange = db.prepare(`
    SELECT v.verse_key
    FROM verses v
    WHERE v.verse_key IN (SELECT DISTINCT verse_key FROM words WHERE page_number = ?)
    ORDER BY v.chapter_id ASC, v.verse_number ASC
  `);

  const insertPage = db.prepare(`
    INSERT OR REPLACE INTO pages (page_number, juz_number, surah_ids, primary_surah_id, verse_range)
    VALUES (?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM pages');
    for (const row of pageRows) {
      const surahIds = row.surah_csv
        .split(',')
        .map((n) => Number(n))
        .sort((a, b) => a - b);
      const keys = getPageRange.all(row.page_number).map((k) => k.verse_key);
      const verseRange = keys.length > 1 ? `${keys[0]} - ${keys[keys.length - 1]}` : (keys[0] || '');
      insertPage.run(
        row.page_number,
        row.juz_number,
        JSON.stringify(surahIds),
        surahIds[0] || 1,
        verseRange
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const stats = db.prepare('SELECT COUNT(*) AS pages FROM pages').get();
  const wordStats = db.prepare('SELECT COUNT(*) AS words FROM words').get();
  console.log(`Selesai! Tersimpan ${stats.pages} halaman Mushaf Madinah (${wordStats.words} token kata).`);
  db.close();
}

run().catch((err) => {
  console.error('Gagal sinkronisasi:', err);
  process.exit(1);
});
