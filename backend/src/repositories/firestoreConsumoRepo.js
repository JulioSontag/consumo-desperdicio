import { getDb } from '../config/firebase.js';

/**
 * Repositório Cloud Firestore usando `firebase-admin`.
 */
export class FirestoreConsumoRepository {
  constructor(collectionName = process.env.FIREBASE_COLLECTION || 'consumos') {
    this.collectionName = collectionName;
  }

  _collection() {
    const db = getDb();
    if (!db) {
      throw new Error('Firestore não inicializado.');
    }
    return db.collection(this.collectionName);
  }

  async listar({ recurso } = {}) {
    let query = this._collection();
    if (recurso) {
      query = query.where('recurso', '==', recurso);
    }
    const snapshot = await query.get();
    const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    return docs.sort((a, b) => String(a.periodo).localeCompare(String(b.periodo)));
  }

  async criar(registro) {
    const docRef = await this._collection().add(registro);
    return { id: docRef.id, ...registro };
  }

  async remover(id) {
    const ref = this._collection().doc(id);
    const snap = await ref.get();
    if (!snap.exists) return false;
    await ref.delete();
    return true;
  }

  async limpar() {
    const snapshot = await this._collection().get();
    if (snapshot.empty) return;
    const db = getDb();
    const batch = db.batch();
    snapshot.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
}
