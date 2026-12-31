import { isEventUpcoming, parseEventDate } from '@/utils/dateUtils';

it('um valor que não é data não derruba a página', () => {
  for (const value of [123, {}, ['2027-01-01'], true] as never[]) {
    expect(parseEventDate(value)).toBeNull();
    expect(isEventUpcoming(value)).toBe(true);
  }
});
