/**
 * Captures every admin screen (normal state + at least one system state) at 1440×1024.
 * Requires the dev server (`npm run dev`) and Microsoft Edge or Chrome installed locally
 * (playwright-core drives the installed browser — nothing is downloaded).
 *
 *   npm run dev            # terminal 1
 *   npm run screenshots    # terminal 2  → ./screenshots/*.png
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = fileURLToPath(new URL('../screenshots/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1024 }, locale: 'ar-LY' });
const taken = [];

const wait = (ms) => page.waitForTimeout(ms);
const settle = async () => {
  await wait(300);
  // wait for skeletons to disappear (mock latency is 400–1200 ms)
  await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 8000 }).catch(() => {});
  await wait(400);
};
async function shot(name, { full = false } = {}) {
  await page.addStyleTag({ content: '[data-dev-panel]{display:none!important}' }).then((h) => (page.__devHide = h));
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: full });
  await page.evaluate(() => document.querySelectorAll('style').forEach((s) => s.textContent?.includes('data-dev-panel') && s.remove()));
  taken.push(name);
  console.log('✓', name);
}
async function setMode(mode) {
  await page.locator('[data-dev-panel] select').selectOption(mode);
  await settle();
}
const nav = async (label) => {
  await page.getByRole('navigation', { name: 'القائمة الرئيسية' }).getByRole('link', { name: label }).click();
  await settle();
};
const closeDrawer = async () => {
  await page.keyboard.press('Escape');
  await wait(300);
};
const toastWait = () => wait(900);

try {
  /* 1. Login */
  await page.goto(`${BASE}/login`);
  await settle();
  await shot('01-login');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await shot('01-login-validation');
  await page.getByLabel('اسم المستخدم').fill('admin');
  await page.getByRole('textbox', { name: 'كلمة المرور' }).fill('wrong-pass1');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await settle();
  await shot('01-login-error');
  await page.getByRole('textbox', { name: 'كلمة المرور' }).fill('Admin@2026');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await page.waitForURL('**/dashboard');

  /* 2. Dashboard (+ loading skeleton) */
  await page.goto(`${BASE}/dashboard`);
  await wait(250);
  await shot('02-dashboard-loading');
  await settle();
  await wait(800);
  await shot('02-dashboard', { full: true });

  /* 3. Accounts */
  await nav('طلبات الحسابات');
  await shot('03-accounts');
  await page.locator('tbody tr').nth(2).click();
  await settle();
  await shot('03-accounts-drawer-duplicate');
  await page.getByRole('button', { name: 'رفض' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'رفض' }).click();
  await shot('03-accounts-reject-validation');
  await page.keyboard.press('Escape');
  await closeDrawer();
  await page.getByPlaceholder('بحث بالاسم أو الرقم الوطني أو الهاتف').fill('لا يوجد اسم كهذا');
  await settle();
  await wait(400);
  await shot('03-accounts-empty');
  await page.getByRole('button', { name: 'مسح التصفية' }).first().click();
  await settle();
  await setMode('offline');
  await shot('03-accounts-offline');
  await setMode('normal');

  /* 4. Licence requests */
  await nav('طلبات الرخص');
  await shot('04-licenses');
  await page.getByLabel('نوع الطلب').selectOption('NEW');
  await page.getByLabel('الحالة', { exact: true }).selectOption('UNDER_REVIEW');
  await settle();
  await page.locator('tbody tr').first().click();
  await settle();
  await shot('04-license-drawer-new');
  await page.getByRole('heading', { name: 'الحالة الجنائية' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await shot('04-license-criminal-review');
  await page.getByRole('radio', { name: 'توجد سوابق', exact: true }).check();
  await page.getByRole('button', { name: 'حفظ المراجعة' }).click();
  await shot('04-license-criminal-note-required');
  await page.getByRole('radio', { name: 'لا توجد سوابق', exact: true }).check();
  await page.getByRole('button', { name: 'حفظ المراجعة' }).click();
  await settle();
  await toastWait();
  await page.getByRole('button', { name: 'اعتماد وتحديد موعد امتحان النظر' }).click();
  await settle();
  await shot('04-license-eye-slot-picker');
  await page.keyboard.press('Escape');
  await closeDrawer();
  await page.getByLabel('نوع الطلب').selectOption('CONVERSION');
  await settle();
  await page.locator('tbody tr').first().click();
  await settle();
  await shot('04-license-conversion');
  await closeDrawer();
  await setMode('fail');
  await shot('04-licenses-error');
  await setMode('normal');

  /* 5. Exams */
  await nav('الامتحانات');
  await shot('05-exams', { full: true });
  await page.getByRole('button', { name: /^تسجيل نتيجة/ }).first().click();
  await page.getByRole('radio', { name: 'ناجح', exact: true }).check();
  await shot('05-exams-record-result');
  await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
  await settle();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('05-exams-auto-booking');
  await page.getByRole('button', { name: 'إضافة موعد' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
  await shot('05-exams-add-slot-validation');
  await page.keyboard.press('Escape');

  /* 6. Issuance */
  await nav('إصدار الرخص والسجلات');
  await shot('06-issuance-awaiting');
  await page.getByRole('tab', { name: 'الرخص المصدرة' }).click();
  await settle();
  await shot('06-issuance-issued');
  await page.locator('tbody tr').first().click();
  await settle();
  await wait(500);
  await shot('06-issuance-document');
  await page.getByRole('button', { name: 'إيقاف الوثيقة' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'التالي' }).click();
  await shot('06-issuance-suspend-validation');
  await page.keyboard.press('Escape');
  await closeDrawer();

  /* 7. Violations */
  await nav('المخالفات والتحصيل');
  await shot('07-violations');
  await page.getByRole('tab', { name: 'عمليات السداد' }).click();
  await settle();
  await shot('07-payments');

  /* 8. Incidents */
  await nav('البلاغات والعمليات');
  await wait(2500);
  await shot('08-incidents');
  await page.locator('ul li button[aria-pressed]').first().click();
  await settle();
  await wait(1200);
  await shot('08-incident-details', { full: true });
  await page.getByRole('button', { name: 'إسناد يدوي' }).first().click();
  await settle();
  await shot('08-incident-manual-assign');
  await page.keyboard.press('Escape');

  /* 9. Laws */
  await nav('قوانين المرور');
  await shot('09-laws');
  await page.getByRole('button', { name: 'إضافة مادة' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
  await shot('09-laws-add-validation');
  await page.keyboard.press('Escape');

  /* 10. Users & permissions */
  await nav('المستخدمون والصلاحيات');
  await shot('10-users');
  await page.getByRole('tab', { name: 'مصفوفة الصلاحيات' }).click();
  await settle();
  await shot('10-permissions-matrix', { full: true });

  /* 11. Reports */
  await nav('التقارير والإحصائيات');
  await shot('11-reports-criteria');
  await page.getByRole('button', { name: 'عرض التقرير' }).click();
  await settle();
  await shot('11-reports-preview');

  /* 12. Settings */
  await nav('الإعدادات');
  await shot('12-settings', { full: true });

  /* 13. Notifications, global search, not found */
  await page.getByRole('button', { name: /^الإشعارات/ }).click();
  await settle();
  await shot('13-notifications');
  await page.keyboard.press('Escape');
  await page.mouse.click(700, 500);
  await page.getByLabel('البحث العام').fill('2026');
  await settle();
  await wait(600);
  await shot('13-global-search');
  await page.goto(`${BASE}/unknown-page`);
  await settle();
  await shot('13-not-found');

  /* 14. Permissions: licence officer has no view_criminal_check */
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'تسجيل الخروج' }).click();
  await page.waitForURL('**/login');
  await settle();
  await page.getByLabel('اسم المستخدم').fill('licenses');
  await page.getByRole('textbox', { name: 'كلمة المرور' }).fill('License@2026');
  await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  await settle();
  await nav('طلبات الرخص');
  await page.getByLabel('نوع الطلب').selectOption('NEW');
  await page.getByLabel('الحالة', { exact: true }).selectOption('UNDER_REVIEW');
  await settle();
  await page.locator('tbody tr').nth(1).click();
  await settle();
  await shot('14-license-officer-no-criminal-permission');
} catch (error) {
  console.error('Screenshot run stopped:', error);
  await page.screenshot({ path: `${OUT}_failure.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  console.log(`${taken.length} screenshots in ${OUT}`);
  await browser.close();
}
