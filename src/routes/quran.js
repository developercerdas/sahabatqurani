import { Router } from 'express';

const pad3 = (n) => String(n).padStart(3, '0');
const VALID_MODES = new Set(['ayat', 'arti', 'sambung', 'baca']);

export function createQuranRouter(quranDb, appDb) {
  const router = Router();

  const getSurahsMap = () => {
    const rows = quranDb.prepare('SELECT * FROM surahs ORDER BY id ASC').all();
    const map = new Map();
    for (const r of rows) map.set(r.id, r);
    return map;
  };

  const getPagePojokMap = () => {
    const allPages = quranDb
      .prepare('SELECT page_number, juz_number FROM pages ORDER BY page_number ASC')
      .all();
    const byJuz = new Map();
    for (const p of allPages) {
      if (!byJuz.has(p.juz_number)) byJuz.set(p.juz_number, []);
      byJuz.get(p.juz_number).push(p.page_number);
    }
    const map = new Map();
    for (const [juz, arr] of byJuz.entries()) {
      arr.forEach((pg, idx) => {
        map.set(pg, { juz_number: juz, pojok_number: idx + 1, pojok_total: arr.length });
      });
    }
    return map;
  };

  // GET /api/surahs
  router.get('/surahs', (_req, res) => {
    const pojokMap = getPagePojokMap();
    const surahs = quranDb
      .prepare('SELECT * FROM surahs ORDER BY id ASC')
      .all()
      .map((s) => {
        const pm = pojokMap.get(s.page_start) || { juz_number: 1, pojok_number: 1, pojok_total: 21 };
        const endPm = pojokMap.get(s.page_end) || pm;
        return {
          ...s,
          juz_start: pm.juz_number,
          pojok_start: pm.pojok_number,
          pojok_end: endPm.pojok_number,
          pojok_total: pm.pojok_total,
        };
      });
    res.json({ surahs });
  });

  // GET /api/juz?profileId=1&mode=ayat&level=1
  router.get('/juz', (req, res) => {
    const profileId = Number(req.query.profileId) || 1;
    const mode = VALID_MODES.has(req.query.mode) ? req.query.mode : 'ayat';
    const level = Number(req.query.level) === 2 ? 2 : 1;

    const surahsMap = getSurahsMap();
    const pageRows = quranDb
      .prepare('SELECT page_number, juz_number, surah_ids, primary_surah_id FROM pages ORDER BY page_number ASC')
      .all();

    const progressRows = appDb
      .prepare('SELECT page_number, stars FROM progress WHERE profile_id = ? AND mode = ? AND level = ?')
      .all(profileId, mode, level);
    const progressMap = new Map(progressRows.map((r) => [r.page_number, r.stars]));

    const juzList = [];
    for (let juz = 1; juz <= 30; juz++) {
      const pagesInJuz = pageRows.filter((p) => p.juz_number === juz);
      const surahIdSet = new Set();
      let completedCount = 0;
      let totalStars = 0;

      for (const p of pagesInJuz) {
        const ids = JSON.parse(p.surah_ids);
        for (const id of ids) surahIdSet.add(id);
        const st = progressMap.get(p.page_number);
        if (st) {
          completedCount++;
          totalStars += st;
        }
      }

      const surahIds = [...surahIdSet].sort((a, b) => a - b);
      const firstSurah = surahsMap.get(surahIds[0]);
      const lastSurah = surahsMap.get(surahIds[surahIds.length - 1]);
      const subtitle =
        firstSurah && lastSurah
          ? firstSurah.id === lastSurah.id
            ? firstSurah.name_simple
            : `${firstSurah.name_simple} – ${lastSurah.name_simple}`
          : 'Belum disinkronkan';

      juzList.push({
        juz_number: juz,
        subtitle,
        total_pages: pagesInJuz.length,
        completed_pages: completedCount,
        stars: totalStars,
        available: pagesInJuz.length > 0,
      });
    }

    res.json({ juz: juzList });
  });

  // GET /api/juz/:juzNumber/pages?profileId=1&mode=ayat&level=1
  router.get('/juz/:juzNumber/pages', (req, res) => {
    const juzNumber = Number(req.params.juzNumber);
    if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) {
      return res.status(400).json({ error: 'Nomor Juz harus antara 1 sampai 30' });
    }

    const profileId = Number(req.query.profileId) || 1;
    const mode = VALID_MODES.has(req.query.mode) ? req.query.mode : 'ayat';
    const level = Number(req.query.level) === 2 ? 2 : 1;

    const surahsMap = getSurahsMap();
    const pojokMap = getPagePojokMap();
    const pages = quranDb
      .prepare('SELECT * FROM pages WHERE juz_number = ? ORDER BY page_number ASC')
      .all(juzNumber);

    const progressRows = appDb
      .prepare('SELECT page_number, stars, mistakes, hints_used FROM progress WHERE profile_id = ? AND mode = ? AND level = ?')
      .all(profileId, mode, level);
    const progressMap = new Map(progressRows.map((r) => [r.page_number, r]));

    const juzSurahIdSet = new Set();
    const result = pages.map((p, index) => {
      const ids = JSON.parse(p.surah_ids);
      for (const sid of ids) juzSurahIdSet.add(sid);
      const surahDetails = ids.map((id) => surahsMap.get(id)).filter(Boolean);
      const primary = surahsMap.get(p.primary_surah_id) || surahDetails[0] || null;
      const prog = progressMap.get(p.page_number);

      return {
        level_index: index + 1,
        pojok_number: index + 1,
        pojok_total: pages.length,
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
        completed: Boolean(prog),
        stars: prog ? prog.stars : 0,
      };
    });

    const juzSurahs = [...juzSurahIdSet]
      .sort((a, b) => a - b)
      .map((id) => {
        const s = surahsMap.get(id);
        if (!s) return null;
        const pm = pojokMap.get(s.page_start) || {
          juz_number: juzNumber,
          pojok_number: 1,
          pojok_total: pages.length,
        };
        const endPm = pojokMap.get(s.page_end) || pm;
        return {
          ...s,
          juz_start: pm.juz_number,
          pojok_start: pm.pojok_number,
          pojok_end: endPm.pojok_number,
          pojok_total: pm.pojok_total,
        };
      })
      .filter(Boolean);

    res.json({
      juz_number: juzNumber,
      pojok_total: pages.length,
      pages: result,
      surahs: juzSurahs,
    });
  });

  // GET /api/pages/:pageNumber
  router.get('/pages/:pageNumber', (req, res) => {
    const pageNumber = Number(req.params.pageNumber);
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
      return res.status(400).json({ error: 'Nomor halaman harus antara 1 sampai 604' });
    }

    const pageInfo = quranDb
      .prepare('SELECT * FROM pages WHERE page_number = ?')
      .get(pageNumber);
    if (!pageInfo) {
      return res.status(404).json({ error: 'Data halaman belum tersedia. Jalankan sync data terlebih dahulu.' });
    }

    const surahsMap = getSurahsMap();
    const surahIds = JSON.parse(pageInfo.surah_ids);
    const surahs = surahIds.map((id) => surahsMap.get(id)).filter(Boolean);
    const primarySurah = surahsMap.get(pageInfo.primary_surah_id) || surahs[0] || null;

    const wordRows = quranDb
      .prepare(`
        SELECT w.*, v.chapter_id, v.verse_number, v.translation_id
        FROM words w
        JOIN verses v ON v.verse_key = w.verse_key
        WHERE w.page_number = ?
        ORDER BY w.line_number ASC, v.chapter_id ASC, v.verse_number ASC, w.position ASC
      `)
      .all(pageNumber);

    const verseRows = quranDb
      .prepare(`
        SELECT DISTINCT v.verse_key, v.chapter_id, v.verse_number, v.juz_number, v.translation_id
        FROM verses v
        JOIN words w ON w.verse_key = v.verse_key
        WHERE w.page_number = ?
        ORDER BY v.chapter_id ASC, v.verse_number ASC
      `)
      .all(pageNumber);

    const lineMap = new Map();
    const verseWordsMap = new Map();

    for (const w of wordRows) {
      if (!lineMap.has(w.line_number)) {
        lineMap.set(w.line_number, []);
      }
      const token = {
        id: w.id,
        verse_key: w.verse_key,
        chapter_id: w.chapter_id,
        verse_number: w.verse_number,
        position: w.position,
        char_type: w.char_type,
        text_uthmani: w.text_uthmani,
        line_number: w.line_number,
        audio_url: w.audio_url ? `https://audio.qurancdn.com/${w.audio_url}` : null,
      };
      lineMap.get(w.line_number).push(token);

      if (w.char_type === 'word') {
        if (!verseWordsMap.has(w.verse_key)) verseWordsMap.set(w.verse_key, []);
        verseWordsMap.get(w.verse_key).push(w.text_uthmani);
      }
    }

    const lines = [...lineMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([lineNumber, tokens]) => ({
        line_number: lineNumber,
        tokens,
      }));

    // Ensure full text_uthmani for verses even if verse spans pages
    const fullVerseWordsStmt = quranDb.prepare(
      "SELECT text_uthmani FROM words WHERE verse_key = ? AND char_type = 'word' ORDER BY position ASC"
    );

    const verses = verseRows.map((v) => {
      const fullWords = fullVerseWordsStmt.all(v.verse_key).map((w) => w.text_uthmani);
      return {
        verse_key: v.verse_key,
        chapter_id: v.chapter_id,
        verse_number: v.verse_number,
        surah_name: surahsMap.get(v.chapter_id)?.name_simple || '',
        surah_arabic: surahsMap.get(v.chapter_id)?.name_arabic || '',
        bismillah_pre: Boolean(surahsMap.get(v.chapter_id)?.bismillah_pre),
        text_uthmani: fullWords.join(' '),
        translation_id: v.translation_id,
        audio_url: `https://verses.quran.com/Alafasy/mp3/${pad3(v.chapter_id)}${pad3(v.verse_number)}.mp3`,
      };
    });

    // Extra distractor verses from the same Juz (used by Mode Sambung Ayat when page has few verses)
    const distractorRows = quranDb
      .prepare(`
        SELECT v.verse_key, v.chapter_id, v.verse_number, v.translation_id
        FROM verses v
        WHERE v.juz_number = ? AND v.page_number != ?
        ORDER BY RANDOM()
        LIMIT 8
      `)
      .all(pageInfo.juz_number, pageNumber);

    const distractors = distractorRows.map((v) => ({
      verse_key: v.verse_key,
      chapter_id: v.chapter_id,
      verse_number: v.verse_number,
      surah_name: surahsMap.get(v.chapter_id)?.name_simple || '',
      text_uthmani: fullVerseWordsStmt.all(v.verse_key).map((w) => w.text_uthmani).join(' '),
      translation_id: v.translation_id,
    }));

    const prevPageRow = quranDb
      .prepare('SELECT page_number FROM pages WHERE page_number < ? ORDER BY page_number DESC LIMIT 1')
      .get(pageNumber);
    const nextPageRow = quranDb
      .prepare('SELECT page_number FROM pages WHERE page_number > ? ORDER BY page_number ASC LIMIT 1')
      .get(pageNumber);

    const pojokMeta = getPagePojokMap().get(pageNumber) || {
      juz_number: pageInfo.juz_number,
      pojok_number: 1,
      pojok_total: 20,
    };

    const requestedSurahId = Number(req.query.surahId);
    const targetSurah =
      Number.isInteger(requestedSurahId) && requestedSurahId >= 1 && requestedSurahId <= 114
        ? surahsMap.get(requestedSurahId)
        : null;

    if (targetSurah) {
      const filteredVerses = verses.filter((v) => v.chapter_id === targetSurah.id);
      const filteredLines = lines
        .map((line) => ({
          ...line,
          tokens: line.tokens.filter((t) => t.chapter_id === targetSurah.id),
        }))
        .filter((line) => line.tokens.length > 0);

      const totalParts = Math.max(1, targetSurah.page_end - targetSurah.page_start + 1);
      const currentPart = Math.max(1, Math.min(totalParts, pageNumber - targetSurah.page_start + 1));

      return res.json({
        page_number: pageNumber,
        juz_number: pageInfo.juz_number,
        pojok_number: pojokMeta.pojok_number,
        pojok_total: pojokMeta.pojok_total,
        verse_range: filteredVerses.length
          ? `${filteredVerses[0].verse_key} - ${filteredVerses[filteredVerses.length - 1].verse_key}`
          : pageInfo.verse_range,
        primary_surah: targetSurah,
        active_surah_id: targetSurah.id,
        surah_part: currentPart,
        surah_parts_total: totalParts,
        surahs: [targetSurah],
        lines: filteredLines,
        verses: filteredVerses,
        distractors,
        prev_page: pageNumber > targetSurah.page_start ? pageNumber - 1 : null,
        next_page: pageNumber < targetSurah.page_end ? pageNumber + 1 : null,
      });
    }

    res.json({
      page_number: pageNumber,
      juz_number: pageInfo.juz_number,
      pojok_number: pojokMeta.pojok_number,
      pojok_total: pojokMeta.pojok_total,
      verse_range: pageInfo.verse_range,
      primary_surah: primarySurah,
      surahs,
      lines,
      verses,
      distractors,
      prev_page: prevPageRow?.page_number || null,
      next_page: nextPageRow?.page_number || null,
    });
  });

  // GET /api/juz/:juzNumber/verses — untuk kuis acak Muroja'ah per Juz / Surah / Pojok
  router.get('/juz/:juzNumber/verses', (req, res) => {
    const juzNumber = Number(req.params.juzNumber);
    if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) {
      return res.status(400).json({ error: 'Juz harus antara 1 sampai 30' });
    }

    const pages = quranDb
      .prepare('SELECT page_number FROM pages WHERE juz_number = ? ORDER BY page_number ASC')
      .all(juzNumber);
    if (!pages.length) {
      return res.json({ juz_number: juzNumber, verses: [] });
    }

    const minPage = pages[0].page_number;
    const maxPage = pages[pages.length - 1].page_number;
    const pojokMap = getPagePojokMap();
    const surahsMap = getSurahsMap();

    const verseRows = quranDb
      .prepare(`
        SELECT DISTINCT v.verse_key, v.chapter_id, v.verse_number, v.page_number, v.translation_id
        FROM verses v
        JOIN words w ON w.verse_key = v.verse_key
        WHERE w.page_number BETWEEN ? AND ?
        ORDER BY v.chapter_id ASC, v.verse_number ASC
      `)
      .all(minPage, maxPage);

    const wordRows = quranDb
      .prepare(`
        SELECT w.verse_key, w.text_uthmani
        FROM words w
        JOIN verses v ON v.verse_key = w.verse_key
        WHERE w.char_type = 'word' AND v.verse_key IN (
          SELECT DISTINCT w2.verse_key FROM words w2 WHERE w2.page_number BETWEEN ? AND ?
        )
        ORDER BY v.chapter_id ASC, v.verse_number ASC, w.position ASC
      `)
      .all(minPage, maxPage);

    const wordsByKey = new Map();
    for (const w of wordRows) {
      if (!wordsByKey.has(w.verse_key)) wordsByKey.set(w.verse_key, []);
      wordsByKey.get(w.verse_key).push(w.text_uthmani);
    }

    const verses = verseRows.map((v) => {
      const s = surahsMap.get(v.chapter_id);
      const pm = pojokMap.get(v.page_number) || { pojok_number: 1, pojok_total: pages.length };
      return {
        verse_key: v.verse_key,
        chapter_id: v.chapter_id,
        verse_number: v.verse_number,
        page_number: v.page_number,
        pojok_number: pm.pojok_number,
        pojok_total: pm.pojok_total,
        surah_name: s?.name_simple || '',
        surah_arabic: s?.name_arabic || '',
        text_uthmani: (wordsByKey.get(v.verse_key) || []).join(' '),
        translation_id: v.translation_id,
        audio_url: `https://verses.quran.com/Alafasy/mp3/${pad3(v.chapter_id)}${pad3(v.verse_number)}.mp3`,
      };
    });

    res.json({ juz_number: juzNumber, verses });
  });

  return router;
}
