import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getStorageMode } from '../config/firebase.js';
import { FirestoreConsumoRepository } from './firestoreConsumoRepo.js';
import { LocalConsumoRepository } from './localConsumoRepo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_LOCAL_FILE = path.resolve(__dirname, '../../data/consumos.json');

let cachedRepo = null;

export function getConsumoRepository() {
  if (cachedRepo) return cachedRepo;

  if (getStorageMode() === 'firestore') {
    cachedRepo = new FirestoreConsumoRepository();
  } else {
    const dataFile = process.env.LOCAL_DATA_FILE === 'memory' ? null : DEFAULT_LOCAL_FILE;
    cachedRepo = new LocalConsumoRepository(dataFile);
  }

  return cachedRepo;
}

export function resetConsumoRepositoryCache() {
  cachedRepo = null;
}
