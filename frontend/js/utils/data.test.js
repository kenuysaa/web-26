import { it, expect } from 'vitest';
import { formatarData } from './data.js';

it('formata ISO como dd/mm/aaaa no fuso de Manaus', () => {
  expect(formatarData('2026-11-28T02:00:00Z')).toBe('27/11/2026');
  expect(formatarData('2026-03-05T15:00:00-04:00')).toBe('05/03/2026');
});
