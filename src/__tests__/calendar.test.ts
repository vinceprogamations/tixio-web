import { calendarEvent } from '@/utils/calendar';

const event = { name: 'Rock, Rua; e Sol', date: '2026-12-31', location: 'Praça, Centro', description: 'Linha 1\nLinha 2' };
const links = calendarEvent(event)!;

it('marca o dia inteiro, porque o evento não tem horário', () => {
  expect(links.google).toContain('dates=20261231/20270101');
  expect(links.outlook).toContain('startdt=2026-12-31&enddt=2027-01-01&allday=true');
  expect(links.ics()).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101');
});

it('protege vírgula, ponto e vírgula e quebra de linha no arquivo', () => {
  expect(links.ics()).toContain('SUMMARY:Rock\\, Rua\\; e Sol');
  expect(links.ics()).toContain('DESCRIPTION:Linha 1\\nLinha 2');
});

it('põe o aviso na véspera só quando pedem lembrete', () => {
  expect(links.ics()).not.toContain('VALARM');
  expect(links.ics({ reminder: true })).toContain('TRIGGER:-PT15H');
});

it('não inventa data quando o evento não tem uma válida', () => {
  expect(calendarEvent({ ...event, date: 'em breve' })).toBeNull();
});
