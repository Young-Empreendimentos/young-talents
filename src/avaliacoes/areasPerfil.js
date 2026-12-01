// Tipos de trabalho que mais combinam com o resultado do teste de personalidade.
//
// BASE PUBLICADA — os números de GRUPOS vêm da Tabela 2 de:
//   Wilmot, M. P., & Ones, D. S. (2021). Occupational characteristics moderate personality–performance
//   relations in major occupational groups. Journal of Vocational Behavior, 131, 103655.
//   https://doi.org/10.1016/j.jvb.2021.103655
//   Meta-análise de segunda ordem: 15 meta-análises, 539 estudos, 89.639 trabalhadores.
//   rho  = correlação populacional média entre o traço e o desempenho no grupo de ocupação;
//   peso = % da variância explicada atribuída ao traço (importância relativa) naquele grupo.
// O mesmo padrão aparece em Barrick & Mount (1991, Personnel Psychology, 44, 1–26): conscienciosidade
// prevê desempenho em todos os grupos; extroversão, em gestores e vendas.
//
// O QUE É CONVENÇÃO NOSSA (não vem do artigo; rever com Eduardo/RH e calibrar com o piloto):
//   1. em qual grupo de ocupação cada área da Young se encaixa (campo `areas`);
//   2. o corte de "traço de destaque" (DESTAQUE_MIN_PCT);
//   3. usar a pontuação do nosso teste (relativa, ainda não validada) no lugar dos testes dos estudos.
//
// Por que NÃO há um "ranking de áreas" com percentual: os pesos do artigo dizem quais traços importam
// DENTRO de cada tipo de trabalho; não servem para comparar um tipo com outro. E Organização
// (conscienciosidade) pesa em todos — por isso ela aparece como sinal geral, e a indicação sai dos
// outros traços, onde cada um tem importância relativa >= 10% (o mesmo corte que o artigo destaca).

export const FONTE = {
  citacao: 'Wilmot & Ones (2021), Journal of Vocational Behavior, 131, 103655 — Tabela 2',
  url: 'https://doi.org/10.1016/j.jvb.2021.103655',
  amostra: '539 estudos, 89.639 trabalhadores',
};

export const TRACOS = ['Organização', 'Extroversão', 'Abertura', 'Amabilidade', 'Estabilidade emocional'];
export const TRACO_GERAL = 'Organização'; // conscienciosidade: prevê em todos os grupos

// Ordem dos valores: Organização, Extroversão, Abertura, Amabilidade, Estabilidade emocional.
const linha = (valores) => Object.fromEntries(TRACOS.map((t, i) => [t, valores[i]]));

export const GRUPOS = [
  { id: 'vendas', nome: 'Vendas', grupoArtigo: 'Sales', areas: ['Comercial', 'Novos Negócios'],
    rho: linha([0.27, 0.14, 0.03, 0.03, 0.10]), peso: linha([75, 15, 1, 4, 5]) },
  { id: 'escritorio', nome: 'Administrativo (escritório)', grupoArtigo: 'Clerical',
    areas: ['Administrativo', 'Financeiro', 'Suprimentos', 'Licenciamento', 'Recursos Humanos'],
    rho: linha([0.25, 0.14, 0.17, 0.18, 0.17]), peso: linha([44, 7, 19, 16, 14]) },
  { id: 'atendimento', nome: 'Atendimento ao cliente', grupoArtigo: 'Customer service', areas: ['Pós-venda', 'Cobrança'],
    rho: linha([0.23, 0.13, 0.11, 0.11, 0.13]), peso: linha([62, 11, 9, 7, 11]) },
  { id: 'gestao', nome: 'Gestão', grupoArtigo: 'Management', areas: ['Coordenação de equipes'],
    rho: linha([0.17, 0.14, 0.08, 0.05, 0.07]), peso: linha([55, 32, 7, 2, 4]) },
  { id: 'profissional', nome: 'Técnico e profissional', grupoArtigo: 'Professional', areas: ['Engenharia', 'Projetos', 'TI', 'Marketing'],
    rho: linha([0.14, 0.02, 0.20, 0.04, 0.04]), peso: linha([29, 3, 66, 1, 1]) },
  { id: 'operacional', nome: 'Operacional', grupoArtigo: 'Skilled/semiskilled', areas: ['Obra', 'Manutenção', 'Jardinagem'],
    rho: linha([0.24, 0.04, 0.03, 0.08, 0.14]), peso: linha([76, 1, 1, 4, 18]) },
];

export const PESO_RELEVANTE = 10;   // importância relativa >= 10%: o traço "conta" naquele grupo (corte do artigo, Fig. 2)
export const DESTAQUE_MIN_PCT = 67; // 8 de 12 pontos: traço de destaque do candidato (convenção nossa)
export const BAIXO_MAX_PCT = 25;    // 3 de 12 pontos ou menos: traço pouco presente
export const MAX_DESTAQUES = 2;

/** Grupos de ocupação em que um traço tem importância relativa >= PESO_RELEVANTE. */
export function gruposDoTraco(traco) {
  return GRUPOS.filter((g) => (g.peso[traco] ?? 0) >= PESO_RELEVANTE);
}

const nivel = (pct) => (pct >= DESTAQUE_MIN_PCT ? 'alta' : pct <= BAIXO_MAX_PCT ? 'baixa' : 'média');

/**
 * Leitura do perfil para indicar tipos de trabalho. Devolve null para perfil antigo (escala 1–5) ou vazio.
 * {
 *   organizacao: { pontos, max, pct, nivel },           // sinal geral, vale para qualquer área
 *   destaques: [{ traco, pontos, max, pct, grupos }],   // traços de destaque (fora Organização), até MAX_DESTAQUES
 *   grupos: [...]                                        // grupos indicados, sem repetição, na ordem de GRUPOS
 * }
 */
export function leituraAreas(perfil) {
  if (!perfil || perfil._meta?.formato !== 'escolha_forcada') return null;
  if (TRACOS.some((t) => typeof perfil[t]?.pct !== 'number')) return null;

  const g = perfil[TRACO_GERAL];
  const organizacao = { pontos: g.pontos, max: g.max, pct: g.pct, nivel: nivel(g.pct) };

  const destaques = TRACOS
    .filter((t) => t !== TRACO_GERAL && perfil[t].pct >= DESTAQUE_MIN_PCT)
    .sort((a, b) => perfil[b].pct - perfil[a].pct)
    .slice(0, MAX_DESTAQUES)
    .map((t) => ({ traco: t, pontos: perfil[t].pontos, max: perfil[t].max, pct: perfil[t].pct, grupos: gruposDoTraco(t) }));

  const ids = new Set(destaques.flatMap((d) => d.grupos.map((x) => x.id)));
  return { organizacao, destaques, grupos: GRUPOS.filter((x) => ids.has(x.id)) };
}
