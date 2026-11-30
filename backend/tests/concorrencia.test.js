import { beforeEach, describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { query } from '../src/db/pool.js';
import { resetDb, criarUsuarioLogado, tornarAdmin, EMAILS_TESTE } from './helpers/db.js';
import { publicarArtigo } from './helpers/artigos.js';

const app = createApp();
const admins = async () => (await query("SELECT count(*)::int n FROM usuarios WHERE papel='admin' AND excluido_em IS NULL")).rows[0].n;

let a; let b; let usuario;
beforeEach(async () => {
  await resetDb();
  a = await criarUsuarioLogado(app, EMAILS_TESTE.terceiro);
  b = await criarUsuarioLogado(app, EMAILS_TESTE.outro);
  usuario = await criarUsuarioLogado(app, EMAILS_TESTE.autor);
  await tornarAdmin(a.usuario.id);
  await tornarAdmin(b.usuario.id);
});

describe('concorrência entre administradores', () => {
  it('dois admins rebaixando um ao outro ao mesmo tempo: sempre sobra um admin', async () => {
    const [r1, r2] = await Promise.all([
      a.agent.patch(`/api/admin/usuarios/${b.usuario.id}`).send({ papel: 'usuario' }),
      b.agent.patch(`/api/admin/usuarios/${a.usuario.id}`).send({ papel: 'usuario' }),
    ]);
    // O segundo é recusado: 403 (o autor já foi rebaixado) ou 409 (último admin).
    const [ok, recusado] = [r1.status, r2.status].sort();
    expect(ok).toBe(200);
    expect([403, 409]).toContain(recusado);
    expect(await admins()).toBe(1);
  });

  it('rebaixar o outro enquanto ele exclui a própria conta: sempre sobra um admin', async () => {
    await Promise.all([
      a.agent.patch(`/api/admin/usuarios/${b.usuario.id}`).send({ papel: 'usuario' }),
      a.agent.delete('/api/usuarios/me'),
    ]);
    expect(await admins()).toBeGreaterThanOrEqual(1);
  });

  it('aprovar e recusar a mesma solicitação ao mesmo tempo: só uma decisão vale', async () => {
    const s = (await usuario.agent.post('/api/solicitacoes').send({ motivo: 'Quero ajudar.' })).body;
    const [r1, r2] = await Promise.all([
      a.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'aprovada' }),
      b.agent.patch(`/api/admin/solicitacoes/${s.id}`).send({ decisao: 'recusada', justificativa: 'Não.' }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    const { rows } = await query(
      'SELECT s.situacao, u.papel FROM solicitacoes_admin s JOIN usuarios u ON u.id = s.usuario_id WHERE s.id = $1', [s.id]);
    expect(rows[0].papel).toBe(rows[0].situacao === 'aprovada' ? 'admin' : 'usuario');
  });

  it('julgar a mesma denúncia ao mesmo tempo: só um julgamento vale', async () => {
    const art = await publicarArtigo(b.agent);
    const d = (await usuario.agent.post(`/api/artigos/${art.id}/denuncias`).send({ tipo: 'falso', motivo: 'x' })).body;
    const [r1, r2] = await Promise.all([
      a.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'improcedente' }),
      b.agent.patch(`/api/admin/denuncias/${d.id}`).send({ situacao: 'procedente' }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
  });
});

describe('arquivamento direto pelo admin', () => {
  it('fecha como procedentes as denúncias pendentes do artigo', async () => {
    const art = await publicarArtigo(b.agent);
    const d = (await usuario.agent.post(`/api/artigos/${art.id}/denuncias`).send({ tipo: 'falso', motivo: 'x' })).body;
    expect((await a.agent.patch(`/api/admin/artigos/${art.id}/arquivar`)).status).toBe(200);
    const { rows } = await query('SELECT situacao, avaliado_por FROM denuncias WHERE id = $1', [d.id]);
    expect(rows[0]).toEqual({ situacao: 'procedente', avaliado_por: a.usuario.id });
  });
});
