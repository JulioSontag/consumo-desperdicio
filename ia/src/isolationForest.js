/**
 * Gerador pseudoaleatório determinístico (Mulberry32) para garantir
 * reprodutibilidade nos testes e na validação acadêmica.
 */
function createRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fator de normalização c(n): comprimento médio de caminho de uma busca
 * sem sucesso em uma árvore binária de busca com n elementos.
 */
export function cFactor(n) {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  const harmonic = Math.log(n - 1) + 0.5772156649;
  return 2 * harmonic - (2 * (n - 1)) / n;
}

function buildTree(data, currentHeight, heightLimit, rng) {
  const size = data.length;
  if (currentHeight >= heightLimit || size <= 1) {
    return { type: 'leaf', size };
  }

  const numFeatures = data[0].length;
  // Embaralha índices de atributos para tentar encontrar um com variação
  const featureOrder = Array.from({ length: numFeatures }, (_, i) => i);
  for (let i = featureOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featureOrder[i], featureOrder[j]] = [featureOrder[j], featureOrder[i]];
  }

  for (const splitAttr of featureOrder) {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of data) {
      if (row[splitAttr] < minVal) minVal = row[splitAttr];
      if (row[splitAttr] > maxVal) maxVal = row[splitAttr];
    }

    if (minVal === maxVal) continue;

    const splitValue = minVal + rng() * (maxVal - minVal);
    const leftData = [];
    const rightData = [];

    for (const row of data) {
      if (row[splitAttr] < splitValue) {
        leftData.push(row);
      } else {
        rightData.push(row);
      }
    }

    if (leftData.length === 0 || rightData.length === 0) continue;

    return {
      type: 'node',
      splitAttr,
      splitValue,
      left: buildTree(leftData, currentHeight + 1, heightLimit, rng),
      right: buildTree(rightData, currentHeight + 1, heightLimit, rng),
    };
  }

  return { type: 'leaf', size };
}

function pathLength(point, node, currentHeight) {
  if (node.type === 'leaf') {
    return currentHeight + cFactor(node.size);
  }
  if (point[node.splitAttr] < node.splitValue) {
    return pathLength(point, node.left, currentHeight + 1);
  }
  return pathLength(point, node.right, currentHeight + 1);
}

/**
 * Implementação do algoritmo Isolation Forest (Liu, Ting & Zhou, 2008)
 * em JavaScript puro, agnóstica ao tipo de recurso.
 */
export class IsolationForest {
  constructor({ numTrees = 100, subSampleSize = 256, seed = 42 } = {}) {
    this.numTrees = numTrees;
    this.subSampleSize = subSampleSize;
    this.seed = seed;
    this.trees = [];
    this.effectiveSampleSize = 0;
  }

  fit(vectors) {
    if (!Array.isArray(vectors) || vectors.length === 0) {
      throw new Error('O conjunto de treinamento não pode estar vazio.');
    }

    const rng = createRng(this.seed);
    this.effectiveSampleSize = Math.min(this.subSampleSize, vectors.length);
    const heightLimit = Math.max(1, Math.ceil(Math.log2(this.effectiveSampleSize)));
    this.trees = [];

    for (let t = 0; t < this.numTrees; t++) {
      const sample = [];
      const indices = Array.from({ length: vectors.length }, (_, i) => i);
      for (let i = 0; i < this.effectiveSampleSize; i++) {
        const randIdx = i + Math.floor(rng() * (indices.length - i));
        [indices[i], indices[randIdx]] = [indices[randIdx], indices[i]];
        sample.push(vectors[indices[i]]);
      }
      this.trees.push(buildTree(sample, 0, heightLimit, rng));
    }

    return this;
  }

  score(vector) {
    if (this.trees.length === 0) {
      throw new Error('O modelo precisa ser treinado com fit() antes de calcular scores.');
    }

    const c = cFactor(this.effectiveSampleSize);
    if (c === 0) return 0.5;

    let totalPath = 0;
    for (const tree of this.trees) {
      totalPath += pathLength(vector, tree, 0);
    }

    const avgPath = totalPath / this.trees.length;
    return Number(Math.pow(2, -avgPath / c).toFixed(4));
  }
}
