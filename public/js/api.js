// Dual-mode API client: uses Node.js Express API when available,
// or falls back automatically to static JSON + localStorage for GitHub Pages / Capacitor Android.

const STORAGE_KEY = 'mushaf_cerdas_local_db_v1';
let modePromise = null;

const STATIC_CACHE = {
  surahs: null,
  juzIndex: null,
  pageJuzMap: null,
  juzPages: new Map(),
};

const GIFT_CARDS = [
  {
    id: 'first-step',
    title: 'Langkah Pertama',
    subtitle: 'Selesaikan 1 halaman pertama',
    icon: '🌱',
    fact: 'Tahukah kamu? Al-Qur’an terdiri dari 114 surah dan 604 halaman Mushaf Madinah.',
    wisdom: 'Sebaik-baik kalian adalah yang belajar Al-Qur’an dan mengajarkannya.',
    check: (s) => s.completedTotal >= 1,
  },
  {
    id: 'star-5',
    title: 'Penghafal Cilik',
    subtitle: 'Kumpulkan 5 bintang',
    icon: '⭐',
    fact: 'Tahukah kamu? Surah Al-Fatihah disebut Ummul Qur’an (Induk Al-Qur’an).',
    wisdom: 'Setiap huruf yang dibaca dengan tulus bernilai kebaikan berlipat.',
    check: (s) => s.totalStars >= 5,
  },
  {
    id: 'star-15',
    title: 'Bintang Murojaah',
    subtitle: 'Kumpulkan 15 bintang',
    icon: '🌟',
    fact: 'Tahukah kamu? Surah An-Naml artinya "Semut", dan Surah An-Nahl artinya "Lebah".',
    wisdom: 'Mengulang hafalan setiap hari menjaga ayat tetap terang di hati.',
    check: (s) => s.totalStars >= 15,
  },
  {
    id: 'arti-explorer',
    title: 'Paham Makna',
    subtitle: 'Selesaikan 1 halaman Susun Arti',
    icon: '📖',
    fact: 'Tahukah kamu? Surah terpendek dalam Al-Qur’an adalah Al-Kautsar (3 ayat).',
    wisdom: 'Memahami arti ayat membuat shalat dan bacaan terasa lebih hidup.',
    check: (s) => s.artiCount >= 1,
  },
  {
    id: 'sambung-hero',
    title: 'Ahli Sambung Ayat',
    subtitle: 'Selesaikan 1 halaman Sambung Ayat',
    icon: '🔗',
    fact: 'Tahukah kamu? Surah Al-Fil bercerita tentang pasukan gajah yang dilindungi Allah Ka’bah-Nya.',
    wisdom: 'Menghubungkan ayat demi ayat melatih kelancaran hafalan saat shalat.',
    check: (s) => s.sambungCount >= 1,
  },
  {
    id: 'no-shadow-hero',
    title: 'Hafalan Mandiri!',
    subtitle: 'Selesaikan 1 halaman di Tahap 2 (Kosong)',
    icon: '🏆',
    fact: 'Tahukah kamu? Wahyu pertama yang turun adalah Iqra’ (Bacalah) di Surah Al-Alaq.',
    wisdom: 'Berani mencoba tanpa bantuan bayangan melatih ingatan lebih kuat.',
    check: (s) => s.level2Count >= 1,
  },
  {
    id: 'perfectionist',
    title: 'Hafalan Sempurna',
    subtitle: 'Raih 3 bintang penuh dalam 3 halaman',
    icon: '💎',
    fact: 'Tahukah kamu? Surah Yasin sering disebut sebagai jantungnya Al-Qur’an.',
    wisdom: 'Ketelitian dalam harakat dan kata menjaga keaslian bacaan.',
    check: (s) => s.threeStarCount >= 3,
  },
  {
    id: 'juz-30-starter',
    title: 'Sahabat Juz Amma',
    subtitle: 'Selesaikan 5 halaman di Juz 30',
    icon: '🕌',
    fact: 'Tahukah kamu? Juz 30 memuat 37 surah yang paling sering dibaca saat shalat.',
    wisdom: 'Surah-surah Juz 30 adalah pintu awal yang indah menuju 30 Juz.',
    check: (s) => s.juz30Pages >= 5,
  },
  {
    id: 'star-50',
    title: 'Ksatria 50 Bintang',
    subtitle: 'Kumpulkan 50 bintang',
    icon: '👑',
    fact: 'Tahukah kamu? Surah terpanjang dalam Al-Qur’an adalah Al-Baqarah (286 ayat).',
    wisdom: 'Istiqamah sedikit demi sedikit lebih dicintai daripada sekaligus lalu berhenti.',
    check: (s) => s.totalStars >= 50,
  },
  {
    id: 'juz-30-master',
    title: 'Juara Juz 30',
    subtitle: 'Tuntaskan seluruh halaman Juz 30',
    icon: '🎖️',
    fact: 'Tahukah kamu? Tiga surah terakhir (Al-Ikhlas, Al-Falaq, An-Nas) sangat dianjurkan dibaca pagi & petang.',
    wisdom: 'MasyaAllah! Semoga cahaya Al-Qur’an selalu menemani langkahmu.',
    check: (s) => s.juz30Pages >= 23,
  },
  {
    id: 'star-100',
    title: 'Cahaya Qurani',
    subtitle: 'Kumpulkan 100 bintang',
    icon: '✨',
    fact: 'Tahukah kamu? Al-Qur’an diturunkan sebagai petunjuk dan rahmat bagi seluruh alam.',
    wisdom: 'Rumah yang sering dibacakan Al-Qur’an akan terasa lapang dan tenang.',
    check: (s) => s.totalStars >= 100,
  },
];

function getLocalDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateStr(d);
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) return parsed;
    }
  } catch {
    // ignore corrupted local storage
  }
  const initial = {
    nextId: 2,
    profiles: [
      {
        id: 1,
        name: 'Sahabat Qurani',
        avatar: '🌙',
        gender: 'laki',
        mushaf_theme: 'classic',
        bg_scene: 'default',
        last_page: 1,
        last_mode: 'ayat',
        streak_days: 0,
        last_active_date: null,
        daily_goal: 1,
        today_count: 0,
        total_points: 0,
      },
    ],
    progress: [], // { profileId, mode, level, pageNumber, stars, mistakes, hintsUsed }
  };
  saveStore(initial);
  return initial;
}

function saveStore(store) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function computeStats(store, profileId) {
  const rows = store.progress.filter((r) => r.profileId === profileId);
  let totalStars = 0;
  let artiCount = 0;
  let sambungCount = 0;
  let level2Count = 0;
  let threeStarCount = 0;
  const juz30Completed = new Set();

  for (const r of rows) {
    totalStars += r.stars;
    if (r.mode === 'arti') artiCount++;
    if (r.mode === 'sambung') sambungCount++;
    if (r.level === 2) level2Count++;
    if (r.stars === 3) threeStarCount++;
    if (r.pageNumber >= 582) juz30Completed.add(r.pageNumber);
  }

  return {
    completedTotal: rows.length,
    totalStars,
    artiCount,
    sambungCount,
    level2Count,
    threeStarCount,
    juz30Pages: juz30Completed.size,
  };
}

async function loadJson(relPath) {
  const res = await fetch(relPath);
  if (!res.ok) throw new Error(`Gagal memuat ${relPath}`);
  return res.json();
}

async function ensureStaticMeta() {
  if (!STATIC_CACHE.surahs) {
    STATIC_CACHE.surahs = await loadJson('data-static/surahs.json');
  }
  if (!STATIC_CACHE.juzIndex) {
    STATIC_CACHE.juzIndex = await loadJson('data-static/juz-index.json');
  }
  if (!STATIC_CACHE.pageJuzMap) {
    STATIC_CACHE.pageJuzMap = await loadJson('data-static/page-juz-map.json');
  }
}

async function detectBackend() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('offline') === '1' || window.location.protocol === 'file:' || window.Capacitor) {
    return 'static';
  }
  try {
    const res = await fetch('/health', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.ok) return 'node';
    }
  } catch {
    // static host (e.g. GitHub Pages)
  }
  return 'static';
}

