import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Telegraf, Markup } from 'telegraf';

const token = process.env.BOT_TOKEN;
const webAppUrl = process.env.WEB_APP_URL;
const adminChatIds = (process.env.ADMIN_CHAT_ID || '')
  .split(',')
  .map(id => id.trim())
  .filter(Boolean);
if (!token) throw new Error('BOT_TOKEN is missing');

const bot = new Telegraf(token);
const resultsFile = path.resolve(process.cwd(), 'data', 'results.json');

function isAdmin(ctx) {
  return adminChatIds.includes(String(ctx.chat?.id));
}

function loadResults() {
  try {
    return JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
  } catch {
    return [];
  }
}

function saveResult(result) {
  const results = loadResults();
  results.push({ ...result, createdAt: new Date().toISOString() });
  fs.mkdirSync(path.dirname(resultsFile), { recursive: true });
  fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2), 'utf8');
}

async function startMessage(ctx) {
  const keyboard = webAppUrl
    ? [[Markup.button.webApp('🎯 Mini App’da testni boshlash', webAppUrl)]]
    : [];

  if (isAdmin(ctx)) {
    keyboard.push([Markup.button.callback('📊 Admin panel', 'admin_panel')]);
  }

  await ctx.reply(
    '🫀 *Anatomiya Nazorat Testlari*\n\nIsmingiz va natijangiz bilan testni Mini App’da topshirishingiz mumkin.',
    { parse_mode: 'Markdown', ...Markup.inlineKeyboard(keyboard) }
  );
}

async function showAdminPanel(ctx) {
  if (!isAdmin(ctx)) return ctx.answerCbQuery('Sizda admin huquqi yo‘q.', { show_alert: true });
  await ctx.answerCbQuery();

  const results = loadResults();
  const average = results.length
    ? Math.round(results.reduce((sum, item) => sum + item.percent, 0) / results.length)
    : 0;

  await ctx.reply(
    `📊 *Admin panel*\n\n👥 Jami topshirilgan: ${results.length}\n📈 O‘rtacha natija: ${average}%`,
    {
      parse_mode: 'Markdown',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('🧾 Oxirgi natijalar', 'admin_last')],
        [Markup.button.callback('🏆 Eng yaxshi natijalar', 'admin_best')],
        [Markup.button.callback('🗑 Natijalarni tozalash', 'admin_clear_confirm')]
      ])
    }
  );
}

bot.start(startMessage);
bot.command('quiz', startMessage);
bot.command('admin', showAdminPanel);
bot.command('myid', async ctx => ctx.reply(`Sizning Telegram chat ID: ${ctx.chat.id}`));

bot.action('admin_panel', showAdminPanel);

bot.action('admin_last', async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;
  const results = loadResults().slice(-10).reverse();
  if (!results.length) return ctx.reply('Hozircha natijalar yo‘q.');

  const text = results.map((item, i) =>
    `${i + 1}. ${item.name} — ${item.correct}/${item.total} (${item.percent}%)`
  ).join('\n');
  await ctx.reply(`🧾 *Oxirgi natijalar*\n${text}`, { parse_mode: 'Markdown' });
});

bot.action('admin_best', async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;
  const results = [...loadResults()].sort((a, b) => b.percent - a.percent).slice(0, 10);
  if (!results.length) return ctx.reply('Hozircha natijalar yo‘q.');

  const text = results.map((item, i) =>
    `${i + 1}. ${item.name} — ${item.correct}/${item.total} (${item.percent}%)`
  ).join('\n');
  await ctx.reply(`🏆 *Eng yaxshi natijalar*\n${text}`, { parse_mode: 'Markdown' });
});

bot.action('admin_clear_confirm', async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;
  await ctx.reply('Haqiqatan ham barcha natijalarni o‘chirasizmi?', Markup.inlineKeyboard([
    [Markup.button.callback('✅ Ha, tozalash', 'admin_clear')],
    [Markup.button.callback('❌ Bekor qilish', 'admin_panel')]
  ]));
});

bot.action('admin_clear', async ctx => {
  await ctx.answerCbQuery();
  if (!isAdmin(ctx)) return;
  fs.writeFileSync(resultsFile, '[]', 'utf8');
  await ctx.reply('🗑 Barcha natijalar tozalandi.');
});

bot.on('web_app_data', async ctx => {
  try {
    const raw = ctx.webAppData?.data?.json
      ? ctx.webAppData.data.json()
      : ctx.webAppData?.data;
    const result = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (result.type !== 'quiz_result') return;

    saveResult(result);
    const message = `📊 *Yangi test natijasi*\n👤 Ism: ${result.name}\n🆔 Telegram ID: ${result.telegramId || '-'}\n👤 Username: @${result.username || '-'}\n✅ To‘g‘ri: ${result.correct}/${result.total}\n❌ Xato: ${result.wrong}\n📈 Foiz: ${result.percent}%`;

    for (const adminId of adminChatIds) {
      await bot.telegram.sendMessage(adminId, message, { parse_mode: 'Markdown' }).catch(() => {});
    }
    await ctx.reply('✅ Natijangiz qabul qilindi.');
  } catch (error) {
    console.error('Mini App natijasini o‘qib bo‘lmadi:', error);
    await ctx.reply('Natija yuborilmadi, iltimos qayta urinib ko‘ring.');
  }
});

bot.catch(error => console.error(error));
bot.launch();
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
console.log('Bot ishga tushdi — admin panel faollashtirildi');
