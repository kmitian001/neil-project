require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3001;

// ── CORS ────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      origin.includes('localhost') ||
      origin.includes('vercel.app') ||
      origin === process.env.ALLOWED_ORIGIN
    ) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());

// ── MongoDB ──────────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// ── Score Schema ─────────────────────────────────────────────────────────────
const scoreSchema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 20 },
  score: { type: Number, required: true },
  date: { type: Date, default: Date.now },
});

const Score = mongoose.model('Score', scoreSchema);

// ── GET /api/scores — top 10 all-time highest scores ─────────────────────────
app.get('/api/scores', async (req, res) => {
  try {
    const scores = await Score.find()
      .sort({ score: -1 })
      .limit(10)
      .select('name score date -_id');
    res.json(scores);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch scores' });
  }
});

// ── POST /api/scores — save a new score ──────────────────────────────────────
app.post('/api/scores', async (req, res) => {
  const { name, score } = req.body;
  if (!name || typeof score !== 'number') {
    return res.status(400).json({ error: 'name and score are required' });
  }
  try {
    await Score.create({ name: name.trim().slice(0, 20), score });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save score' });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Flappy Neil server running at http://localhost:${PORT}`);
});
