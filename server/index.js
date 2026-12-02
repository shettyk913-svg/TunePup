import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { recognizeAudio } from './services/recognitionService.js';
import { searchSongs, discoverSongs, getSong, addArtworkToSongs } from './services/searchService.js';
import { chatWithAssistant } from './services/geminiService.js';

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) cb(null, true);
    else cb(new Error('Please upload a valid audio recording.'));
  }
});
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 50, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'TunePup API' }));
app.get('/api/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 180);
    if (!q) return res.status(400).json({ error: 'Enter a song, artist, lyric or description.' });
    res.json({ songs: await searchSongs(q) });
  } catch (e) { next(e); }
});
app.get('/api/discover', async (_req, res, next) => {
  try { res.json({ songs: await discoverSongs() }); } catch (e) { next(e); }
});
app.get('/api/song/:id', async (req, res, next) => {
  try {
    const song = await getSong(String(req.params.id).slice(0, 120));
    if (!song) return res.status(404).json({ error: 'Song not found.' });
    res.json({ song });
  } catch (e) { next(e); }
});
app.post('/api/recognize', upload.single('audio'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio sample was received.' });
    const result = await recognizeAudio(req.file);
    res.json(result);
  } catch (e) { next(e); }
});
app.post('/api/chat', async (req, res, next) => {
  try {
    const { message, history, appContext } = req.body || {};
    const result = await chatWithAssistant({ message, history, appContext });
    let songs = result.songs || [];
    if (!songs.length && result.searchQuery) {
      songs = (await searchSongs(result.searchQuery)).slice(0, 4);
    } else if (songs.length) {
      songs = await addArtworkToSongs(songs);
    }
    res.json({ ...result, songs });
  } catch (e) { next(e); }
});
app.use((err, _req, res, _next) => {
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  res.status(status).json({ error: err.message || 'Something went wrong.' });
});
const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`TunePup API running at http://localhost:${port}`));
