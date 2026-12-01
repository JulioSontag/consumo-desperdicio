import {
  listarConsumos,
  registrarConsumo,
  removerConsumo,
} from '../services/consumoService.js';

export async function getConsumos(req, res, next) {
  try {
    const { recurso } = req.query;
    const resultado = await listarConsumos({
      recurso: recurso ? String(recurso).trim().toLowerCase() : undefined,
    });
    return res.status(200).json(resultado);
  } catch (error) {
    return next(error);
  }
}

export async function postConsumo(req, res, next) {
  try {
    const resultado = await registrarConsumo(req.body);
    if (!resultado.ok) {
      return res.status(400).json({
        erro: 'Dados de consumo inválidos',
        detalhes: resultado.erros,
      });
    }

    return res.status(201).json({
      mensagem: 'Consumo registrado e analisado com sucesso.',
      registro: resultado.registro,
      estimativaGastos: resultado.estimativaGastos,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteConsumo(req, res, next) {
  try {
    const { id } = req.params;
    const removido = await removerConsumo(id);
    if (!removido) {
      return res.status(404).json({ erro: 'Registro de consumo não encontrado.' });
    }
    return res.status(200).json({ mensagem: 'Registro removido com sucesso.', id });
  } catch (error) {
    return next(error);
  }
}
