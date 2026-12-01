import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Repositório local (memória + persistência opcional em JSON) para desenvolvimento
 * e testes sem depender de credenciais do Firebase.
 */
export class LocalConsumoRepository {
  constructor(filePath = null) {
    this.filePath = filePath;
    this.registros = this._carregar();
  }

  _carregar() {
    if (!this.filePath || !fs.existsSync(this.filePath)) {
      return [];
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _salvar() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.registros, null, 2), 'utf-8');
  }

  async listar({ recurso } = {}) {
    const filtrados = recurso
      ? this.registros.filter((item) => item.recurso === recurso)
      : this.registros;

    return [...filtrados].sort((a, b) => a.periodo.localeCompare(b.periodo));
  }

  async criar(registro) {
    const novo = {
      id: registro.id || crypto.randomUUID(),
      ...registro,
    };
    this.registros.push(novo);
    this._salvar();
    return novo;
  }

  async remover(id) {
    const index = this.registros.findIndex((item) => item.id === id);
    if (index === -1) return false;
    this.registros.splice(index, 1);
    this._salvar();
    return true;
  }

  async limpar() {
    this.registros = [];
    this._salvar();
  }
}
