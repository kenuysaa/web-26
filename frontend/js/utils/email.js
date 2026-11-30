// Mesma regra do backend e do CHECK do banco (RF01), com a parte local ancorada.
const EMAIL_UFAM = /^[^\s@\x00-\x1f]+@([a-z0-9-]+\.)*ufam\.edu\.br$/i;

export function normalizarEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function emailInstitucionalValido(email) {
  return EMAIL_UFAM.test(String(email ?? ''));
}
