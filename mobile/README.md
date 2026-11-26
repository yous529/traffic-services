# تطبيقا المواطن ورجل المرور — Flutter (القسمان 1 و2)

مشروع Flutter واحد بنكهتين (`citizen` و`police`)، وحزمة مشتركة `traffic_core` لنظام التصميم والنماذج والترجمة وطبقة البيانات.
النكهتان منفّذتان: **المواطن** (القسم 1، `lib/main_citizen.dart`) و**رجل المرور** (القسم 2، `lib/main_police.dart`).

```
mobile/
  packages/traffic_core/      ← الحزمة المشتركة
    lib/l10n/app_ar.arb       ← ملف الترجمة الوحيد (كل النصوص)
    lib/src/design/           ← tokens.dart (مصدر الحقيقة)، theme.dart، flavor.dart
    lib/src/domain/           ← ENUM (مطابقة للقسم 0.7)، النماذج، خريطة الحالات (نص ولون)
    lib/src/data/             ← واجهات Repository، الأخطاء، خدمات الجهاز، mock/
    lib/src/widgets/          ← المكوّنات المشتركة (القسم 0.5)
    assets/fonts/             ← IBM Plex Sans Arabic بالأوزان 400/500/600/700 (TTF، رخصة OFL)
  app/                        ← تطبيق Flutter (traffic_mobile)
    lib/main_citizen.dart     ← نقطة دخول نكهة المواطن
    lib/main_police.dart      ← نقطة دخول نكهة رجل المرور
    lib/app/                  ← المزوّدات (Riverpod)، الموجّه (go_router)، لوح التطوير
    lib/citizen/<الميزة>/      ← شاشات المواطن
    lib/police/<الميزة>/       ← شاشات رجل المرور
    lib/shared/               ← ما تشترك فيه النكهتان (قوانين المرور)
    test/                     ← اختبارا التكامل للمسارين الرئيسيين (1.4 و2.3)
    test_screenshots/         ← توليد لقطات الشاشة (390×844)
```

## التشغيل

المتطلبات: Flutter 3.50.1 (مستقر، Dart 3.14). بدءاً من 3.47 صار Material حزمة مستقلة (`material_ui`)، لذا تستورد الشاشات `package:material_ui/material_ui.dart` بدل `package:flutter/material.dart` المهجورة.

```powershell
cd mobile/packages/traffic_core
flutter pub get
flutter gen-l10n
cd ../../app
flutter pub get
flutter run -d edge -t lib/main_citizen.dart                 # المواطن على الويب (Edge/Chrome) في وضع debug مع لوح التطوير
flutter run -d edge -t lib/main_police.dart                  # رجل المرور على الويب
flutter run --flavor police -t lib/main_police.dart          # رجل المرور على أندرويد
flutter build web -t lib/main_citizen.dart                   # نسخة ويب في build/web
flutter run --flavor citizen -t lib/main_citizen.dart        # أندرويد (يتطلب Android SDK)
```

| الأمر (داخل `app/` أو `packages/traffic_core/`) | الغرض |
|---|---|
| `flutter analyze` | بلا أي ملاحظة |
| `flutter test` | في `traffic_core`: اختبار Widget لكل مكوّن مشترك وقواعد العمل. وفي `app`: اختبارا التكامل للمسارين الرئيسيين (1.4 و2.3) |
| `flutter test test_screenshots --update-goldens` | يولّد لقطات كل الشاشات في `app/test_screenshots/goldens/` (والشرطة في `goldens/police/`) |

### بيانات تجريبية (من `traffic_core/lib/src/data/mock/mock_backend.dart`)

| الدخول بـ | كلمة المرور | الحالة |
|---|---|---|
| `0912345678` أو «محمد علي سالم الورفلي» | `Test1234` | معتمد، ولديه رخصة A وطلب B في مرحلة امتحان النظر، وطلب تجديد مرفوض، ومخالفات |
| «أحمد محمد علي الترهوني» | `Test1234` | الاسم مكرر في حسابين، فيطلب التطبيق رقم الهاتف (`0921111111` أو `0942222222`) |
| `0913333333` | `Test1234` | بانتظار الاعتماد |
| `0924444444` | `Test1234` | مرفوض |
| `0915555555` | `Test1234` | موقوف |

