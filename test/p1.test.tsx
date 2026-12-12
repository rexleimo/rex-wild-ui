import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AIChat, Artifact, SavedViews, Upload, estimateTokens, matchesFilter, tableCsv, validFilter, type FilterField, type FilterGroup } from '../src';

afterEach(() => { cleanup(); localStorage.clear(); });

it('exports only visible columns in table order with escaped values and spreadsheet-safe strings', () => {
  const csv = tableCsv(['  =1+1,"x"\ny'], [
    { id: 'a', header: 'A', value: () => -2 },
    { id: 'b', header: 'B', value: row => row },
    { id: 'c', header: 'C', value: () => 'private' },
    { id: 'd', header: 'D', pinned: 'left', value: () => '+123' },
  ], { hiddenColumnIds: new Set(['c']), columnOrder: ['b','a'] });
  expect(csv).toBe('\uFEFF"D","B","A"\r\n"\'+123","\'  =1+1,""x""\ny","-2"');
});

it('validates saved rules and evaluates inclusive ranges, missing values and AND/OR', () => {
  const fields: FilterField<number | undefined>[] = [
    { id: 'count', type: 'range', label: 'Count', read: n => n },
    { id: 'state', type: 'enum', label: 'State', options: ['on','off'], read: () => 'off' },
  ];
  const range = { field: 'count', value: '0', upper: '5' };
  const group: FilterGroup = { match: 'all', rules: [range, { field: 'state', value: 'on', upper: '' }] };
  expect(validFilter(fields, group)).toBe(true);
  expect(matchesFilter(0, fields, group)).toBe(false);
  for (const n of [0,5]) expect(matchesFilter(n, fields, { ...group, match: 'any' })).toBe(true);
  expect(matchesFilter(undefined, fields, { ...group, match: 'any' })).toBe(false);
  for (const patch of [{ value: '6' }, { field: 'old' }, { value: 'NaN' }, { value: '', upper: '' }]) {
    expect(validFilter(fields, { ...group, rules: [{ ...range, ...patch }] })).toBe(false);
  }
});

it('ignores invalid stored views and keeps valid snapshots', async () => {
  localStorage.setItem('views', JSON.stringify([{ name: 'broken', value: null }, { name: 'ok', value: 3 }]));
  const apply = vi.fn();
  render(<SavedViews storageKey="views" value={0} validate={(v): v is number => typeof v === 'number'} onApply={apply}/>);
  expect(screen.queryByText('broken')).toBeNull();
  await userEvent.click(screen.getByText('应用'));
  expect(apply).toHaveBeenCalledWith(3);
});

it('aborts replaced uploads and ignores late callbacks', async () => {
  const callbacks: Array<{ signal: AbortSignal; report: (n: number) => void; resolve: () => void }> = [];
  const { container, unmount } = render(<Upload upload={(_, options) =>
    new Promise(resolve => callbacks.push({ ...options, resolve }))}/>);
  const input = container.querySelector('input')!;
  for (const name of ['first','second']) await userEvent.upload(input, new File([], name));
  expect(callbacks[0].signal.aborted).toBe(true);
  callbacks[0].report(80);
  callbacks[0].resolve();
  expect(screen.getByText('second')).toBeTruthy();
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  unmount();
  expect(callbacks[1].signal.aborted).toBe(true);
});

it('falls back to raw text for invalid JSON', async () => {
  render(<Artifact part={{ type: 'artifact', id: 'a', kind: 'json', title: 'Sample', version: 1, content: '{oops' }}/>);
  await userEvent.click(screen.getByText('预览'));
  expect(screen.getByText(/格式无效/)).toBeTruthy();
  expect(screen.getByText('{oops')).toBeTruthy();
});

it('counts history, attachments and references and excludes history from the actual request on opt-out', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  expect(estimateTokens('abcd汉')).toBe(2);
  render(<AIChat contextWindow={4} countTokens={s => s.length}
    initialSession={{ turns: [{ prompt: { text: 'x' }, answers: [{ parts: [{ id: 'a', type: 'text', markdown: 'y' }] }], selected: 0 }],
      draft: { text: 'a', references: [{ id: 'one', label: 'one', content: 'b' }], attachments: [{ id: 'two', name: 'two', content: 'c' }] } }}
    stream={async function* ({ messages }) { send(messages); yield 'ok'; }}/>);
  await user.click(screen.getByText('发送'));
  expect(send).not.toHaveBeenCalled();
  await user.click(screen.getByText('携带历史'));
  await user.click(screen.getByText('发送'));
  expect(send.mock.calls[0][0]).toHaveLength(1);
  expect(send.mock.calls[0][0][0].content).toBe('a');
});
