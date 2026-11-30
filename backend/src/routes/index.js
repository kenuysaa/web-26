import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as categorias from '../controllers/categoriasController.js';
import * as artigos from '../controllers/artigosController.js';
import * as denuncias from '../controllers/denunciasController.js';
import * as solicitacoes from '../controllers/solicitacoesController.js';
import * as usuarios from '../controllers/usuariosController.js';
import { requireAuth, requireAdmin } from '../middlewares/auth.js';
import { upload } from '../middlewares/upload.js';

// Express 4 não captura rejeições de handlers async — este wrapper encaminha ao errorHandler.
const a = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const router = Router();

router.post('/auth/verificar-email', a(auth.verificarEmail));
router.post('/auth/cadastro', a(auth.cadastro));
router.post('/auth/login', a(auth.login));
router.get('/auth/me', a(auth.me));
router.post('/auth/logout', auth.logout);

router.get('/categorias', a(categorias.listar));
router.get('/artigos', a(artigos.listar));
router.get('/artigos/:id', a(artigos.buscar));
// requireAuth antes do multer: visitante é recusado sem ler o arquivo.
router.post('/artigos', requireAuth, upload.single('imagem'), a(artigos.criar));
router.put('/artigos/:id', requireAuth, upload.single('imagem'), a(artigos.atualizar));
router.delete('/artigos/:id', requireAuth, a(artigos.excluir));
router.patch('/admin/artigos/:id/arquivar', requireAdmin, a(artigos.arquivar));

router.post('/artigos/:id/denuncias', requireAuth, a(denuncias.criar));
router.get('/denuncias/minhas', requireAuth, a(denuncias.minhas));
router.delete('/denuncias/:id', requireAuth, a(denuncias.cancelar));
router.get('/admin/denuncias', requireAdmin, a(denuncias.listarAdmin));
router.patch('/admin/denuncias/:id', requireAdmin, a(denuncias.julgar));

router.post('/solicitacoes', requireAuth, a(solicitacoes.criar));
router.get('/solicitacoes/minha', requireAuth, a(solicitacoes.minha));
router.delete('/solicitacoes/minha', requireAuth, a(solicitacoes.cancelar));
router.get('/admin/solicitacoes', requireAdmin, a(solicitacoes.listarAdmin));
router.patch('/admin/solicitacoes/:id', requireAdmin, a(solicitacoes.decidir));

// '/usuarios/me' antes de '/usuarios/:id'.
router.patch('/usuarios/me', requireAuth, upload.single('foto'), a(usuarios.atualizarMe));
router.delete('/usuarios/me', requireAuth, a(usuarios.excluirMe));
router.get('/usuarios/:id', a(usuarios.perfil));
router.get('/usuarios/:id/artigos', a(usuarios.artigos));
router.get('/admin/usuarios', requireAdmin, a(usuarios.listarAdmins));
router.patch('/admin/usuarios/:id', requireAdmin, a(usuarios.rebaixar));
router.delete('/admin/usuarios/:id', requireAdmin, a(usuarios.excluirAdmin));

router.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));
