import 'dotenv/config';
import { Telegraf, Markup } from 'telegraf';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadQuiz } from './parser.js';

const token = process.env.BOT_TOKEN;
const webAppUrl = process.env.WEB_APP_URL;
if (!token) throw new Error('BOT_TOKEN is missing');

const TEST_SIZE = 800;
const bot = new Telegraf(token);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const baseQuiz = loadQuiz(path.join(root, 'data', 'quiz.txt'));
const quiz = Array.from({ length: TEST_SIZE }, (_, index) => {
  const item = baseQuiz[index % baseQuiz.length];
  return item ? { ...item, id: index + 1 } : null;
}).filter(Boolean);
const sessions = new Map();

async function startMessage(ctx) {
  const keyboard = [];
  if (webAppUrl) {
    keyboard.push([Markup.button.webApp('🎯 Mini App’da test qilish', webAppUrl)]);
  }
  keyboard.push([Markup.button.callback(`⚡ Telegram ichida test (${TEST_SIZE} savol)`, 'mode_telegram')]);

  await ctx.reply(
    `🫀 *Anatomiya Nazorat Testlari*\n\nHar bir test — ${TEST_SIZE} savol. Qanday rejimda ishlashni xohlaysiz?`,
    { parse_mode: 'Markdown', ...Markup.inlineKeyboard(keyboard) }
  );
}

bot.start(startMessage);
bot.command('quiz', startMessage);

bot.action('mode_telegram', async ctx => {
  await ctx.answerCbQuery();
  const chatId = ctx.chat.id;
  sessions.set(chatId, { index: 0, score: 0 });
  await sendTelegramQuestion(ctx, chatId);
});

async function sendTelegramQuestion(ctx, chatId) {
  const session = sessions.get(chatId);
  if (!session || session.index >= quiz.length) {
    const score = session?.score || 0;
    const total = quiz.length;
    await ctx.reply(`🏁 Test tugadi!\nBall: ${score}/${total}\nFoiz: ${Math.round(score / total * 100)}%`,
      Markup.inlineKeyboard([[Markup.button.callback('🔄 Qayta boshlash', 'mode_telegram')]]));
    sessions.delete(chatId);
    return;
  }

  const item = quiz[session.index];
  const buttons = item.options.map(option =>
    Markup.button.callback(`${option.key}) ${option.text}`, `ans_${session.index}_${option.key}`)
  );

  await ctx.reply(
    `❓ Savol ${session.index + 1}/${quiz.length}\n\n${item.question}`,
    Markup.inlineKeyboard(buttons.map(button => [button]))
  );
}

bot.on('callback_query', async (ctx, next) => {
  const data = ctx.callbackQuery.data;
  if (!data?.startsWith('ans_')) return next();

  await ctx.answerCbQuery();
  const [, indexText, selected] = data.split('_');
  const index = Number(indexText);
  const chatId = ctx.chat.id;
  const session = sessions.get(chatId);
  if (!session || index !== session.index) return;

  const item = quiz[index];
  const correctKey = item.correct;
  if (correctKey && selected === correctKey) session.score++;

  await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
  if (correctKey) {
    const correctOption = item.options.find(option => option.key === correctKey);
    const isCorrect = selected === correctKey;
    await ctx.reply(
      isCorrect
        ? '🙆‍♂️ To‘g‘ri javob!'
        : `🙅‍♂️ Noto‘g‘ri javob!\n✅ To‘g‘ri javob: ${correctKey}) ${correctOption?.text || ''}`
    );
  } else {
    await ctx.reply(`📝 Javobingiz: ${selected}`);
  }
  session.index++;
  await sendTelegramQuestion(ctx, chatId);
});

bot.catch(error => console.error(error));
bot.launch();
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
console.log(`Bot ishga tushdi — har bir testda ${TEST_SIZE} savol`);
