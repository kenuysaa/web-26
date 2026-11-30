import { it, expect } from 'vitest';
import { avisoArquivado } from './moderacao.js';

it('autor vê que só ele enxerga a publicação arquivada', () => {
  expect(avisoArquivado({ ehAutor: true })).toMatch(/Só você consegue vê-la/);
});

it('admin que acabou de arquivar não recebe a mensagem do autor', () => {
  const texto = avisoArquivado({ ehAutor: false });
  expect(texto).not.toMatch(/Só você/);
  expect(texto).not.toMatch(/denúncia procedente/);
  expect(texto).toMatch(/saiu do ar/);
});
