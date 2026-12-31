import { groupDataByPeriod, periodDates } from '@/components/ChartFilters';

const now = new Date(2026, 4, 15, 14, 0);
const inside = (date: Date, { start, end }: { start: Date; end: Date }) => date >= start && date <= end;

it('o mês passado vai até o fim do último dia', () => {
  const range = periodDates('lastmonth', '', '', now);
  expect(inside(new Date(2026, 3, 1, 0, 0), range)).toBe(true);
  expect(inside(new Date(2026, 3, 30, 22, 30), range)).toBe(true);
  expect(inside(new Date(2026, 4, 1, 0, 0), range)).toBe(false);
});

it('as datas escolhidas incluem o primeiro e o último dia inteiros', () => {
  const range = periodDates('custom', '2026-05-10', '2026-05-10', now);
  expect(inside(new Date(2026, 4, 10, 0, 0), range)).toBe(true);
  expect(inside(new Date(2026, 4, 10, 23, 59), range)).toBe(true);
  expect(inside(new Date(2026, 4, 9, 23, 59), range)).toBe(false);
});

it('agrupa a venda da noite no dia em que ela aconteceu', () => {
  expect(groupDataByPeriod([{ date: new Date(2026, 4, 10, 23, 30), value: 2 }], 'daily')).toEqual([{ label: '2026-05-10', value: 2 }]);
});
