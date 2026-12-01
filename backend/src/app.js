import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/apiRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({ ok: true, service: 'consumo-desperdicio-backend' });
  });

  app.use('/api', apiRoutes);

  app.use((err, _req, res, _next) => {
    res.status(500).json({
      erro: 'Erro interno do servidor',
      detalhe: err.message,
    });
  });

  return app;
}