رمز التحقق في «نسيت كلمة المرور» هو `123456` في الوضع الوهمي.

**رجل المرور:** الرقم الوظيفي `20100` (دورية طرابلس 1) أو `20113` (دورية بنغازي 1)، وكلمة المرور `Officer@2026`. شاشة المسح فيها في الوضع الوهمي زرّا «محاكاة مسح ناجح» و«محاكاة مسح فاشل». ولتجربة كل حالات الوثيقة بالاستعلام اليدوي:

| الحالة | الاستعلام |
|---|---|
| سارية | الرقم الوطني `119980314527` |
| موقوفة | `120010205874` |
| منتهية | `119870611452` |
| غير موجودة | `A00000001` |

رموز QR موقّعة في الخادم الوهمي، فأي رمز معدَّل يظهر «رمز غير صالح أو مزوّر». والمخالفات التي يسجّلها رجل المرور تظهر للمواطن صاحب الرقم الوطني في تطبيقه، والبلاغات التي يرسلها المواطن تصل إلى «البلاغات الواردة».

## طبقة البيانات الوهمية وتبديلها

- كل الشاشات تقرأ من `repositoriesProvider` في `app/lib/app/providers.dart`، وهو كائن `Repositories` يجمع كل الواجهات.
- التنفيذ الوهمي (`createMockRepositories`) يضيف تأخيراً عشوائياً بين 400 و1200ms (`MockConfig`).
- **لوح التطوير** (زر الحشرة البرتقالي، يظهر في وضع debug فقط) فيه:
  - تبديل الوضع: طبيعي، أو فرض فشل الطلبات، أو محاكاة انقطاع الاتصال.
  - «اعتماد الحسابات المعلّقة»: الاعتماد الوهمي المذكور في القسم 1.4.
  - «تقدّم الطلب النشط خطوة»: يحاكي إجراء الإدارة على الطلب.
- **للتبديل إلى خادم حقيقي:** اكتب تنفيذاً لواجهات `Repositories` يستدعي الـ REST API ويرمي `NetworkException` أو `ApiException`، ثم غيّر سطراً واحداً في `repositoriesProvider`. لا تحتاج أي شاشة إلى تعديل.
- خدمات الجهاز (اختيار الصور، والموقع، والإضاءة، والاتصال، والتخزين المحلي) خلف واجهات في `device_services.dart`، وتنفيذها الحقيقي في `app/lib/app/device_services_impl.dart`.

## مكتبات إضافية غير مذكورة في البرومت (مع السبب)

| المكتبة | السبب |
|---|---|
| `material_ui`، `cupertino_ui` | مكتبتا Material/Cupertino بعد فصلهما عن إطار Flutter (3.47+) |
| `qr_flutter` | رمز QR للرخصة |
| `mobile_scanner` | مسح رمز QR بالكاميرا في تطبيق رجل المرور (مع زر الإضاءة) |
| `flutter_map` + `latlong2` | خريطة OpenStreetMap لتحديد موقع الحادث (المكافئ لـ Leaflet المذكور للمنصة) |
| `image_picker` | التقاط أو اختيار صور المستندات والحادث |
| `geolocator` | زر «موقعي الحالي» |
| `screen_brightness` | رفع الإضاءة عند إبراز الرخصة |
| `shared_preferences` | حفظ الرخص على الجهاز لإبرازها دون دخول ودون إنترنت |
| `url_launcher` | زرا الاتصال بالطوارئ والتواصل مع الإدارة |

الخط محوَّل من حزمة IBM الرسمية `@ibm/plex-sans-arabic@1.1.0` (من WOFF إلى TTF، دون أي تعديل على الخطوط نفسها).
