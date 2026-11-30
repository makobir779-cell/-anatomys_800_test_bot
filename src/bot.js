import 'dotenv/config';
import { Telegraf, Markup } from 'telegraf';

const token = process.env.BOT_TOKEN;
const webAppUrl = process.env.WEB_APP_URL;
let adminChatId = process.env.ADMIN_CHAT_ID;
if (!token) throw new Error('BOT_TOKEN is missing');

const bot = new Telegraf(token);

async function startMessage(ctx) {
  const keyboard = webAppUrl
    ? [[Markup.button.webApp('🎯 Mini App’da testni boshlash', webAppUrl)]]
    : [];

  await ctx.reply(
    '🫀 *Anatomiya Nazorat Testlari*\n\nIsmingiz va natijangiz bilan testni Mini App’da topshirishingiz mumkin.',
    { parse_mode: 'Markdown', ...Markup.inlineKeyboard(keyboard) }
  );
}

bot.start(startMessage);
bot.command('quiz', startMessage);

bot.on('web_app_data', async ctx => {
  try {
    const raw = ctx.webAppData?.data?.json
      ? ctx.webAppData.data.json()
      : ctx.webAppData?.data;
    const result = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (result.type !== 'quiz_result') return;

    const message = `📊 *Yangi test natijasi*\n👤 Ism: ${result.name}\n🆔 Telegram ID: ${result.telegramId || '-'}\n👤 Username: @${result.username || '-'}\n✅ To‘g‘ri: ${result.correct}/${result.total}\n❌ Xato: ${result.wrong}\n📈 Foiz: ${result.percent}%`;

    if (adminChatId) await bot.telegram.sendMessage(adminChatId, message, { parse_mode: 'Markdown' });
    await ctx.reply('✅ Natijangiz qabul qilindi.');
  } catch (error) {
    console.error('Mini App natijasini o‘qib bo‘lmadi:', error);
    await ctx.reply('Natija yuborilmadi, iltimos qayta urinib ko‘ring.');
  }
});

bot.command('myid', async ctx => {
  await ctx.reply(`Sizning Telegram chat ID: ${ctx.chat.id}`);
});

bot.command('setadmin', async ctx => {
  const [, requestedId] = ctx.message.text.trim().split(/\s+/);
  if (!requestedId || !/^[-]?\d+$/.test(requestedId)) {
    await ctx.reply('Foydalanish: /setadmin CHAT_ID');
    return;
  }
  adminChatId = requestedId;
  await ctx.reply(`ADMIN_CHAT_ID shu sessiya uchun ${requestedId} ga sozlandi. Doimiy sozlash uchun .env fayliga qo‘shing.`);
});

bot.catch(error => console.error(error));
bot.launch();
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
console.log('Bot ishga tushdi — Mini App test rejimi faollashtirildi');
