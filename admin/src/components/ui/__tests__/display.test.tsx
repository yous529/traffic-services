import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Card, DefinitionList, KpiCard, Stepper, Tabs, Timeline } from '../layout';
import { FileUpload } from '../FileUpload';
import { EmptyState, ErrorState, OfflineState, QueryState, TableSkeleton } from '../states';
import { NetworkError } from '../../../data/errors';
import { ConfirmDialog, Drawer, Modal, ZoomableImage } from '../overlays';
import { ToastProvider } from '../Toast';
import { useToast } from '../toast-context';
import { DataTable, type Column } from '../DataTable';

describe('Card / DefinitionList / KpiCard', () => {
  it('renders titles and values', () => {
    render(
      <Card title="بيانات">
        <DefinitionList items={[{ label: 'المدينة', value: 'طرابلس' }]} />
        <KpiCard label="حسابات معلّقة" value={14} />
      </Card>,
    );
    expect(screen.getByRole('heading', { name: 'بيانات' })).toBeInTheDocument();
    expect(screen.getByText('طرابلس')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
  });
});

describe('Stepper', () => {
  it('shows step number, progress and a back button after the first step', async () => {
    const onBack = vi.fn();
    render(<Stepper steps={['المعايير', 'المعاينة']} current={1} onBack={onBack} />);
    expect(screen.getByText('الخطوة 2 من 2')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    await userEvent.click(screen.getByRole('button', { name: 'رجوع' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('has no back button on the first step', () => {
    render(<Stepper steps={['أ', 'ب']} current={0} onBack={() => {}} />);
    expect(screen.queryByRole('button', { name: 'رجوع' })).not.toBeInTheDocument();
  });
});

describe('Timeline', () => {
  it('distinguishes done, current and upcoming stages', () => {
    render(
      <Timeline
        items={[
          { id: '1', title: 'قيد المراجعة', state: 'done' },
          { id: '2', title: 'موعد امتحان النظر محدد', state: 'current' },
          { id: '3', title: 'مصدرة', state: 'upcoming' },
        ]}
      />,
    );
    expect(screen.getByText(/قيد المراجعة/)).toHaveTextContent('مكتملة');
    expect(screen.getByText(/موعد امتحان النظر محدد/)).toHaveTextContent('الحالية');
    expect(screen.getByText(/مصدرة/)).toHaveTextContent('قادمة');
  });
});

describe('Tabs', () => {
  it('switches tabs', async () => {
    const onChange = vi.fn();
    render(<Tabs label="تبويب" value="a" onChange={onChange} tabs={[{ value: 'a', label: 'الأول' }, { value: 'b', label: 'الثاني' }]} />);
    expect(screen.getByRole('tab', { name: 'الأول' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'الثاني' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('FileUpload', () => {
  it('renders all five states', () => {
    const { rerender, container } = render(<FileUpload label="شهادة الميلاد" state={{ status: 'empty' }} onSelect={() => {}} />);
    expect(screen.getByText('اسحب الملف هنا أو اضغط للاختيار')).toBeInTheDocument();
    rerender(<FileUpload label="شهادة الميلاد" state={{ status: 'uploading', progress: 40, fileName: 'a.jpg' }} onSelect={() => {}} />);
    expect(screen.getByText('جارٍ الرفع 40%')).toBeInTheDocument();
    rerender(<FileUpload label="شهادة الميلاد" state={{ status: 'uploaded', fileName: 'a.jpg', previewUrl: 'data:image/png;base64,' }} onSelect={() => {}} />);
    expect(screen.getByRole('img', { name: 'معاينة الملف' })).toBeInTheDocument();
    rerender(<FileUpload label="شهادة الميلاد" state={{ status: 'rejected', fileName: 'a.jpg', reason: 'شهادة الميلاد صادرة منذ أكثر من سنة' }} onSelect={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('شهادة الميلاد صادرة منذ أكثر من سنة');
    const onRetry = vi.fn();
    rerender(<FileUpload label="شهادة الميلاد" state={{ status: 'failed', fileName: 'a.jpg' }} onSelect={() => {}} onRetry={onRetry} />);
    expect(container.querySelector('[data-state="failed"]')).not.toBeNull();
    screen.getByRole('button', { name: 'إعادة المحاولة' }).click();
    expect(onRetry).toHaveBeenCalled();
  });

  it('passes the selected file', async () => {
    const onSelect = vi.fn();
    render(<FileUpload label="صورة شخصية" state={{ status: 'empty' }} onSelect={onSelect} />);
    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText('صورة شخصية'), file);
    expect(onSelect).toHaveBeenCalledWith(file);
  });
});

describe('system states', () => {
  it('Empty, error and offline states offer actions', async () => {
    const retry = vi.fn();
    render(
      <>
        <EmptyState />
        <ErrorState onRetry={retry} />
        <OfflineState onRetry={retry} />
        <TableSkeleton />
      </>,
    );
    expect(screen.getByText('لا توجد بيانات')).toBeInTheDocument();
    expect(screen.getByText('حدث خطأ غير متوقع')).toBeInTheDocument();
    expect(screen.getByText('تعذّر الاتصال')).toBeInTheDocument();
    expect(screen.getByTestId('table-skeleton')).toBeInTheDocument();
    for (const b of screen.getAllByRole('button', { name: 'إعادة المحاولة' })) await userEvent.click(b);
    expect(retry).toHaveBeenCalledTimes(2);
  });

  it('QueryState picks the right state', () => {
    const base = { refetch: () => {}, error: null };
    const { rerender } = render(<QueryState query={{ ...base, data: undefined, isPending: true, isError: false }} skeleton={<p>تحميل</p>}>{() => null}</QueryState>);
    expect(screen.getByText('تحميل')).toBeInTheDocument();
    rerender(<QueryState query={{ ...base, data: undefined, isPending: false, isError: true, error: new NetworkError() }} skeleton={null}>{() => null}</QueryState>);
    expect(screen.getByText('تعذّر الاتصال')).toBeInTheDocument();
    rerender(<QueryState query={{ ...base, data: undefined, isPending: false, isError: true, error: new Error('x') }} skeleton={null}>{() => null}</QueryState>);
    expect(screen.getByText('حدث خطأ غير متوقع')).toBeInTheDocument();
    rerender(<QueryState query={{ ...base, data: [], isPending: false, isError: false }} skeleton={null} isEmpty={(d: number[]) => d.length === 0}>{() => null}</QueryState>);
    expect(screen.getByText('لا توجد بيانات')).toBeInTheDocument();
    rerender(<QueryState query={{ ...base, data: [1], isPending: false, isError: false }} skeleton={null} isEmpty={(d: number[]) => d.length === 0}>{(d) => <p>{`عدد ${d.length}`}</p>}</QueryState>);
    expect(screen.getByText('عدد 1')).toBeInTheDocument();
  });
});

describe('overlays', () => {
  it('Modal closes with Escape and the close button', async () => {
    const onClose = vi.fn();
    render(
      <Modal open title="نافذة" onClose={onClose}>
        <p>محتوى</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'نافذة' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'إغلاق' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ConfirmDialog confirms and cancels', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<ConfirmDialog open title="تأكيد" body="متأكد؟" onConfirm={onConfirm} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'تأكيد' }));
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(onConfirm).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('Drawer renders title, body and footer', () => {
    render(
      <Drawer open title="طلب" onClose={() => {}} footer={<button type="button">اعتماد</button>}>
        <p>تفاصيل</p>
      </Drawer>,
    );
    expect(screen.getByRole('dialog', { name: 'طلب' })).toHaveTextContent('تفاصيل');
    expect(screen.getByRole('button', { name: 'اعتماد' })).toBeInTheDocument();
  });

  it('ZoomableImage enlarges on click', async () => {
    render(<ZoomableImage src="data:image/png;base64," alt="شهادة الميلاد" />);
    await userEvent.click(screen.getByRole('button', { name: 'تكبير الصورة: شهادة الميلاد' }));
    expect(screen.getByRole('dialog', { name: 'شهادة الميلاد' })).toBeInTheDocument();
  });
});

describe('Toast', () => {
  it('shows success, warning and error messages', async () => {
    function Trigger() {
      const toast = useToast();
      return (
        <>
          <button type="button" onClick={() => toast.success('تم الحفظ')}>s</button>
          <button type="button" onClick={() => toast.warning('انتبه')}>w</button>
          <button type="button" onClick={() => toast.error('فشل')}>e</button>
        </>
      );
    }
    render(
      <ToastProvider durationMs={1000}>
        <Trigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByText('s'));
    await userEvent.click(screen.getByText('w'));
    await userEvent.click(screen.getByText('e'));
    expect(screen.getAllByRole('status')).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('فشل');
    await act(() => new Promise((r) => setTimeout(r, 1100)));
    expect(screen.queryByText('تم الحفظ')).not.toBeInTheDocument();
  });
});

describe('DataTable', () => {
  interface Row {
    id: string;
    name: string;
  }
  const columns: Column<Row>[] = [{ key: 'name', header: 'الاسم', render: (r) => r.name, sortable: true }];
  const list = {
    searchInput: '',
    setSearchInput: () => {},
    filters: {},
    setFilter: () => {},
    sortBy: undefined,
    sortDir: 'asc' as const,
    toggleSort: vi.fn(),
    page: 1,
    setPage: vi.fn(),
    params: { page: 1, pageSize: 25 },
    isFiltered: false,
    clear: () => {},
  };
  const base = { isPending: false, isError: false, error: null, refetch: () => {} };

  it('renders rows, sorting and server pagination', async () => {
    const onRowClick = vi.fn();
    render(
      <DataTable
        caption="جدول"
        columns={columns}
        list={list}
        rowKey={(r) => r.id}
        rowLabel={(r) => r.name}
        onRowClick={onRowClick}
        query={{ ...base, data: { items: [{ id: '1', name: 'محمد' }], total: 60, page: 1, pageSize: 25 } }}
      />,
    );
    expect(screen.getByText('صفحة 1 من 3', { selector: 'span' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'فرز حسب الاسم' }));
    expect(list.toggleSort).toHaveBeenCalledWith('name');
    await userEvent.click(screen.getByRole('button', { name: /التالي/ }));
    expect(list.setPage).toHaveBeenCalledWith(2);
    await userEvent.click(screen.getByRole('row', { name: /محمد/ }));
    expect(onRowClick).toHaveBeenCalled();
  });

  it('shows the empty state', () => {
    render(<DataTable caption="جدول" columns={columns} rowKey={(r) => r.id} query={{ ...base, data: { items: [], total: 0, page: 1, pageSize: 25 } }} />);
    expect(screen.getByText('لا توجد بيانات')).toBeInTheDocument();
  });
});
