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

export async function postSeed(_req, res, next) {
  try {
    const resumo = await popularBaseSimulada();
    return res.status(201).json({
      mensagem: 'Base simulada populada com sucesso.',
      ...resumo,
    });
  } catch (error) {
    return next(error);
  }
}
