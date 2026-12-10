# مكتب الوكالة الذكية

واجهة عربية ومكتبة تشغيل مستقلة لخمسة عشر موظفاً ذكياً مع موجات عمل وتقارير وإشعارات.

## التشغيل

شغل `start-office.bat` أو نفذ:

```bash
npm start
```

افتح `http://localhost:3456`.

## الذكاء والإشعارات

انسخ `.env.example` إلى `.env` وأضف مفتاح مزود مدعوم:

- `OPENAI_API_KEY`
- `GEMINI_API_KEY`
- `GROQ_API_KEY`
- `OPENROUTER_API_KEY`
- `GITHUB_TOKEN`

يُفضّل OpenAI عند وجود أكثر من مفتاح. استخدام OpenAI API قد يُحاسب بشكل منفصل عن اشتراك ChatGPT. بدون مفاتيح يعمل النظام بالمحرك التجريبي الذكي.

للنشر العام، اضبط `NODE_ENV=production` و`OFFICE_PASSWORD`، وضع الخادم خلف وكيل HTTPS. استخدم كلمة مرور قوية، ولا تضعها في GitHub.

الإشعارات متاحة عبر تيليجرام وDiscord وntfy واتساب CallMeBot من صفحة الإعدادات.