async function staticApi(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const parsed = new URL(url, window.location.origin);
  const p = parsed.pathname;

  if (p === '/api/surahs' && method === 'GET') {
    await ensureStaticMeta();
    return { surahs: STATIC_CACHE.surahs };
  }

  if (p === '/api/juz' && method === 'GET') {
    await ensureStaticMeta();
    const profileId = Number(parsed.searchParams.get('profileId')) || 1;
    const mode = parsed.searchParams.get('mode') || 'ayat';
    const level = Number(parsed.searchParams.get('level')) === 2 ? 2 : 1;
    const store = loadStore();
    const progMap = new Map(
      store.progress
        .filter((r) => r.profileId === profileId && r.mode === mode && r.level === level)
        .map((r) => [r.pageNumber, r.stars])
    );

    const juz = [];
    for (let j = 1; j <= 30; j++) {
      const meta = STATIC_CACHE.juzIndex[j];
      let completed = 0;
      let stars = 0;
      for (const pg of meta?.pages || []) {
        const s = progMap.get(pg.page_number);
        if (s) {
          completed++;
          stars += s;
        }
      }
      juz.push({
        juz_number: j,
        subtitle: meta?.subtitle || '',
        total_pages: meta?.total_pages || 0,
        completed_pages: completed,
        stars,
        available: (meta?.total_pages || 0) > 0,
      });
    }
    return { juz };
  }

  const juzPagesMatch = p.match(/^\/api\/juz\/(\d+)\/pages$/);
  if (juzPagesMatch && method === 'GET') {
    await ensureStaticMeta();
    const juzNumber = Number(juzPagesMatch[1]);
    const profileId = Number(parsed.searchParams.get('profileId')) || 1;
    const mode = parsed.searchParams.get('mode') || 'ayat';
    const level = Number(parsed.searchParams.get('level')) === 2 ? 2 : 1;
    const store = loadStore();
    const progMap = new Map(
      store.progress
        .filter((r) => r.profileId === profileId && r.mode === mode && r.level === level)
        .map((r) => [r.pageNumber, r.stars])
    );

    const meta = STATIC_CACHE.juzIndex[juzNumber];
    const surahMap = new Map(STATIC_CACHE.surahs.map((s) => [s.id, s]));
    const pages = (meta?.pages || []).map((pg) => {
      const st = progMap.get(pg.page_number) || 0;
      return { ...pg, completed: st > 0, stars: st };
    });
    const surahIds = meta?.surah_ids || [
      ...new Set(pages.flatMap((pg) => pg.surah_ids || [])),
    ].sort((a, b) => a - b);
    const surahs = surahIds.map((id) => surahMap.get(id)).filter(Boolean);
    return { juz_number: juzNumber, pojok_total: meta?.total_pages || pages.length, pages, surahs };
  }

  const juzVersesMatch = p.match(/^\/api\/juz\/(\d+)\/verses$/);
  if (juzVersesMatch && method === 'GET') {
    await ensureStaticMeta();
    const juzNumber = Number(juzVersesMatch[1]);
    if (!STATIC_CACHE.juzPages.has(juzNumber)) {
      const bundle = await loadJson(`data-static/juz-${juzNumber}.json`);
      STATIC_CACHE.juzPages.set(juzNumber, bundle);
    }
    const bundle = STATIC_CACHE.juzPages.get(juzNumber);
    const pagesSorted = Object.values(bundle).sort((a, b) => a.page_number - b.page_number);
    const seen = new Set();
    const verses = [];
    for (const pg of pagesSorted) {
      for (const v of pg.verses || []) {
        if (seen.has(v.verse_key)) continue;
        seen.add(v.verse_key);
        verses.push({
          ...v,
          page_number: pg.page_number,
          pojok_number: pg.pojok_number || 1,
          pojok_total: pg.pojok_total || pagesSorted.length,
        });
      }
    }
    verses.sort((a, b) => a.chapter_id - b.chapter_id || a.verse_number - b.verse_number);
    return { juz_number: juzNumber, verses };
  }

  const pageMatch = p.match(/^\/api\/pages\/(\d+)$/);
  if (pageMatch && method === 'GET') {
    await ensureStaticMeta();
    const pageNumber = Number(pageMatch[1]);
    const juzNumber = STATIC_CACHE.pageJuzMap[pageNumber];
    if (!juzNumber) throw new Error('Halaman tidak ditemukan');
    if (!STATIC_CACHE.juzPages.has(juzNumber)) {
      const bundle = await loadJson(`data-static/juz-${juzNumber}.json`);
      STATIC_CACHE.juzPages.set(juzNumber, bundle);
    }
    const rawPage = STATIC_CACHE.juzPages.get(juzNumber)[pageNumber];
    const requestedSurahId = Number(parsed.searchParams.get('surahId'));
    const targetSurah =
      Number.isInteger(requestedSurahId) && requestedSurahId >= 1 && requestedSurahId <= 114
        ? STATIC_CACHE.surahs.find((s) => s.id === requestedSurahId)
        : null;

    if (!targetSurah) return rawPage;

    const filteredVerses = (rawPage.verses || []).filter((v) => v.chapter_id === targetSurah.id);
    const filteredLines = (rawPage.lines || [])
      .map((line) => ({
        ...line,
        tokens: line.tokens.filter((t) => t.chapter_id === targetSurah.id),
      }))
      .filter((line) => line.tokens.length > 0);
    const totalParts = Math.max(1, targetSurah.page_end - targetSurah.page_start + 1);
    const currentPart = Math.max(1, Math.min(totalParts, pageNumber - targetSurah.page_start + 1));

    return {
      ...rawPage,
      verse_range: filteredVerses.length
        ? `${filteredVerses[0].verse_key} - ${filteredVerses[filteredVerses.length - 1].verse_key}`
        : rawPage.verse_range,
      primary_surah: targetSurah,
      active_surah_id: targetSurah.id,
      surah_part: currentPart,
      surah_parts_total: totalParts,
      surahs: [targetSurah],
      lines: filteredLines,
      verses: filteredVerses,
      prev_page: pageNumber > targetSurah.page_start ? pageNumber - 1 : null,
      next_page: pageNumber < targetSurah.page_end ? pageNumber + 1 : null,
    };
  }

  if (p === '/api/profiles' && method === 'GET') {
    const store = loadStore();
    const today = getLocalDateStr();
    return {
      profiles: store.profiles.map((prof) => {
        const stats = computeStats(store, prof.id);
        return {
          ...prof,
          today_count: prof.last_active_date === today ? prof.today_count || 0 : 0,
          total_stars: stats.totalStars,
          total_points: prof.total_points || 0,
          completed_levels: stats.completedTotal,
        };
      }),
    };
  }

  if (p === '/api/profiles' && method === 'POST') {
    const store = loadStore();
    const name = String(body.name || '').trim().slice(0, 24);
    if (!name) throw new Error('Nama profil tidak boleh kosong');
    const created = {
      id: store.nextId++,
      name,
      avatar: String(body.avatar || '🌙'),
      gender: body.gender === 'perempuan' ? 'perempuan' : 'laki',
      mushaf_theme: 'classic',
      bg_scene: 'default',
      last_page: 1,
      last_mode: 'ayat',
      streak_days: 0,
      last_active_date: null,
      daily_goal: 1,
      today_count: 0,
      total_points: 0,
    };
    store.profiles.push(created);
    saveStore(store);
    return { profile: { ...created, total_stars: 0, total_points: 0, completed_levels: 0 } };
  }

  const prefMatch = p.match(/^\/api\/profiles\/(\d+)\/preferences$/);
  if (prefMatch && method === 'PATCH') {
    const store = loadStore();
    const id = Number(prefMatch[1]);
    const prof = store.profiles.find((x) => x.id === id);
    if (!prof) throw new Error('Profil tidak ditemukan');
    if (body.avatar) prof.avatar = body.avatar;
    if (body.gender === 'perempuan' || body.gender === 'laki') prof.gender = body.gender;
    if (body.mushafTheme) prof.mushaf_theme = body.mushafTheme;
    if (body.bgScene) prof.bg_scene = body.bgScene;
    saveStore(store);
    return {
      ok: true,
      avatar: prof.avatar,
      gender: prof.gender || 'laki',
      mushaf_theme: prof.mushaf_theme,
      bg_scene: prof.bg_scene || 'default',
    };
  }

  const delMatch = p.match(/^\/api\/profiles\/(\d+)$/);
  if (delMatch && method === 'DELETE') {
    const store = loadStore();
    if (store.profiles.length <= 1) throw new Error('Minimal harus ada 1 profil pembaca');
    const id = Number(delMatch[1]);
    store.profiles = store.profiles.filter((x) => x.id !== id);
    store.progress = store.progress.filter((x) => x.profileId !== id);
    saveStore(store);
    return { deleted: true };
  }

  if (p === '/api/activity/bookmark' && method === 'POST') {
    const store = loadStore();
    const prof = store.profiles.find((x) => x.id === Number(body.profileId));
    if (!prof) throw new Error('Profil tidak ditemukan');
    const today = getLocalDateStr();
    const yesterday = getYesterdayStr();
    if (prof.last_active_date !== today) {
      prof.today_count = 0;
      if (body.markRead) {
        prof.streak_days = prof.last_active_date === yesterday ? (prof.streak_days || 0) + 1 : 1;
      }
    } else if (body.markRead && !prof.streak_days) {
      prof.streak_days = 1;
    }
    if (body.markRead) {
      prof.today_count = (prof.today_count || 0) + 1;
      prof.last_active_date = today;
      const exists = store.progress.some(
        (r) => r.profileId === prof.id && r.mode === 'baca' && r.level === 1 && r.pageNumber === Number(body.pageNumber)
      );
      if (!exists) {
        store.progress.push({
          profileId: prof.id,
          mode: 'baca',
          level: 1,
          pageNumber: Number(body.pageNumber),
          stars: 1,
          mistakes: 0,
          hintsUsed: 0,
        });
      }
    }
    prof.last_page = Number(body.pageNumber);
    prof.last_mode = body.mode || 'ayat';
    saveStore(store);
    return { ok: true, streak_days: prof.streak_days, today_count: prof.today_count };
  }

  if (p === '/api/progress' && method === 'POST') {
    const store = loadStore();
    const profileId = Number(body.profileId);
    const prof = store.profiles.find((x) => x.id === profileId);
    if (!prof) throw new Error('Profil tidak ditemukan');

    const beforeStats = computeStats(store, profileId);
    const beforeUnlocked = new Set(GIFT_CARDS.filter((c) => c.check(beforeStats)).map((c) => c.id));

    const mode = body.mode || 'ayat';
    const level = Number(body.level) === 2 ? 2 : 1;
    const pageNumber = Number(body.pageNumber);
    const stars = Math.min(3, Math.max(1, Number(body.stars) || 1));
    const mistakes = Math.max(0, Number(body.mistakes) || 0);
    const hintsUsed = Math.max(0, Number(body.hintsUsed) || 0);
    const points = Math.max(0, Math.round(Number(body.points) || 0));

    const existing = store.progress.find(
      (r) => r.profileId === profileId && r.mode === mode && r.level === level && r.pageNumber === pageNumber
    );
    const bestPagePoints = Math.max(existing?.bestPoints || 0, points);
    if (existing) {
      existing.stars = Math.max(existing.stars, stars);
      existing.mistakes = Math.min(existing.mistakes, mistakes);
      existing.hintsUsed = Math.min(existing.hintsUsed, hintsUsed);
      existing.bestPoints = bestPagePoints;
    } else {
      store.progress.push({
        profileId,
        mode,
        level,
        pageNumber,
        stars,
        mistakes,
        hintsUsed,
        bestPoints: bestPagePoints,
      });
    }

    prof.total_points = (prof.total_points || 0) + points;

    const today = getLocalDateStr();
    const yesterday = getYesterdayStr();
    if (prof.last_active_date !== today) {
      prof.today_count = 0;
      prof.streak_days = prof.last_active_date === yesterday ? (prof.streak_days || 0) + 1 : 1;
    } else if (!prof.streak_days) {
      prof.streak_days = 1;
    }
    prof.today_count = (prof.today_count || 0) + 1;
    prof.last_active_date = today;
    prof.last_page = pageNumber;
    prof.last_mode = mode;

    saveStore(store);

    const afterStats = computeStats(store, profileId);
    const newlyUnlocked = GIFT_CARDS.filter((c) => c.check(afterStats) && !beforeUnlocked.has(c.id)).map(
      ({ id, title, subtitle, icon, fact, wisdom }) => ({ id, title, subtitle, icon, fact, wisdom })
    );

    return {
      saved: true,
      earned_points: points,
      best_page_points: bestPagePoints,
      total_points: prof.total_points || 0,
      total_stars: afterStats.totalStars,
      completed_levels: afterStats.completedTotal,
      streak_days: prof.streak_days,
      today_count: prof.today_count,
      newly_unlocked_cards: newlyUnlocked,
    };
  }

  const rewardsMatch = p.match(/^\/api\/rewards\/(\d+)$/);
  if (rewardsMatch && method === 'GET') {
    const store = loadStore();
    const stats = computeStats(store, Number(rewardsMatch[1]));
    return {
      stats,
      cards: GIFT_CARDS.map((card) => ({
        id: card.id,
        title: card.title,
        subtitle: card.subtitle,
        icon: card.icon,
        fact: card.fact,
        wisdom: card.wisdom,
        unlocked: card.check(stats),
      })),
    };
  }

  throw new Error(`Endpoint tidak dikenal di mode statis: ${p}`);
}

export async function api(url, options) {
  if (!modePromise) modePromise = detectBackend();
  const mode = await modePromise;

  if (mode === 'static') {
    return staticApi(url, options);
  }

  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan server');
  return data;
}
