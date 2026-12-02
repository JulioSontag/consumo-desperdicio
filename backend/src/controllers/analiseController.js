import { getStorageMode } from '../config/firebase.js';
import { popularBaseSimulada, simularAnalise } from '../services/consumoService.js';

export async function postSimularAnalise(req, res, next) {
  try {
    const resultado = await simularAnalise(req.body);
    if (!resultado.ok) {
      return res.status(400).json({
        erro: 'Dados inválidos para simulação',
        detalhes: resultado.erros,
      });
    }
    return res.status(200).json(resultado.simulacao);
  } catch (error) {
    return next(error);
  }
}

export async function postSeed(req, res, next) {
  try {
    if (getStorageMode() === 'firestore' && process.env.ALLOW_SEED !== 'true') {
      return res.status(403).json({
        erro: 'Operação de seed bloqueada em modo Firestore.',
        detalhe: 'Defina ALLOW_SEED=true no .env para permitir popular a base simulada no Firestore.',
      });
    }

    const limparTudo = String(req.query?.limparTudo) === 'true';
    const resumo = await popularBaseSimulada({ limparTudo });
    return res.status(201).json({
      mensagem: 'Base simulada populada com sucesso.',
      ...resumo,
    });
  } catch (error) {
    return next(error);
  }
}
