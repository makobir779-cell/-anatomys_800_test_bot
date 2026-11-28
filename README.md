# Anatomy Telegram Quiz

Telegram bot va Telegram Mini App ko‘rinishidagi anatomiyaga oid test ilovasi.

## O‘rnatish

```bash
npm install
copy .env.example .env
```

`.env` ichiga bot tokenini va HTTPS domenini kiriting.

## Ishga tushirish

```bash
npm start
npm run serve
```

Bot `/start` buyrug‘ida Mini App yoki Telegram ichidagi oddiy quizni tanlash imkonini beradi.

## Deploy va test qoidalari

- Mini App har bir test sessiyasida 800 savol ko‘rsatadi.
- Telegram ichida testdan chiqishga birinchi urinishda ogohlantirish chiqadi; ikkinchi urinishda ilova yopiladi.
- Hozir mavjud savollar kam bo‘lsa, tizim ularni test hajmigacha takrorlaydi. To‘liq 800 noyob savol uchun `data/quiz.txt` fayliga qolgan savollar qo‘shilishi kerak.
- GitHub’da avtomatik Pages deploy uchun `.github/workflows/deploy.yml` tayyor. GitHub repositoryda **Settings → Pages → Source: GitHub Actions** tanlang.
- Domen yoki hosting buyurtmasini avtomatik bajarish uchun hosting provayderi hisob raqami/kaliti va domen egasi maʼlumotlari kerak.
