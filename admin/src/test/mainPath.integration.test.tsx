/**
 * Integration test for the admin main path (spec §3.3):
 * login → approve an account → open a new licence request → save the criminal review →
 * approve with an eye-exam slot → record eye PASS (driving auto-booked) →
 * record driving PASS → request appears under "awaiting issuance".
 */
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AppProviders } from '../app/AppProviders';
import { createMockRepositories } from '../data/mock';
import { clock } from '../lib/clock';
import { daysBetween, parseDisplayDate, todayIso } from '../lib/format';

const T = { timeout: 8000 };

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: false } } });
  render(
    <AppProviders repositories={createMockRepositories()} queryClient={queryClient}>
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>,
  );
}

const nav = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
  await user.click(within(screen.getByRole('navigation', { name: 'القائمة الرئيسية' })).getByRole('link', { name: new RegExp(label) }));
  await screen.findByRole('heading', { level: 1, name: label }, T);
};

describe('admin main path', () => {
  it('runs from login to "awaiting issuance"', async () => {
    const user = userEvent.setup();
    renderApp();

    // 1. Login
    await user.type(await screen.findByRole('textbox', { name: /اسم المستخدم/ }, T), 'admin');
    await user.type(screen.getByLabelText(/كلمة المرور/, { selector: 'input' }), 'Admin@2026');
    await user.click(screen.getByRole('button', { name: 'تسجيل الدخول' }));
    await screen.findByRole('heading', { level: 1, name: 'لوحة المعلومات' }, T);

    // 2. Approve an account
    await nav(user, 'طلبات الحسابات');
    const accountRows = await screen.findAllByRole('row', { name: /فتح التفاصيل/ }, T);
    await user.click(accountRows[0] as HTMLElement);
    const accountDrawer = await screen.findByRole('dialog', { name: /طلب حساب/ }, T);
    await user.click(await within(accountDrawer).findByRole('button', { name: 'اعتماد' }, T));
    const confirm = await screen.findByRole('dialog', { name: 'اعتماد الحساب' });
    await user.click(within(confirm).getByRole('button', { name: 'اعتماد' }));
    expect(await screen.findByText('تم اعتماد الحساب. سيتم إرسال رسالة نصية للمواطن.', {}, T)).toBeInTheDocument();

    // 3. Open a new licence request under review
    await nav(user, 'طلبات الرخص');
    await user.selectOptions(await screen.findByRole('combobox', { name: 'نوع الطلب' }, T), 'NEW');
    await user.selectOptions(screen.getByRole('combobox', { name: 'الحالة' }), 'UNDER_REVIEW');
    await waitFor(() => expect(screen.getAllByRole('row', { name: /فتح التفاصيل/ }).length).toBeLessThanOrEqual(11), T);
    const requestRow = screen.getAllByRole('row', { name: /فتح التفاصيل/ })[0] as HTMLElement;
    await user.click(requestRow);
    const drawer = await screen.findByRole('dialog', { name: /^طلب \d+/ }, T);
    const requestNo = /طلب (\d+)/.exec(within(drawer).getByRole('heading', { level: 2, name: /^طلب \d+/ }).textContent ?? '')?.[1] ?? '';
    expect(requestNo).toMatch(/^\d{10}$/);

    // approval is blocked until the criminal review is saved
    const approve = await within(drawer).findByRole('button', { name: 'اعتماد وتحديد موعد امتحان النظر' }, T);
    expect(approve).toBeDisabled();
    expect(within(drawer).getByText('لا يمكن الاعتماد قبل حفظ مراجعة الحالة الجنائية.')).toBeInTheDocument();

    // 4. Save the criminal review ("HAS_RECORD" requires a note → choose "CLEAR")
    await user.click(within(drawer).getByRole('radio', { name: 'توجد سوابق' }));
    await user.click(within(drawer).getByRole('button', { name: 'حفظ المراجعة' }));
    expect(await within(drawer).findByText('الملاحظة إلزامية عند اختيار «توجد سوابق»')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('radio', { name: 'لا توجد سوابق' }));
    await user.click(within(drawer).getByRole('button', { name: 'حفظ المراجعة' }));
    expect(await screen.findByText('تم حفظ مراجعة الحالة الجنائية.', {}, T)).toBeInTheDocument();

    // 5. Approve and pick an eye-exam slot
    await waitFor(() => expect(within(drawer).getByRole('button', { name: 'اعتماد وتحديد موعد امتحان النظر' })).toBeEnabled(), T);
    await user.click(within(drawer).getByRole('button', { name: 'اعتماد وتحديد موعد امتحان النظر' }));
    const slotDialog = await screen.findByRole('dialog', { name: 'اختيار موعد امتحان النظر' }, T);
    const slots = await within(slotDialog).findAllByRole('radio', {}, T);
    await user.click(slots[0] as HTMLElement);
    await user.click(within(slotDialog).getByRole('button', { name: 'اعتماد وتحديد موعد امتحان النظر' }));
    const approved = await screen.findByText(/تم اعتماد الطلب وتحديد موعد امتحان النظر بتاريخ (\d{2}\/\d{2}\/\d{4})/, {}, T);
    const eyeDate = parseDisplayDate(/(\d{2}\/\d{2}\/\d{4})/.exec(approved.textContent ?? '')?.[1] ?? '') ?? todayIso();

    // the exam may be today or later: move the clock to the exam day
    clock.advanceDays(Math.max(0, daysBetween(todayIso(), eyeDate)));

    // 6. Record eye PASS → driving exam is booked automatically
    await nav(user, 'الامتحانات');
    await user.click(await screen.findByRole('button', { name: `تسجيل نتيجة — ${requestNo}` }, T));
    let resultDialog = await screen.findByRole('dialog', { name: new RegExp(`امتحان النظر — ${requestNo}`) });
    await user.click(within(resultDialog).getByRole('radio', { name: 'ناجح' }));
    await user.click(within(resultDialog).getByRole('button', { name: 'حفظ' }));
    const bookedText = (await screen.findAllByText(/تم حجز امتحان القيادة تلقائياً بتاريخ/, {}, T))[0]?.textContent ?? '';
    const drivingDate = parseDisplayDate(/(\d{2}\/\d{2}\/\d{4})/.exec(bookedText)?.[1] ?? '');
    expect(drivingDate).not.toBeNull();

    // 7. On the driving-exam day, record driving PASS
    clock.advanceDays(daysBetween(todayIso(), drivingDate ?? todayIso()));
    await nav(user, 'لوحة المعلومات');
    await nav(user, 'الامتحانات');
    await user.click(await screen.findByRole('button', { name: `تسجيل نتيجة — ${requestNo}` }, T));
    resultDialog = await screen.findByRole('dialog', { name: new RegExp(`امتحان القيادة — ${requestNo}`) });
    await user.click(within(resultDialog).getByRole('radio', { name: 'ناجح' }));
    await user.click(within(resultDialog).getByRole('button', { name: 'حفظ' }));
    expect((await screen.findAllByText(/ستصدر الرخصة تلقائياً بتاريخ/, {}, T)).length).toBeGreaterThan(0);

    // 8. The request is now listed under "awaiting issuance"
    await nav(user, 'إصدار الرخص والسجلات');
    expect(await screen.findByRole('row', { name: new RegExp(requestNo) }, T)).toBeInTheDocument();
  }, 60_000);
});
