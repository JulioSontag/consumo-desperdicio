/**
 * Catálogo declarativo e extensível de recursos e categorias de gasto.
 * Para adicionar novos tipos no futuro (ex: gás, internet, combustível),
 * basta registrar uma nova entrada aqui sem alterar rotas ou o motor de IA.
 */
export const RECURSOS_REGISTRY = {
  energia: {
    id: 'energia',
    label: 'Energia Elétrica',
    unidadePadrao: 'kWh',
    unidadesAceitas: ['kWh'],
    corGrafico: '#f59e0b',
    permiteQuantidade: true,
    estrategiaEstimativa: 'media_movel',
  },
  agua: {
    id: 'agua',
    label: 'Água',
    unidadePadrao: 'm3',
    unidadesAceitas: ['m3', 'L'],
    corGrafico: '#3b82f6',
    permiteQuantidade: true,
    estrategiaEstimativa: 'media_movel',
  },
};

export function listarRecursos() {
  return Object.values(RECURSOS_REGISTRY);
}

export function getRecurso(id) {
  return RECURSOS_REGISTRY[id] ?? null;
}

export function isRecursoValido(id) {
  return Object.hasOwn(RECURSOS_REGISTRY, id);
}
