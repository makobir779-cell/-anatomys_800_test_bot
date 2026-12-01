import fs from "node:fs";
import path from "node:path";

function parseQuiz(text) {
  return text.replace(/\r/g, "").trim().split(/\n\s*\n+/).map((block, index) => {
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    if (!lines.length) return null;

    const question = lines[0].replace(/^\d+[.)]\s*/, "").trim();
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

    return question && options.length >= 2
      ? { id: index + 1, question, options, correct }
      : null;
  }).filter(Boolean);
}

export default async function handler() {
  try {
    const filePath = path.join(process.cwd(), "data", "quiz.txt");
    const questions = parseQuiz(fs.readFileSync(filePath, "utf8"));

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*"
      },
      body: JSON.stringify({ questions })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message })
    };
  }
}
