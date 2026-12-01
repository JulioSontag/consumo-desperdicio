import fs from 'node:fs';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let firestoreInstance = null;
let mode = 'local';

/**
 * Inicializa a conexão com o Firebase Firestore quando `GOOGLE_APPLICATION_CREDENTIALS`
 * está configurado e `USE_MEMORY_DB` não está forçado como true.
 * Caso contrário, opera em modo local (JSON/memória) para desenvolvimento e testes.
 */
export function initFirebase() {
  const useLocal = process.env.USE_MEMORY_DB === 'true';
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (useLocal || !credentialsPath) {
    mode = 'local';
    return null;
  }

  if (!fs.existsSync(credentialsPath)) {
    throw new Error(`Arquivo de credenciais do Firebase não encontrado em: ${credentialsPath}`);
  }

  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    initializeApp({
      credential: cert(serviceAccount),
    });
  }

  firestoreInstance = getFirestore();
  mode = 'firestore';
  return firestoreInstance;
}

export function getDb() {
  return firestoreInstance;
}

export function getStorageMode() {
  return mode;
}
