import { Router } from 'express';

const VALID_MODES = new Set(['ayat', 'arti', 'sambung', 'baca']);

const getLocalDateStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getYesterdayStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateStr(d);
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

export function createProfilesRouter(appDb, quranDb) {
  const router = Router();

  const getProfileStats = (profileId) => {
    const rows = appDb
      .prepare('SELECT mode, level, page_number, stars FROM progress WHERE profile_id = ?')
      .all(profileId);

    const juz30PagesRows = quranDb
      .prepare('SELECT page_number FROM pages WHERE juz_number = 30')
      .all();
    const juz30Set = new Set(juz30PagesRows.map((r) => r.page_number));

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
      if (juz30Set.has(r.page_number)) juz30Completed.add(r.page_number);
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
  };

  const touchDailyActivity = (profileId, pageNumber, mode, countActivity = true) => {
    const profile = appDb.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId);
    if (!profile) return null;

    const today = getLocalDateStr();
    const yesterday = getYesterdayStr();
    let streak = profile.streak_days || 0;
    let todayCount = profile.today_count || 0;

    if (profile.last_active_date !== today) {
      todayCount = 0;
      if (countActivity) {
        streak = profile.last_active_date === yesterday ? streak + 1 : 1;
      }
    } else if (countActivity && streak === 0) {
      streak = 1;
    }

    if (countActivity) {
      todayCount += 1;
    }

    appDb
      .prepare(`
        UPDATE profiles
        SET last_page = ?, last_mode = ?, streak_days = ?, last_active_date = ?, today_count = ?
        WHERE id = ?
      `)
      .run(
        pageNumber,
        mode,
        streak,
        countActivity ? today : profile.last_active_date,
        todayCount,
        profileId
      );

    return { streak_days: streak, today_count: todayCount };
  };

  // GET /api/profiles
  router.get('/profiles', (_req, res) => {
    const today = getLocalDateStr();
    const profiles = appDb.prepare('SELECT * FROM profiles ORDER BY id ASC').all();
    const enriched = profiles.map((p) => {
      const stats = getProfileStats(p.id);
      const effectiveTodayCount = p.last_active_date === today ? p.today_count || 0 : 0;
      return {
        ...p,
        today_count: effectiveTodayCount,
        total_stars: stats.totalStars,
        total_points: p.total_points || 0,
        completed_levels: stats.completedTotal,
      };
    });
    res.json({ profiles: enriched });
  });

  // POST /api/profiles
  router.post('/profiles', (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 24);
    const avatar = String(req.body?.avatar || '🌙').trim() || '🌙';
    const gender = req.body?.gender === 'perempuan' ? 'perempuan' : 'laki';
    if (!name) {
      return res.status(400).json({ error: 'Nama profil tidak boleh kosong' });
    }
    const info = appDb
      .prepare('INSERT INTO profiles (name, avatar, gender) VALUES (?, ?, ?)')
      .run(name, avatar, gender);
    const created = appDb
      .prepare('SELECT * FROM profiles WHERE id = ?')
      .get(info.lastInsertRowid);
    res.status(201).json({
      profile: { ...created, total_stars: 0, total_points: 0, completed_levels: 0 },
    });
  });

  // PATCH /api/profiles/:id/preferences (update avatar, gender, mushaf_theme, or bg_scene)
  router.patch('/profiles/:id/preferences', (req, res) => {
    const id = Number(req.params.id);
    const validThemes = new Set(['classic', 'mint', 'sky', 'blossom']);
    const validScenes = new Set(['default', 'sungai', 'gunung', 'pantai', 'taman', 'malam', 'astronot']);
    const profile = appDb.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    if (!profile) return res.status(404).json({ error: 'Profil tidak ditemukan' });

    const avatar = req.body?.avatar ? String(req.body.avatar).trim() : profile.avatar;
    const gender =
      req.body?.gender === 'perempuan' || req.body?.gender === 'laki'
        ? req.body.gender
        : profile.gender || 'laki';
    const mushafTheme = validThemes.has(req.body?.mushafTheme)
      ? req.body.mushafTheme
      : profile.mushaf_theme || 'classic';
    const bgScene = validScenes.has(req.body?.bgScene)
      ? req.body.bgScene
      : profile.bg_scene || 'default';

    appDb
      .prepare('UPDATE profiles SET avatar = ?, gender = ?, mushaf_theme = ?, bg_scene = ? WHERE id = ?')
      .run(avatar, gender, mushafTheme, bgScene, id);

    res.json({ ok: true, avatar, gender, mushaf_theme: mushafTheme, bg_scene: bgScene });
  });

  // DELETE /api/profiles/:id
  router.delete('/profiles/:id', (req, res) => {
    const id = Number(req.params.id);
    const count = appDb.prepare('SELECT COUNT(*) AS cnt FROM profiles').get().cnt;
    if (count <= 1) {
      return res.status(400).json({ error: 'Minimal harus ada 1 profil pembaca' });
    }
    appDb.prepare('DELETE FROM profiles WHERE id = ?').run(id);
    res.json({ deleted: true });
  });

  // POST /api/activity/bookmark (records last visited page/mode)
  router.post('/activity/bookmark', (req, res) => {
    const profileId = Number(req.body?.profileId);
    const pageNumber = Number(req.body?.pageNumber);
    const mode = VALID_MODES.has(req.body?.mode) ? req.body.mode : 'ayat';
    const markRead = Boolean(req.body?.markRead);

    if (!profileId || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
      return res.status(400).json({ error: 'Data bookmark tidak valid' });
    }

    const updated = touchDailyActivity(profileId, pageNumber, mode, markRead);
    if (!updated) return res.status(404).json({ error: 'Profil tidak ditemukan' });

    if (markRead) {
      appDb
        .prepare(`
          INSERT INTO progress (profile_id, mode, level, page_number, stars, mistakes, hints_used)
          VALUES (?, 'baca', 1, ?, 1, 0, 0)
          ON CONFLICT(profile_id, mode, level, page_number) DO NOTHING
        `)
        .run(profileId, pageNumber);
    }

    res.json({ ok: true, ...updated });
  });

  // POST /api/progress
  router.post('/progress', (req, res) => {
    const profileId = Number(req.body?.profileId);
    const mode = VALID_MODES.has(req.body?.mode) ? req.body.mode : 'ayat';
    const level = Number(req.body?.level) === 2 ? 2 : 1;
    const pageNumber = Number(req.body?.pageNumber);
    const stars = Math.min(3, Math.max(1, Number(req.body?.stars) || 1));
    const mistakes = Math.max(0, Number(req.body?.mistakes) || 0);
    const hintsUsed = Math.max(0, Number(req.body?.hintsUsed) || 0);
    const points = Math.max(0, Math.round(Number(req.body?.points) || 0));

    if (!profileId || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
      return res.status(400).json({ error: 'Data progres tidak valid' });
    }

    const profileExists = appDb.prepare('SELECT id FROM profiles WHERE id = ?').get(profileId);
    if (!profileExists) {
      return res.status(404).json({ error: 'Profil pembaca tidak ditemukan' });
    }

    const beforeStats = getProfileStats(profileId);
    const beforeUnlocked = new Set(
      GIFT_CARDS.filter((c) => c.check(beforeStats)).map((c) => c.id)
    );

    const existing = appDb
      .prepare('SELECT stars, mistakes, hints_used, best_points FROM progress WHERE profile_id = ? AND mode = ? AND level = ? AND page_number = ?')
      .get(profileId, mode, level, pageNumber);

    const bestPagePoints = Math.max(existing?.best_points || 0, points);

    if (existing) {
      appDb
        .prepare(`
          UPDATE progress
          SET stars = ?, mistakes = ?, hints_used = ?, best_points = ?, completed_at = CURRENT_TIMESTAMP
          WHERE profile_id = ? AND mode = ? AND level = ? AND page_number = ?
        `)
        .run(
          Math.max(existing.stars, stars),
          Math.min(existing.mistakes, mistakes),
          Math.min(existing.hints_used, hintsUsed),
          bestPagePoints,
          profileId,
          mode,
          level,
          pageNumber
        );
    } else {
      appDb
        .prepare(`
          INSERT INTO progress (profile_id, mode, level, page_number, stars, mistakes, hints_used, best_points)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(profileId, mode, level, pageNumber, stars, mistakes, hintsUsed, bestPagePoints);
    }

    if (points > 0) {
      appDb
        .prepare('UPDATE profiles SET total_points = COALESCE(total_points, 0) + ? WHERE id = ?')
        .run(points, profileId);
    }

    const activity = touchDailyActivity(profileId, pageNumber, mode, true);
    const updatedProfile = appDb
      .prepare('SELECT total_points FROM profiles WHERE id = ?')
      .get(profileId);
    const afterStats = getProfileStats(profileId);
    const newlyUnlocked = GIFT_CARDS.filter(
      (c) => c.check(afterStats) && !beforeUnlocked.has(c.id)
    ).map(({ id, title, subtitle, icon, wisdom }) => ({
      id,
      title,
      subtitle,
      icon,
      wisdom,
    }));

    res.json({
      saved: true,
      earned_points: points,
      best_page_points: bestPagePoints,
      total_points: updatedProfile?.total_points || 0,
      total_stars: afterStats.totalStars,
      completed_levels: afterStats.completedTotal,
      streak_days: activity?.streak_days || 0,
      today_count: activity?.today_count || 0,
      newly_unlocked_cards: newlyUnlocked,
    });
  });

  // GET /api/rewards/:profileId
  router.get('/rewards/:profileId', (req, res) => {
    const profileId = Number(req.params.profileId);
    const stats = getProfileStats(profileId);
    const cards = GIFT_CARDS.map((card) => ({
      id: card.id,
      title: card.title,
      subtitle: card.subtitle,
      icon: card.icon,
      fact: card.fact,
      wisdom: card.wisdom,
      unlocked: card.check(stats),
    }));
    res.json({ stats, cards });
  });

  return router;
}
