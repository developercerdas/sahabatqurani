import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAppDb, openQuranDb } from './src/db.js';
import { createQuranRouter } from './src/routes/quran.js';
import { createProfilesRouter } from './src/routes/profiles.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3077;

const app = express();
const quranDb = openQuranDb();
const appDb = openAppDb();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/data-static', express.static(path.join(__dirname, 'dist', 'data-static')));

app.use('/api', createQuranRouter(quranDb, appDb));
app.use('/api', createProfilesRouter(appDb, quranDb));

app.get('/landing', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'landing.html'));
});

app.get('/privacy', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'));
});

app.get('/dukungan', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dukungan.html'));
});

app.get('/health', (_req, res) => {
  const pages = quranDb.prepare('SELECT COUNT(*) AS count FROM pages').get().count;
  res.json({ ok: true, pages_synced: pages });
});

app.listen(PORT, () => {
  console.log(`Mushaf Cerdas (Developer Cerdas) server berjalan di http://localhost:${PORT}`);
  console.log(`Landing page tersedia di http://localhost:${PORT}/landing`);
});
