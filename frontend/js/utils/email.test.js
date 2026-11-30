import { describe, it, expect } from 'vitest';
import { normalizarEmail, emailInstitucionalValido } from './email.js';

describe('emailInstitucionalValido', () => {
  it.each(['ana@ufam.edu.br', 'ana@icet.ufam.edu.br'])('aceita %s', (email) => {
    expect(emailInstitucionalValido(email)).toBe(true);
  });

  it('aceita e-mail com maiúsculas e espaços após normalizar', () => {
    expect(normalizarEmail(' ANA@UFAM.EDU.BR ')).toBe('ana@ufam.edu.br');
    expect(emailInstitucionalValido(normalizarEmail(' ANA@UFAM.EDU.BR '))).toBe(true);
  });

  it.each(['a@gmail.com', 'a@fakeufam.edu.br', 'a@ufam.edu.br.com', ''])('recusa %j', (email) => {
    expect(emailInstitucionalValido(email)).toBe(false);
  });
});
