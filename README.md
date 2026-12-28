# إتقان - منصة تعليم القرآن الكريم

منصة لتعليم القرآن الكريم (حفظ وتجويد وتفسير) تربط بين الأدمن والمعلمين والطلاب.

الموقع: https://itqan-quraan.vercel.app

## الأدوار

| الدور | أهم الصلاحيات |
|---|---|
| **الأدمن** | إضافة المعلمين وتعطيلهم، تعيين معلم لكل طالب، الباقات، تقويم الحجوزات، متابعة الأداء، تأكيد التجديد، حذف الحسابات |
| **المعلم** | جدولة الجلسات وإنهاؤها، الحضور، تقدم الحفظ، سجلات المتابعة، الملاحظات والأوسمة، اقتراح تعديل الباقة |
| **الطالب** | عرض الجلسات والانضمام لها، متابعة التقدم والحضور وسجل المتابعة |

المصحف الكامل والإشعارات واسترجاع كلمة المرور متاحة لكل الأدوار.

## التقنيات

- **الواجهة:** React 18 + TypeScript + Vite، مع React Router
- **التصميم:** CSS عادي مع Design Tokens (`src/styles/design-tokens.css`)
- **الحسابات والبيانات:** Firebase Authentication + Cloud Firestore
- **نص المصحف:** AlQuran Cloud API (الرسم العثماني)
- **الاختبارات:** Vitest + Testing Library، ومحاكي Firestore للقواعد
- **النشر:** Vercel، ويعمل كتطبيق PWA

## التشغيل محليًا

```bash
npm install
```

أنشئ ملف `.env.local` بقيم مشروع Firebase (من Project settings ← Your apps):

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

ثم:

```bash
npm run dev
```

## إعداد مشروع Firebase جديد

1. فعّل **Authentication** بطريقة Email/Password، وأنشئ قاعدة **Cloud Firestore**.
2. انشر القواعد والفهارس:

   ```bash
   firebase deploy --only firestore --project <project-id>
   ```

3. لإنشاء أول أدمن: سجّل حسابًا عاديًا من الموقع، ثم غيّر `role` إلى `admin` في مستند المستخدم داخل مجموعة `users` من Firebase Console. المعلمون يضيفهم الأدمن من داخل المنصة.

## الأوامر

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل نسخة التطوير |
| `npm run build` | فحص الأنواع وبناء نسخة النشر |
| `npm test` | اختبارات التطبيق |
| `npm run test:rules` | اختبارات صلاحيات Firestore والفحص المجدول على محاكي محلي (يحتاج Java وFirebase CLI) |

## النشر

الدمج في `main` ينشر التطبيق على Vercel. قواعد Firestore **لا تُنشر معه**، ولازم تتنشر يدويًا بعد أي تعديل عليها:

```bash
firebase deploy --only firestore:rules --project itqan-quraan
```

## هيكل المشروع

```
src/
├── components/     # المكونات المشتركة
├── config/         # خطوات الجولة التعريفية
├── contexts/       # Auth, Toast, Tour
├── hooks/          # قراءة وكتابة بيانات Firestore
├── lib/            # إعداد Firebase وأنواع البيانات
├── pages/          # الصفحات: Admin, Teacher, Student, Shared, Auth, Landing
├── services/       # الإشعارات وبيانات تسجيل الدخول
├── styles/         # ملفات CSS
└── utils/          # الباقات، إحصاءات الجلسات، شروط كلمة المرور
api/, server/       # الفحص المجدول لانتهاء الباقات
firestore.rules     # صلاحيات قاعدة البيانات لكل دور
firestore-tests/    # اختبارات الصلاحيات
```

مجلدات `views/` و`components/` و`services/` و`supabase/` وملفات `App.tsx` و`index.tsx` و`types.ts` في جذر المشروع من نسخة قديمة وغير مستخدمة.

## تنبيه انتهاء الباقة

Vercel Schedules يستدعي `api/quota-check.ts` كل ٣ ساعات (بتوقيت القاهرة). الفحص يحدد الطلاب الذين انتهت جلسات باقتهم، ويرسل إشعارًا للطالب ومعلمه وكل الأدمن مرة واحدة حتى يتأكد التجديد. ونفس الفحص يعمل أيضًا عندما يفتح أي أدمن المنصة.

يحتاج متغيرين في Vercel (Settings ← Environment Variables، بيئة Production فقط):

| المتغير | القيمة |
|---|---|
| `CRON_SECRET` | نص عشوائي طويل، مثلًا ناتج `openssl rand -hex 32` |
| `FIREBASE_SERVICE_ACCOUNT` | محتوى ملف JSON من Firebase Console ← Project settings ← Service accounts ← Generate new private key |

مفتاح الخدمة يتخطى كل صلاحيات Firestore: لا يُرفع على GitHub ولا يوضع في متغير يبدأ بـ `VITE_`. بعد إضافة المتغيرات أو تغييرها لازم إعادة نشر (Redeploy).

## الترخيص

هذا المشروع خاص ومملوك لـ Cortex Studio.
