import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, IconButton } from '../Button';
import { DateField, NumberField, PasswordField, RadioGroup, SelectField, TextArea, TextField, Toggle } from '../fields';
import { StatusBadge, CountBadge } from '../StatusBadge';

describe('Button', () => {
  it('fires onClick in the normal state', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>حفظ</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is disabled and busy while loading, so it cannot be double-submitted', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        حفظ
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it.each(['primary', 'secondary', 'text', 'danger'] as const)('renders the %s variant from tokens', (variant) => {
    render(<Button variant={variant}>زر</Button>);
    expect(screen.getByRole('button').className).toMatch(/bg-(primary|surface|transparent|danger)/);
  });

  it('icon-only buttons carry an accessible label', () => {
    render(<IconButton label="إغلاق" icon={<span />} />);
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeInTheDocument();
  });
});

describe('form fields', () => {
  it('TextField shows its error under the field and marks it invalid', () => {
    render(<TextField label="الاسم" value="" onChange={() => {}} error="هذا الحقل مطلوب" />);
    const input = screen.getByRole('textbox', { name: /الاسم/ });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('هذا الحقل مطلوب');
  });

  it('NumberField is numeric and left-to-right', () => {
    render(<NumberField label="السعة" value="20" onChange={() => {}} />);
    const input = screen.getByRole('textbox', { name: 'السعة' });
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(input).toHaveAttribute('dir', 'ltr');
  });

  it('PasswordField toggles visibility with a labelled button', async () => {
    render(<PasswordField label="كلمة المرور" value="Secret12" onChange={() => {}} />);
    const input = screen.getByLabelText('كلمة المرور', { selector: 'input' });
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'إظهار كلمة المرور' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'إخفاء كلمة المرور' })).toBeInTheDocument();
  });

  it('DateField keeps the dd/mm/yyyy text typed by the user', async () => {
    function Harness() {
      const [value, setValue] = useState('');
      return <DateField label="التاريخ" value={value} onChange={setValue} />;
    }
    render(<Harness />);
    const input = screen.getByRole('textbox', { name: 'التاريخ' });
    await userEvent.type(input, '25/11/2026');
    expect(input).toHaveValue('25/11/2026');
    expect(screen.getByRole('button', { name: 'فتح التقويم' })).toBeInTheDocument();
  });

  it('SelectField renders the placeholder and options', async () => {
    const onChange = vi.fn();
    render(<SelectField label="المدينة" value="" onChange={onChange} placeholder="الكل" options={[{ value: 'طرابلس', label: 'طرابلس' }]} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'المدينة' }), 'طرابلس');
    expect(onChange).toHaveBeenCalledWith('طرابلس');
  });

  it('TextArea forwards typed text', async () => {
    const onChange = vi.fn();
    render(<TextArea label="ملاحظة" value="" onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'ملاحظة' }), 'أ');
    expect(onChange).toHaveBeenCalledWith('أ');
  });

  it('RadioGroup selects an option and shows its error', async () => {
    const onChange = vi.fn();
    render(
      <RadioGroup
        legend="النتيجة"
        name="r"
        value=""
        onChange={onChange}
        error="هذا الحقل مطلوب"
        options={[
          { value: 'PASS', label: 'ناجح' },
          { value: 'FAIL', label: 'راسب' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'راسب' }));
    expect(onChange).toHaveBeenCalledWith('FAIL');
    expect(screen.getByRole('alert')).toHaveTextContent('هذا الحقل مطلوب');
  });

  it('Toggle is a labelled switch', async () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="صلاحية" />);
    const toggle = screen.getByRole('switch', { name: 'صلاحية' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('StatusBadge', () => {
  it('maps a request status to its text and tone', () => {
    render(<StatusBadge kind="request" value="AWAITING_ISSUANCE" />);
    const badge = screen.getByText('بانتظار الإصدار');
    expect(badge).toHaveAttribute('data-tone', 'accent');
  });

  it('always shows text (meaning never depends on colour alone)', () => {
    render(<StatusBadge kind="account" value="REJECTED" />);
    expect(screen.getByText('مرفوض')).toHaveAttribute('data-tone', 'danger');
  });

  it('CountBadge hides at zero and labels its count', () => {
    const { rerender } = render(<CountBadge count={0} label="لا شيء" />);
    expect(screen.queryByLabelText('لا شيء')).not.toBeInTheDocument();
    rerender(<CountBadge count={4} label="4 بانتظار إجراء" />);
    expect(screen.getByLabelText('4 بانتظار إجراء')).toHaveTextContent('4');
  });
});
