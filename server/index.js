const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const SCORES_FILE = path.join(__dirname, 'scores.json');

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, etc.)
    if (!origin) return callback(null, true);
    // Allow localhost (dev) and any *.vercel.app domain
    if (
      origin.includes('localhost') ||
      origin.includes('vercel.app') ||
      origin === process.env.ALLOWED_ORIGIN
    ) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());


// Initialize scores file if it doesn't exist
if (!fs.existsSync(SCORES_FILE)) {
  fs.writeFileSync(SCORES_FILE, JSON.stringify([]));
}

function readScores() {
  try {
    return JSON.parse(fs.readFileSync(SCORES_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function writeScores(scores) {
  fs.writeFileSync(SCORES_FILE, JSON.stringify(scores, null, 2));
}

// GET /api/scores — top 10 scores
app.get('/api/scores', (req, res) => {
  const scores = readScores();
  const top10 = scores
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  res.json(top10);
});

// POST /api/scores — save a new score
app.post('/api/scores', (req, res) => {
  const { name, score } = req.body;
  if (!name || typeof score !== 'number') {
    return res.status(400).json({ error: 'name and score are required' });
  }
  const scores = readScores();
  scores.push({
    id: Date.now(),
    name: name.trim().slice(0, 20),
    score,
    date: new Date().toISOString(),
  });
  writeScores(scores);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`🚀 Flappy Bird server running at http://localhost:${PORT}`);
});
