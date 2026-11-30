import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { carregarUsuario } from './middlewares/auth.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { router } from './routes/index.js';
import { rotasFront } from './routes/front.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(config.uploadDir, { fallthrough: false }));
  // Sessão só é lida nas rotas da API (arquivos estáticos não consultam o banco).
  app.use('/api', carregarUsuario, router);
  app.use(rotasFront());
  app.use(errorHandler);
  return app;
}
