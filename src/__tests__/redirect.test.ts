import { safeRedirect } from '@/utils/redirect';

it('volta para a página do site em que a pessoa estava', () => {
  expect(safeRedirect('/evento/show/checkout/?qty=2')).toBe('/evento/show/checkout/?qty=2');
});

it.each(['https://golpe.example', '//golpe.example', '/\\golpe.example', '/\t/golpe.example', 'javascript:alert(1)', '/login/?redirect=/x', '//', '', null])('ignora o destino %p', (value) => {
  expect(safeRedirect(value)).toBeNull();
});
