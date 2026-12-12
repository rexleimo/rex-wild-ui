import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Alert, DataTable, DescriptionList, Form, LocaleProvider, Pagination, Theme, Upload, Calendar, SavedViews, AdvancedFilter } from '../src';

afterEach(cleanup);

it('inherits density and locale across nested themes without replacing explicit labels', () => {
  const table = { caption: 'Models', columns: [{ id: 'name', header: 'Name', cell: (s: string) => s }],
    rows: [] as string[], getRowId: (s: string) => s };
  render(<LocaleProvider locale="zh-CN"><Theme density="compact">
    <Theme><DataTable {...table}/></Theme>
    <DataTable {...table} caption="Override" density="comfortable" empty="Nothing here"/>
    <Pagination page={1} pageCount={3} labels={{ next: '继续' }} onPageChange={() => {}}/>
    <Alert title="Test"/><Alert lang="en-US" title="Other"/>
  </Theme></LocaleProvider>);
  expect(screen.getByRole('region', { name: 'Models' }).getAttribute('data-rw-density')).toBe('compact');
  expect(screen.getByRole('region', { name: 'Override' }).getAttribute('data-rw-density')).toBe('comfortable');
  expect(screen.getByText('暂无数据。')).toBeTruthy();
  expect(screen.getByText('Nothing here')).toBeTruthy();
  expect(screen.getByText('说明')).toBeTruthy();
  expect(screen.getByText('Information')).toBeTruthy();
  expect(screen.getByText('上一页')).toBeTruthy();
  expect(screen.getByText('继续')).toBeTruthy();
});

it('renders English accessible names on the server and preserves unwrapped legacy defaults', () => {
  const example = <>
    <DescriptionList items={[{ label: 'Key', sensitive: true, value: 'secret' }]}/>
    <Calendar value="2026-12-11" onValueChange={() => {}}/>
    <Upload upload={async () => {}}/>
    <SavedViews value={1} storageKey="views" validate={(v): v is number => typeof v === 'number'} onApply={() => {}}/>
    <AdvancedFilter fields={[]} value={{ match: 'all', rules: [] }} onChange={() => {}}/>
  </>;
  const output = renderToStaticMarkup(<LocaleProvider locale="en-US"><Theme>{example}</Theme></LocaleProvider>);
  for (const s of ['lang="en-US"', 'Show Key', 'Previous month', 'Choose file', 'Saved views', 'Add condition']) expect(output).toContain(s);
  expect(output).not.toContain('secret');
  expect(renderToStaticMarkup(example)).toContain('选择文件');
});

it('keeps the 10k index across selection and density updates and invalidates it on row changes', () => {
  const rows = Array.from({ length: 10000 }, (_, i) => String(i));
  const id = vi.fn((v: string) => v);
  const table = (data: string[], ids: Set<string>) => <DataTable caption="Rows" getRowId={id} virtualized
    rows={data} columns={[{ id: 'id', header: 'ID', cell: s => s }]}
    selection={{ ids, onChange: () => {}, rowLabel: v => 'Select ' + v }}/>;
  const { rerender } = render(<Theme>{table(rows, new Set())}</Theme>);
  expect(id).toHaveBeenCalledTimes(rows.length);
  id.mockClear();
  rerender(<Theme density="compact">{table(rows, new Set(['0']))}</Theme>);
  expect(id).not.toHaveBeenCalled();
  expect((screen.getByRole('checkbox', { name: 'Select 0' }) as HTMLInputElement).checked).toBe(true);
  rerender(<Theme>{table(rows.slice(0, 5), new Set())}</Theme>);
  expect(id).toHaveBeenCalledTimes(5);
});

it('uses localized built-in validation without overriding a requiredMessage', () => {
  render(<LocaleProvider locale="zh-CN"><Form onSubmit={() => {}}>
    <Form.Field name="title" label="标题" required>{control => <input {...control}/>}</Form.Field>
    <button>提交</button>
  </Form></LocaleProvider>);
  screen.getByText('提交').click();
  return screen.findByRole('alert').then(alert => { expect(alert.textContent).toBe('此项不能为空'); });
});
