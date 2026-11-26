# المنصة الإدارية — منظومة الخدمات المرورية الرقمية (ليبيا)

واجهة أمامية فقط (القسم 3 من البرومت). React 18 + TypeScript (strict) + Vite، React Router، TanStack Query، Tailwind CSS (RTL)، Recharts، Leaflet + OpenStreetMap.
كل البيانات تأتي من طبقة بيانات وهمية خلف واجهات Repository، ولا يوجد أي كود خادم.

## التشغيل

المتطلبات: Node.js 20 أو أحدث.

```powershell
cd admin
npm install
npm run dev          # http://localhost:5173
```

| الأمر | الغرض |
|---|---|
| `npm run dev` | خادم التطوير (يظهر فيه لوح «وضع التطوير» لفرض الفشل أو الانقطاع) |
| `npm run build` | فحص الأنواع ثم بناء نسخة الإنتاج في `dist/` |
| `npm run typecheck` | `tsc` بوضع strict |
| `npm run lint` | ESLint بلا أي تحذير (`--max-warnings 0`) |
| `npm test` | اختبارات المكوّنات المشتركة واختبار التكامل للمسار الرئيسي (Vitest + Testing Library) |
| `npm run screenshots` | لقطات 1440×1024 لكل الشاشات في `screenshots/` (يتطلب تشغيل `npm run dev` ومتصفح Edge أو Chrome مثبتاً) |

### حسابات تجريبية (من `src/data/mock/seed.ts`)

| اسم المستخدم | كلمة المرور | الدور | ملاحظة |
|---|---|---|---|
| `admin` | `Admin@2026` | مدير النظام | كل الصلاحيات، ومنها `view_criminal_check` |
| `licenses` | `License@2026` | موظف الرخص | لا يملك `view_criminal_check`: لا يظهر له قسم الحالة الجنائية، ويبقى زر الاعتماد معطّلاً بانتظار مراجعة المختص |
| `exams` | `Exams@2026` | موظف الامتحانات | الامتحانات والتقارير فقط |
| `ops` | `Ops@2026` | موظف العمليات | البلاغات والقوانين |
| `finance` | `Finance@2026` | موظف التحصيل | المخالفات والتقارير |
| `nouri` | `Nouri@2026` | — | حساب موقوف (لاختبار رسالة الإيقاف) |

حسابات رجال المرور (`officer1`…`officer10`) لا تملك أي صلاحية في المنصة، فتظهر لهم رسالة «لا يملك هذا الحساب صلاحية الدخول».

## طبقة البيانات (Data layer)

```
src/data/
  repositories.ts      ← العقود: AuthRepository, UserRepository, LicenseRequestRepository, ExamRepository,
                         DocumentRepository, ViolationRepository, IncidentRepository, LawRepository,
                         SettingsRepository, ReportRepository, NotificationRepository
  errors.ts            ← NetworkError و ApiError (يجب أن يرميها أي تنفيذ)
  index.ts             ← createRepositories(): النقطة الوحيدة لاختيار التنفيذ
  mock/                ← التنفيذ الوهمي (قاعدة بيانات في الذاكرة + بيانات ليبية مولّدة نسبةً لتاريخ اليوم)
```

- كل استدعاء وهمي يمر عبر `simulate()` في `mock/config.ts`: تأخير عشوائي بين 400 و1200ms، ونسخة عميقة من النتيجة.
- **فرض الفشل أو الانقطاع:** في وضع التطوير يظهر لوح أسفل يسار الشاشة فيه: «طبيعي / فرض فشل الطلبات / محاكاة انقطاع الاتصال». الاختيار يُحفظ في `localStorage` (`traffic-admin.mock-mode`) ويُعيد تحميل كل البيانات فوراً.
- **تبديل الطبقة الوهمية بالحقيقية:** اكتب تنفيذاً لواجهة `Repositories` (مثلاً `src/data/http/`) يستدعي الـ REST API ويرمي `NetworkError`/`ApiError`، ثم أضف حالة `'http'` في `createRepositories()` وشغّل التطبيق بـ `VITE_DATA_SOURCE=http`. لا تحتاج أي شاشة إلى تعديل، لأن الشاشات لا تستورد إلا `useRepositories()`.
- الانتقالات الزمنية التي سيقوم بها الخادم (الإصدار التلقائي بعد 7 أيام من نجاح القيادة، وانتهاء الوثائق) تحاكيها `processScheduled()` في `mock/db.ts`.

## هيكل الكود

```
src/
  design/tokens.ts       ← مصدر الحقيقة الوحيد للألوان والمقاسات (Tailwind يُبنى منه ويستبدل القيم الافتراضية بالكامل)
  i18n/ar.json           ← كل النصوص الظاهرة؛ t() مُنمَّط، فالمفتاح الخاطئ خطأ ترجمة (compile error)
  domain/                ← ENUM (مطابقة للقسم 0.7 حرفياً)، النماذج، خريطة الحالات → (نص، لون)
  lib/                   ← التنسيق (العملة، التاريخ، الوقت)، التحقق، useForm، الساعة
  components/ui/         ← المكوّنات المشتركة (القسم 0.5)
  features/<الميزة>/      ← شاشة لكل ميزة + منطقها، ولا تتصل بالبيانات إلا عبر Repositories
  app/                   ← المزوّدات وQueryClient
```

قواعد ESLint خاصة بالمشروع تمنع: أي لون hex خارج `tokens.ts`، وأي نص عربي مكتوب مباشرة داخل JSX، و`any`.

## مكتبات إضافية غير مذكورة في البرومت (مع السبب)

| المكتبة | السبب |
|---|---|
| `@fontsource/ibm-plex-sans-arabic` | تضمين خط IBM Plex Sans Arabic محلياً (400/500/600/700) دون CDN |
| `lucide-react` | أيقونات SVG خفيفة؛ كل أيقونة بلا نص لها `aria-label` |
| `qrcode` | توليد رمز QR حقيقي في معاينة الرخصة |
| `vitest`, `@testing-library/*`, `jsdom` | اختبارات المكوّنات والتكامل (القسم 0.9-8) |
| `playwright-core` | أخذ لقطات الشاشة بالمتصفح المثبّت (لا ينزّل متصفحاً) |

Leaflet يُستخدم مباشرة دون `react-leaflet` لتقليل الاعتماديات.
