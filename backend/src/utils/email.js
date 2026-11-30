// RF01 — mesma regra do front; o CHECK do banco é a última barreira.
const EMAIL_UFAM = /^[^\s@\x00-\x1f]+@([a-z0-9-]+\.)*ufam\.edu\.br$/i;

export function normalizarEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function emailInstitucionalValido(email) {
  return EMAIL_UFAM.test(String(email ?? ''));
}
