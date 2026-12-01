import { getDb, getStorageMode } from '../config/firebase.js';
import { listarRecursos } from '../config/recursosRegistry.js';

/**
 * Verifica o status da conexão com o Firestore ou indica operação em modo local.
 */
export async function verificarStatusFirebase(_req, res) {
  const mode = getStorageMode();

  if (mode === 'local') {
    return res.status(200).json({
      status: 'conectado',
      modo: 'local',
      mensagem: 'Backend operando em modo local (JSON/memória) pronto para desenvolvimento.',
    });
  }

  try {
    const db = getDb();
    await db.listCollections();
    return res.status(200).json({
      status: 'conectado',
      modo: 'firestore',
      mensagem: 'Firebase Firestore conectado com sucesso!',
    });
  } catch (error) {
    return res.status(500).json({
      status: 'erro',
      modo: 'firestore',
      mensagem: 'Erro ao acessar o Firebase Firestore.',
      detalhe: error.message,
    });
  }
}

/**
 * Expõe o catálogo de recursos habilitados para configuração dinâmica do front-end.
 */
export function obterRecursos(_req, res) {
  return res.status(200).json({
    recursos: listarRecursos(),
  });
}
