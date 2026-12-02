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

function sampleNormal(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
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

function buildStandardTree(data, currentHeight, heightLimit, rng) {
  const size = data.length;
  if (currentHeight >= heightLimit || size <= 1) {
    return { type: 'leaf', size };
  }

  const numFeatures = data[0].length;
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
      left: buildStandardTree(leftData, currentHeight + 1, heightLimit, rng),
      right: buildStandardTree(rightData, currentHeight + 1, heightLimit, rng),
    };
  }

  return { type: 'leaf', size };
}

/**
 * Constrói árvore do Extended Isolation Forest (Hariri et al., 2019),
 * utilizando hiperplanos com inclinação aleatória para evitar viés retangular
 * quando há correlação entre atributos (ex.: quantidade x valorConta).
 */
function buildExtendedTree(data, currentHeight, heightLimit, rng) {
  const size = data.length;
  if (currentHeight >= heightLimit || size <= 1) {
    return { type: 'leaf', size };
  }

  const numFeatures = data[0].length;
  const mins = new Array(numFeatures).fill(Infinity);
  const maxs = new Array(numFeatures).fill(-Infinity);

  for (const row of data) {
    for (let j = 0; j < numFeatures; j++) {
      if (row[j] < mins[j]) mins[j] = row[j];
      if (row[j] > maxs[j]) maxs[j] = row[j];
    }
  }

  const activeDims = [];
  for (let j = 0; j < numFeatures; j++) {
    if (maxs[j] > mins[j]) activeDims.push(j);
  }
  if (activeDims.length === 0) {
    return { type: 'leaf', size };
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const normal = new Array(numFeatures).fill(0);
    let normSq = 0;
    for (const j of activeDims) {
      const n = sampleNormal(rng);
      normal[j] = n;
      normSq += n * n;
    }
    if (normSq === 0) continue;

    const intercept = new Array(numFeatures).fill(0);
    for (let j = 0; j < numFeatures; j++) {
      intercept[j] = mins[j] + rng() * (maxs[j] - mins[j]);
    }

    const leftData = [];
    const rightData = [];
    for (const row of data) {
      let dot = 0;
      for (let j = 0; j < numFeatures; j++) {
        dot += (row[j] - intercept[j]) * normal[j];
      }
      if (dot <= 0) {
        leftData.push(row);
      } else {
        rightData.push(row);
      }
    }

    if (leftData.length === 0 || rightData.length === 0) continue;

    return {
      type: 'eif_node',
      normal,
      intercept,
      left: buildExtendedTree(leftData, currentHeight + 1, heightLimit, rng),
      right: buildExtendedTree(rightData, currentHeight + 1, heightLimit, rng),
    };
  }

  return buildStandardTree(data, currentHeight, heightLimit, rng);
}

function pathLength(point, node, currentHeight) {
  if (node.type === 'leaf') {
    return currentHeight + cFactor(node.size);
  }
  if (node.type === 'eif_node') {
    let dot = 0;
    for (let j = 0; j < node.normal.length; j++) {
      dot += (point[j] - node.intercept[j]) * node.normal[j];
    }
    return dot <= 0
      ? pathLength(point, node.left, currentHeight + 1)
      : pathLength(point, node.right, currentHeight + 1);
  }
  if (point[node.splitAttr] < node.splitValue) {
    return pathLength(point, node.left, currentHeight + 1);
  }
  return pathLength(point, node.right, currentHeight + 1);
}

/**
 * Implementação do algoritmo Isolation Forest / Extended Isolation Forest
 * (Liu, Ting & Zhou, 2008; Hariri et al., 2019) em JavaScript puro.
 */
export class IsolationForest {
  constructor({ numTrees = 100, subSampleSize = 256, seed = 42, extended = false } = {}) {
    this.numTrees = numTrees;
    this.subSampleSize = subSampleSize;
    this.seed = seed;
    this.extended = extended;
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
      const tree = this.extended
        ? buildExtendedTree(sample, 0, heightLimit, rng)
        : buildStandardTree(sample, 0, heightLimit, rng);
      this.trees.push(tree);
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

  toJSON() {
    return {
      numTrees: this.numTrees,
      subSampleSize: this.subSampleSize,
      seed: this.seed,
      extended: this.extended,
      effectiveSampleSize: this.effectiveSampleSize,
      trees: this.trees,
    };
  }

  static fromJSON(json) {
    const forest = new IsolationForest({
      numTrees: json.numTrees,
      subSampleSize: json.subSampleSize,
      seed: json.seed,
      extended: json.extended ?? true,
    });
    forest.effectiveSampleSize = json.effectiveSampleSize;
    forest.trees = json.trees || [];
    return forest;
  }
}
