# العطار × جليل

## الإعداد (مرة واحدة)
1. أنشئ مشروعًا مجانيًا في Supabase.
2. افتح `supabase/schema.sql`، وعدّل البريدين في آخر الملف (`PUT_YOUSEF_EMAIL` و`PUT_GALIL_EMAIL`)، ثم شغّله كاملًا في SQL Editor.
3. من Project Settings > API انسخ `Project URL` و`anon public key`.
4. في Supabase > Authentication > URL Configuration: ضع رابط الموقع المنشور في Site URL وRedirect URLs (لتأكيد البريد واستعادة كلمة المرور).
5. أنشئ الحسابين من شاشة "إنشاء الحساب لأول مرة" بالبريدين المعتمدين فقط.

## النشر على Cloudflare (Workers)
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Variables (من نوع Build): `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY`
  (المتغيرات تُحقن وقت الـ Build، فأعد النشر بعد أي تغيير فيها.)

## تشغيل محلي
```
cp .env.example .env.local   # ثم املأ القيمتين
npm install
npm run dev
```
