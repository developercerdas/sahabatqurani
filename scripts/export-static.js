import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openQuranDb } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const DATA_STATIC_DIR = path.join(DIST_DIR, 'data-static');
const IS_ANDROID_BUNDLE = process.argv.includes('--android');

const pad3 = (n) => String(n).padStart(3, '0');

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function run() {
  console.log('Membangun bundle statis offline di dist/ ...');
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  copyDirRecursive(PUBLIC_DIR, DIST_DIR);
  fs.mkdirSync(DATA_STATIC_DIR, { recursive: true });

  const db = openQuranDb();
  const surahs = db.prepare('SELECT * FROM surahs ORDER BY id ASC').all();
  const surahsMap = new Map(surahs.map((s) => [s.id, s]));

  const allPages = db.prepare('SELECT * FROM pages ORDER BY page_number ASC').all();
  const pageJuzMap = {};
  const pagePojokMap = {};
  const juzIndex = {};

  for (let juz = 1; juz <= 30; juz++) {
    const pagesInJuz = allPages.filter((p) => p.juz_number === juz);
    const surahIdSet = new Set();

    const pageSummaries = pagesInJuz.map((p, index) => {
      pageJuzMap[p.page_number] = juz;
      pagePojokMap[p.page_number] = {
        juz_number: juz,
        pojok_number: index + 1,
        pojok_total: pagesInJuz.length,
      };
      const ids = JSON.parse(p.surah_ids);
      for (const id of ids) surahIdSet.add(id);
      const surahDetails = ids.map((id) => surahsMap.get(id)).filter(Boolean);
      const primary = surahsMap.get(p.primary_surah_id) || surahDetails[0] || null;

      return {
        level_index: index + 1,
        pojok_number: index + 1,
        pojok_total: pagesInJuz.length,
        page_number: p.page_number,
        juz_number: p.juz_number,
        verse_range: p.verse_range,
        surah_ids: ids,
        primary_surah: primary
          ? {
              id: primary.id,
              name_simple: primary.name_simple,
              name_arabic: primary.name_arabic,
              name_indonesian: primary.name_indonesian,
            }
          : null,
        surah_names: surahDetails.map((s) => s.name_simple).join(' · '),
      };
    });

    const surahIds = [...surahIdSet].sort((a, b) => a - b);
    const firstSurah = surahsMap.get(surahIds[0]);
    const lastSurah = surahsMap.get(surahIds[surahIds.length - 1]);
    const subtitle =
      firstSurah && lastSurah
        ? firstSurah.id === lastSurah.id
          ? firstSurah.name_simple
          : `${firstSurah.name_simple} – ${lastSurah.name_simple}`
        : '';

    juzIndex[juz] = {
      juz_number: juz,
      subtitle,
      total_pages: pagesInJuz.length,
      surah_ids: surahIds,
      pages: pageSummaries,
    };
  }

  const enrichedSurahs = surahs.map((s) => {
    const startPm = pagePojokMap[s.page_start] || { juz_number: 1, pojok_number: 1, pojok_total: 21 };
    const endPm = pagePojokMap[s.page_end] || startPm;
    return {
      ...s,
      juz_start: startPm.juz_number,
      pojok_start: startPm.pojok_number,
      pojok_end: endPm.pojok_number,
      pojok_total: startPm.pojok_total,
    };
  });

  fs.writeFileSync(path.join(DATA_STATIC_DIR, 'surahs.json'), JSON.stringify(enrichedSurahs));
  fs.writeFileSync(path.join(DATA_STATIC_DIR, 'juz-index.json'), JSON.stringify(juzIndex));
  fs.writeFileSync(path.join(DATA_STATIC_DIR, 'page-juz-map.json'), JSON.stringify(pageJuzMap));

  // Export page details grouped by Juz (30 files)
  const getWordsStmt = db.prepare(`
    SELECT w.*, v.chapter_id, v.verse_number, v.translation_id
    FROM words w
    JOIN verses v ON v.verse_key = w.verse_key
    WHERE w.page_number = ?
    ORDER BY w.line_number ASC, v.chapter_id ASC, v.verse_number ASC, w.position ASC
  `);
  const getVersesStmt = db.prepare(`
    SELECT DISTINCT v.verse_key, v.chapter_id, v.verse_number, v.juz_number, v.translation_id
    FROM verses v
    JOIN words w ON w.verse_key = v.verse_key
    WHERE w.page_number = ?
    ORDER BY v.chapter_id ASC, v.verse_number ASC
  `);
  const fullVerseWordsStmt = db.prepare(
    "SELECT text_uthmani FROM words WHERE verse_key = ? AND char_type = 'word' ORDER BY position ASC"
  );
  const getDistractorsStmt = db.prepare(`
    SELECT v.verse_key, v.chapter_id, v.verse_number, v.translation_id
    FROM verses v
    WHERE v.juz_number = ? AND v.page_number != ?
    LIMIT 6
  `);

  for (let juz = 1; juz <= 30; juz++) {
    const pagesInJuz = allPages.filter((p) => p.juz_number === juz);
    const juzBundle = {};

    for (const p of pagesInJuz) {
      const surahIds = JSON.parse(p.surah_ids);
      const pageSurahs = surahIds.map((id) => surahsMap.get(id)).filter(Boolean);
      const primarySurah = surahsMap.get(p.primary_surah_id) || pageSurahs[0] || null;
      const wordRows = getWordsStmt.all(p.page_number);
      const verseRows = getVersesStmt.all(p.page_number);

      const lineMap = new Map();
      for (const w of wordRows) {
        if (!lineMap.has(w.line_number)) lineMap.set(w.line_number, []);
        lineMap.get(w.line_number).push({
          verse_key: w.verse_key,
          chapter_id: w.chapter_id,
          verse_number: w.verse_number,
          position: w.position,
          char_type: w.char_type,
          text_uthmani: w.text_uthmani,
          audio_url: w.audio_url || null,
        });
      }

      const lines = [...lineMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([lineNumber, tokens]) => ({ line_number: lineNumber, tokens }));

      const verses = verseRows.map((v) => ({
        verse_key: v.verse_key,
        chapter_id: v.chapter_id,
        verse_number: v.verse_number,
        surah_name: surahsMap.get(v.chapter_id)?.name_simple || '',
        surah_arabic: surahsMap.get(v.chapter_id)?.name_arabic || '',
        bismillah_pre: Boolean(surahsMap.get(v.chapter_id)?.bismillah_pre),
        text_uthmani: fullVerseWordsStmt.all(v.verse_key).map((w) => w.text_uthmani).join(' '),
        translation_id: v.translation_id,
        audio_url: `https://verses.quran.com/Alafasy/mp3/${pad3(v.chapter_id)}${pad3(v.verse_number)}.mp3`,
      }));

      const distractors = getDistractorsStmt.all(p.juz_number, p.page_number).map((v) => ({
        verse_key: v.verse_key,
        chapter_id: v.chapter_id,
        verse_number: v.verse_number,
        surah_name: surahsMap.get(v.chapter_id)?.name_simple || '',
        text_uthmani: fullVerseWordsStmt.all(v.verse_key).map((w) => w.text_uthmani).join(' '),
        translation_id: v.translation_id,
      }));

      const pojokInfo = pagePojokMap[p.page_number] || {
        juz_number: p.juz_number,
        pojok_number: 1,
        pojok_total: pagesInJuz.length,
      };

      juzBundle[p.page_number] = {
        page_number: p.page_number,
        juz_number: p.juz_number,
        pojok_number: pojokInfo.pojok_number,
        pojok_total: pojokInfo.pojok_total,
        verse_range: p.verse_range,
        primary_surah: primarySurah,
        surahs: pageSurahs,
        lines,
        verses,
        distractors,
        prev_page: p.page_number > 1 ? p.page_number - 1 : null,
        next_page: p.page_number < 604 ? p.page_number + 1 : null,
      };
    }

    fs.writeFileSync(
      path.join(DATA_STATIC_DIR, `juz-${juz}.json`),
      JSON.stringify(juzBundle)
    );
  }

  // Cache-bust main entry CSS/JS on dist/index.html so GitHub Pages CDN never serves stale JS/CSS
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(distIndexPath)) {
    const buildTag = String(Date.now());
    let indexHtml = fs.readFileSync(distIndexPath, 'utf8');
    indexHtml = indexHtml
      .replace(/href="css\/style\.css(?:\?v=[^"]*)?"/g, `href="css/style.css?v=${buildTag}"`)
      .replace(/src="js\/app\.js(?:\?v=[^"]*)?"/g, `src="js/app.js?v=${buildTag}"`);
    fs.writeFileSync(distIndexPath, indexHtml, 'utf8');
  }

  // Untuk bundle Play Store (--android), hapus aset QRIS & halaman dukungan dari bundle APK/AAB
  // agar APK 100% bersih untuk akun Non-Trader; halaman dukungan tetap tersedia terpisah di website.
  if (IS_ANDROID_BUNDLE) {
    const qrisAssetPath = path.join(DIST_DIR, 'assets', 'qris-dukungan.jpg');
    if (fs.existsSync(qrisAssetPath)) {
      fs.rmSync(qrisAssetPath, { force: true });
    }
    const dukunganPagePath = path.join(DIST_DIR, 'dukungan.html');
    if (fs.existsSync(dukunganPagePath)) {
      fs.rmSync(dukunganPagePath, { force: true });
    }
    const distLandingPath = path.join(DIST_DIR, 'landing.html');
    if (fs.existsSync(distLandingPath)) {
      const landingHtml = fs.readFileSync(distLandingPath, 'utf8');
      const cleanedLanding = landingHtml.replace(
        /\s*<!--\s*WEB_ONLY_SEDEKAH_START\s*-->[\s\S]*?<!--\s*WEB_ONLY_SEDEKAH_END\s*-->\s*/g,
        '\n'
      );
      fs.writeFileSync(distLandingPath, cleanedLanding, 'utf8');
    }
    console.log('Mode Play Store (--android): QRIS & halaman dukungan dikeluarkan dari bundle APK/AAB.');
  }

  db.close();
  console.log('Selesai! Bundle statis siap di D:\\APLIKASI\\alquran-play\\dist');
}

run();
