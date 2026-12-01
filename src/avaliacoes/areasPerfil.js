// Áreas da Young que mais combinam com o resultado do teste de personalidade.
//
// HIPÓTESE INICIAL (01/12/2026): os pesos abaixo saíram de julgamento — quais traços mais
// pesam no dia a dia de cada área —, ainda SEM dados da Young. Devem ser revistos pelo
// Eduardo/RH e recalibrados depois do piloto com funcionários (perfil real de quem vai bem
// em cada área). Para mudar: edite só esta tabela; a ficha recalcula sozinha.
//
// As áreas são as equipes do Pilares (rh_equipes), menos Jardinagem.
// Pesos: 3 = pesa mais, 2 = pesa, 1 = pesa um pouco.
export const AREAS_YOUNG = [
  { area: 'Administrativo', pesos: { 'Organização': 3, 'Amabilidade': 2, 'Estabilidade emocional': 1 } },
  { area: 'Comercial', pesos: { 'Extroversão': 3, 'Estabilidade emocional': 2, 'Amabilidade': 1 } },
  { area: 'Engenharia', pesos: { 'Organização': 3, 'Estabilidade emocional': 2, 'Abertura': 1 } },
  { area: 'Financeiro', pesos: { 'Organização': 3, 'Estabilidade emocional': 2, 'Amabilidade': 1 } },
  { area: 'Licenciamento', pesos: { 'Organização': 3, 'Estabilidade emocional': 2, 'Extroversão': 1 } },
  { area: 'Marketing', pesos: { 'Abertura': 3, 'Extroversão': 2, 'Organização': 1 } },
  { area: 'Novos Negócios', pesos: { 'Extroversão': 3, 'Abertura': 2, 'Estabilidade emocional': 1 } },
  { area: 'Projetos', pesos: { 'Abertura': 3, 'Organização': 2, 'Estabilidade emocional': 1 } },
  { area: 'Recursos Humanos', pesos: { 'Amabilidade': 3, 'Extroversão': 2, 'Organização': 1 } },
  { area: 'Suprimentos', pesos: { 'Organização': 3, 'Extroversão': 2, 'Estabilidade emocional': 1 } },
  { area: 'TI', pesos: { 'Abertura': 3, 'Organização': 2, 'Amabilidade': 1 } },
];

// Aderência mínima para uma área ser indicada (50% = neutro: é a média de qualquer candidato).
export const ADERENCIA_MINIMA = 55;

/**
 * Ranking de todas as áreas para um perfil de escolha forçada.
 * aderencia = média ponderada do pct (0–100) do candidato nos traços que pesam na área.
 * Devolve [] se o perfil não tiver algum traço (ex.: tentativa antiga em escala 1–5).
 */
export function rankingAreas(perfil) {
  if (!perfil || perfil._meta?.formato !== 'escolha_forcada') return [];
  const lista = [];
  for (const { area, pesos } of AREAS_YOUNG) {
    let soma = 0; let total = 0; let completo = true;
    for (const [fator, peso] of Object.entries(pesos)) {
      const pct = perfil[fator]?.pct;
      if (typeof pct !== 'number') { completo = false; break; }
      soma += peso * pct; total += peso;
    }
    if (!completo || !total) continue;
    const tracos = Object.entries(pesos).sort((a, b) => b[1] - a[1]).map(([fator]) => fator);
    lista.push({ area, aderencia: Math.round(soma / total), tracos });
  }
  return lista.sort((a, b) => b.aderencia - a.aderencia || a.area.localeCompare(b.area, 'pt-BR'));
}

/** Até `max` áreas com aderência >= ADERENCIA_MINIMA (perfil equilibrado devolve []). */
export function melhoresAreas(perfil, max = 3) {
  return rankingAreas(perfil).filter((a) => a.aderencia >= ADERENCIA_MINIMA).slice(0, max);
}
