import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let firestoreInstance = null;
let mode = 'local';

function resolveCredentialsPath(rawPath) {
  const cleaned = String(rawPath || '').trim().replace(/^['"]|['"]$/g, '');
  if (!cleaned) return null;

  if (cleaned.startsWith('AIza')) {
    throw new Error(
      'GOOGLE_APPLICATION_CREDENTIALS contém uma Web API Key (AIza...), mas o firebase-admin exige o caminho para o arquivo JSON da Conta de Serviço (ex: ./serviceAccountKey.json).'
    );
  }

  const candidates = [
    cleaned,
    path.resolve(process.cwd(), cleaned),
    path.resolve(__dirname, '../..', cleaned),
    path.resolve(__dirname, '../../..', cleaned),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return path.resolve(__dirname, '../../..', cleaned);
}

/**
 * Inicializa a conexão com o Firebase Firestore quando `GOOGLE_APPLICATION_CREDENTIALS`
 * está configurado e `USE_MEMORY_DB` não está forçado como true.
 * Caso contrário, opera em modo local (JSON/memória) para desenvolvimento e testes.
 */
export function initFirebase() {
  const useLocal = process.env.USE_MEMORY_DB === 'true';
  const rawCredentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (useLocal || !rawCredentialsPath) {
    mode = 'local';
    firestoreInstance = null;
    return null;
  }

  const credentialsPath = resolveCredentialsPath(rawCredentialsPath);

  if (!credentialsPath || !fs.existsSync(credentialsPath)) {
    throw new Error(`Arquivo de credenciais do Firebase não encontrado em: ${credentialsPath}`);
  }

  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
    initializeApp({
      credential: cert(serviceAccount),
      projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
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
