// Cliente HTTP do front: única porta de saída para a API (Fetch API + JSON).
export class ApiError extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
    this.mensagem = mensagem;
  }
}

async function requisitar(caminho, opcoes = {}) {
  let res;
  try {
    res = await fetch(caminho, { credentials: 'include', ...opcoes });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor');
  }
  if (res.status === 204) return null;
  const corpo = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, corpo?.erro ?? 'Erro inesperado');
  return corpo;
}

function comCorpo(method, caminho, corpo) {
  return requisitar(caminho, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
}

export const api = {
  get(caminho, params) {
    const qs = params
      ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
      : '';
    return requisitar(qs ? `${caminho}?${qs}` : caminho);
  },
  post: (caminho, corpo) => comCorpo('POST', caminho, corpo),
  put: (caminho, corpo) => comCorpo('PUT', caminho, corpo),
  patch: (caminho, corpo) => comCorpo('PATCH', caminho, corpo),
  del: (caminho) => requisitar(caminho, { method: 'DELETE' }),
  postForm: (caminho, dados) => requisitar(caminho, { method: 'POST', body: dados }),
  putForm: (caminho, dados) => requisitar(caminho, { method: 'PUT', body: dados }),
  patchForm: (caminho, dados) => requisitar(caminho, { method: 'PATCH', body: dados }),
};
