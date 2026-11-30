const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Manaus' });
const extenso = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Manaus' });
const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' });

export function formatarData(iso) {
  return dia.format(new Date(iso));
}

// "20 de nov. de 2026"
export function dataExtenso(iso) {
  return extenso.format(new Date(iso));
}

// "20/11/2026 às 16:00"
export function dataHora(iso) {
  const d = new Date(iso);
  return `${dia.format(d)} às ${hora.format(d)}`;
}
