import path from 'node:path';
import { config } from '../../src/config.js';
import { query } from '../../src/db/pool.js';

const PNG = path.join(config.raiz, 'tests/fixtures/imagem.png');

// Publica um artigo pela API com o agent informado e devolve o corpo da resposta.
export async function publicarArtigo(agent, campos = {}) {
  const catId = (await query("SELECT id FROM categorias WHERE nome='Curso'")).rows[0].id;
  const req = agent.post('/api/artigos');
  const todos = { titulo: 'Artigo de teste', descricao: 'Desc', conteudo: 'Texto', categoria_id: catId, ...campos };
  for (const [k, v] of Object.entries(todos)) req.field(k, String(v));
  const res = await req.attach('imagem', PNG);
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return res.body;
}
