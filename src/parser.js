import fs from 'node:fs';

export function parseQuiz(text) {
  const normalized = text.replace(/\r/g, '').trim();
  const blocks = normalized.split(/\n\s*\n+/);

  return blocks.map((block, index) => {
    const lines = block.split('\n').map(line => line.trim()).filter(Boolean);
    if (!lines.length) return null;

    const question = lines[0].replace(/^\d+[.)]\s*/, '').trim();
    const options = [];
    let correct = null;

    for (const line of lines.slice(1)) {
      const answerMatch = line.match(/^(?:javob|answer)\s*[:=]\s*([A-F](?:\s*,\s*[A-F])*)$/i);
      if (answerMatch) {
        const keys = answerMatch[1].split(',').map(key => key.trim().toUpperCase()).filter(Boolean);
        correct = keys.length > 1 ? keys.join(',') : keys[0];
        continue;
      }
      const match = line.match(/^([A-F])\)\s*(.+)$/i);
      if (match) options.push({ key: match[1].toUpperCase(), text: match[2].trim() });
    }

    if (!question || options.length < 2) return null;
    return { id: index + 1, question, options, correct };
  }).filter(Boolean);
}

export function loadQuiz(filePath) {
  return parseQuiz(fs.readFileSync(filePath, 'utf8'));
}
