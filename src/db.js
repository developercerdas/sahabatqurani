import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, '..', 'data');
export const QURAN_DB_PATH = path.join(DATA_DIR, 'quran.sqlite');
export const APP_DB_PATH = path.join(DATA_DIR, 'app.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });

export function openQuranDb() {
  const db = new DatabaseSync(QURAN_DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS surahs (
      id INTEGER PRIMARY KEY,
      name_simple TEXT NOT NULL,
      name_arabic TEXT NOT NULL,
      name_indonesian TEXT NOT NULL,
      revelation_place TEXT,
      bismillah_pre INTEGER NOT NULL DEFAULT 1,
      verses_count INTEGER NOT NULL,
      page_start INTEGER NOT NULL,
      page_end INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pages (
      page_number INTEGER PRIMARY KEY,
      juz_number INTEGER NOT NULL,
      surah_ids TEXT NOT NULL,
      primary_surah_id INTEGER NOT NULL,
      verse_range TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verses (
      verse_key TEXT PRIMARY KEY,
      chapter_id INTEGER NOT NULL,
      verse_number INTEGER NOT NULL,
      page_number INTEGER NOT NULL,
      juz_number INTEGER NOT NULL,
      translation_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      verse_key TEXT NOT NULL,
      position INTEGER NOT NULL,
      char_type TEXT NOT NULL,
      text_uthmani TEXT NOT NULL,
      page_number INTEGER NOT NULL,
      line_number INTEGER NOT NULL,
      audio_url TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_pages_juz ON pages(juz_number);
    CREATE INDEX IF NOT EXISTS idx_verses_page ON verses(page_number);
    CREATE INDEX IF NOT EXISTS idx_verses_juz ON verses(juz_number);
    CREATE INDEX IF NOT EXISTS idx_words_page ON words(page_number, id);
    CREATE INDEX IF NOT EXISTS idx_words_verse ON words(verse_key, position);
  `);
  return db;
}

export function openAppDb() {
  const db = new DatabaseSync(APP_DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      avatar TEXT NOT NULL DEFAULT '🌙',
      gender TEXT NOT NULL DEFAULT 'laki',
      mushaf_theme TEXT NOT NULL DEFAULT 'classic',
      bg_scene TEXT NOT NULL DEFAULT 'default',
      last_page INTEGER NOT NULL DEFAULT 1,
      last_mode TEXT NOT NULL DEFAULT 'ayat',
      streak_days INTEGER NOT NULL DEFAULT 0,
      last_active_date TEXT,
      daily_goal INTEGER NOT NULL DEFAULT 1,
      today_count INTEGER NOT NULL DEFAULT 0,
      total_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('ayat', 'arti', 'sambung', 'baca')),
      level INTEGER NOT NULL CHECK(level IN (1, 2)),
      page_number INTEGER NOT NULL,
      stars INTEGER NOT NULL DEFAULT 1,
      mistakes INTEGER NOT NULL DEFAULT 0,
      hints_used INTEGER NOT NULL DEFAULT 0,
      best_points INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(profile_id, mode, level, page_number),
      FOREIGN KEY(profile_id) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_progress_profile ON progress(profile_id, mode, level);
  `);

  // Migrate existing profiles columns if created with earlier schema
  const profileCols = new Set(
    db.prepare('PRAGMA table_info(profiles)').all().map((c) => c.name)
  );
  const alterProfileCols = [
    ['gender', "TEXT NOT NULL DEFAULT 'laki'"],
    ['mushaf_theme', "TEXT NOT NULL DEFAULT 'classic'"],
    ['bg_scene', "TEXT NOT NULL DEFAULT 'default'"],
    ['last_page', 'INTEGER NOT NULL DEFAULT 1'],
    ['last_mode', "TEXT NOT NULL DEFAULT 'ayat'"],
    ['streak_days', 'INTEGER NOT NULL DEFAULT 0'],
    ['last_active_date', 'TEXT'],
    ['daily_goal', 'INTEGER NOT NULL DEFAULT 1'],
    ['today_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['total_points', 'INTEGER NOT NULL DEFAULT 0'],
  ];
  for (const [col, def] of alterProfileCols) {
    if (!profileCols.has(col)) {
      db.exec(`ALTER TABLE profiles ADD COLUMN ${col} ${def}`);
    }
  }

  const progCols = new Set(
    db.prepare('PRAGMA table_info(progress)').all().map((c) => c.name)
  );
  if (!progCols.has('best_points')) {
    db.exec('ALTER TABLE progress ADD COLUMN best_points INTEGER NOT NULL DEFAULT 0');
  }

  // Migrate progress table if old CHECK constraint only allowed ('ayat', 'arti')
  const progSchema = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'progress'")
    .get();
  if (progSchema?.sql && !progSchema.sql.includes("'sambung'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      BEGIN;
      CREATE TABLE progress_v2 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id INTEGER NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('ayat', 'arti', 'sambung', 'baca')),
        level INTEGER NOT NULL CHECK(level IN (1, 2)),
        page_number INTEGER NOT NULL,
        stars INTEGER NOT NULL DEFAULT 1,
        mistakes INTEGER NOT NULL DEFAULT 0,
        hints_used INTEGER NOT NULL DEFAULT 0,
        completed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(profile_id, mode, level, page_number),
        FOREIGN KEY(profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );
      INSERT INTO progress_v2 (id, profile_id, mode, level, page_number, stars, mistakes, hints_used, completed_at)
      SELECT id, profile_id, mode, level, page_number, stars, mistakes, hints_used, completed_at FROM progress;
      DROP TABLE progress;
      ALTER TABLE progress_v2 RENAME TO progress;
      CREATE INDEX IF NOT EXISTS idx_progress_profile ON progress(profile_id, mode, level);
      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Seed default profile if empty
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM profiles').get();
  if (countRow.cnt === 0) {
    db.prepare('INSERT INTO profiles (name, avatar) VALUES (?, ?)').run('Sahabat Qurani', '🌙');
  } else {
    db.prepare("UPDATE profiles SET name = 'Sahabat Qurani' WHERE id = 1 AND name = 'Masday'").run();
  }

  return db;
}
