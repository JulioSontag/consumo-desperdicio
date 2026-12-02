import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');

let firestoreInstance = null;
let mode = 'local';

function resolveCredentialsPath(rawPath) {
  if (!rawPath) return null;
  if (path.isAbsolute(rawPath) || fs.existsSync(rawPath)) {
    return rawPath;
  }
  const fromRoot = path.resolve(REPO_ROOT, rawPath);
  return fs.existsSync(fromRoot) ? fromRoot : rawPath;
}

/**
 * Inicializa a conexão com o Firebase Firestore quando `GOOGLE_APPLICATION_CREDENTIALS`
 * está configurado e `USE_MEMORY_DB` não está forçado como true.
 * Caso contrário, opera em modo local (JSON/memória) para desenvolvimento e testes.
 */
export function initFirebase() {
  const useLocal = process.env.USE_MEMORY_DB === 'true';
  const rawCredentials = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (!useLocal && rawCredentials && rawCredentials.trim().startsWith('AIza')) {
    throw new Error(
      'GOOGLE_APPLICATION_CREDENTIALS contém uma Web API Key (AIza...), mas deve apontar para o arquivo JSON da conta de serviço do Firebase.'
    );
  }

  const resolvedPath = resolveCredentialsPath(rawCredentials);

  if (useLocal || !resolvedPath) {
    mode = 'local';
    return null;
  }

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Arquivo de credenciais do Firebase não encontrado em: ${resolvedPath}`);
  }

  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf-8'));
    const options = {
      credential: cert(serviceAccount),
    };
    if (process.env.FIREBASE_PROJECT_ID) {
      options.projectId = process.env.FIREBASE_PROJECT_ID;
    }
    initializeApp(options);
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
