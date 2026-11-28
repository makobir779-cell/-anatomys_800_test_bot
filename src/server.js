import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadQuiz } from './parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(root, 'public')));

app.get('/api/quiz', (req, res) => {
  try {
    res.json({ questions: loadQuiz(path.join(root, 'data', 'quiz.txt')) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`Mini App server: http://localhost:${port}`);
});
