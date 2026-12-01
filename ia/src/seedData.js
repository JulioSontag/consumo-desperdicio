/**
 * Base simulada de consumo doméstico (energia elétrica e água) para testes,
 * validação da IA e demonstração do sistema.
 * Inclui o cenário de referência do PDF: consumo habitual ~180 kWh e pico em 260 kWh (+44,4%).
 */
export const SEED_CONSUMOS = [
  // Energia Elétrica — 12 meses habituais (~175 a 186 kWh)
  { recurso: 'energia', quantidade: 178, unidade: 'kWh', periodo: '2025-01', valorConta: 142.4 },
  { recurso: 'energia', quantidade: 182, unidade: 'kWh', periodo: '2025-02', valorConta: 145.6 },
  { recurso: 'energia', quantidade: 176, unidade: 'kWh', periodo: '2025-03', valorConta: 140.8 },
  { recurso: 'energia', quantidade: 180, unidade: 'kWh', periodo: '2025-04', valorConta: 144.0 },
  { recurso: 'energia', quantidade: 184, unidade: 'kWh', periodo: '2025-05', valorConta: 147.2 },
  { recurso: 'energia', quantidade: 179, unidade: 'kWh', periodo: '2025-06', valorConta: 143.2 },
  { recurso: 'energia', quantidade: 181, unidade: 'kWh', periodo: '2025-07', valorConta: 144.8 },
  { recurso: 'energia', quantidade: 177, unidade: 'kWh', periodo: '2025-08', valorConta: 141.6 },
  { recurso: 'energia', quantidade: 183, unidade: 'kWh', periodo: '2025-09', valorConta: 146.4 },
  { recurso: 'energia', quantidade: 180, unidade: 'kWh', periodo: '2025-10', valorConta: 144.0 },
  { recurso: 'energia', quantidade: 185, unidade: 'kWh', periodo: '2025-11', valorConta: 148.0 },
  { recurso: 'energia', quantidade: 180, unidade: 'kWh', periodo: '2025-12', valorConta: 144.0 },
  // Cenário anômalo de energia (+44,4% conforme exemplo ilustrativo do PDF)
  { recurso: 'energia', quantidade: 260, unidade: 'kWh', periodo: '2026-01', valorConta: 208.0 },

  // Água — 12 meses habituais (~11.5 a 12.8 m3)
  { recurso: 'agua', quantidade: 12.0, unidade: 'm3', periodo: '2025-01', valorConta: 96.0 },
  { recurso: 'agua', quantidade: 11.8, unidade: 'm3', periodo: '2025-02', valorConta: 94.4 },
  { recurso: 'agua', quantidade: 12.2, unidade: 'm3', periodo: '2025-03', valorConta: 97.6 },
  { recurso: 'agua', quantidade: 12.0, unidade: 'm3', periodo: '2025-04', valorConta: 96.0 },
  { recurso: 'agua', quantidade: 12.4, unidade: 'm3', periodo: '2025-05', valorConta: 99.2 },
  { recurso: 'agua', quantidade: 11.9, unidade: 'm3', periodo: '2025-06', valorConta: 95.2 },
  { recurso: 'agua', quantidade: 12.1, unidade: 'm3', periodo: '2025-07', valorConta: 96.8 },
  { recurso: 'agua', quantidade: 12.3, unidade: 'm3', periodo: '2025-08', valorConta: 98.4 },
  { recurso: 'agua', quantidade: 12.0, unidade: 'm3', periodo: '2025-09', valorConta: 96.0 },
  { recurso: 'agua', quantidade: 12.5, unidade: 'm3', periodo: '2025-10', valorConta: 100.0 },
  { recurso: 'agua', quantidade: 11.7, unidade: 'm3', periodo: '2025-11', valorConta: 93.6 },
  { recurso: 'agua', quantidade: 12.0, unidade: 'm3', periodo: '2025-12', valorConta: 96.0 },
  // Cenário anômalo de água (possível vazamento)
  { recurso: 'agua', quantidade: 21.6, unidade: 'm3', periodo: '2026-01', valorConta: 172.8 },
];
