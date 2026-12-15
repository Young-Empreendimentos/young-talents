// Situação de um convite de avaliação, para as listas do RH e para o relatório do candidato.
// (Saiu de CandidateAvaliacoesSection.jsx sem mudar a regra, para ser usada nos dois lugares.)

export const tentativaDe = (conv) => (Array.isArray(conv?.tentativa) ? conv.tentativa[0] : conv?.tentativa) || null;
export const avaliacaoDe = (conv) => (Array.isArray(conv?.avaliacao) ? conv.avaliacao[0] : conv?.avaliacao) || {};

// Convite com link (objetiva, personalidade, escrita). Inclui a expiração de 24h:
// "não realizou" (nem abriu) é diferente de "não finalizou" (começou e não enviou).
export function situacao(conv, agora = Date.now()) {
  const t = tentativaDe(conv);
  const expirou = conv.expira_em && new Date(conv.expira_em).getTime() < agora;
  if (t?.concluido_em || conv.status === 'concluido') return { key: 'concluido', label: 'Concluída', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300', t };
  if (conv.status === 'cancelado') return { key: 'cancelado', label: 'Cancelada', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-800', t };
  if (conv.status === 'expirado' || expirou) {
    return t?.iniciado_em
      ? { key: 'nao_finalizou', label: 'Não finalizou (expirou)', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300', t }
      : { key: 'nao_realizou', label: 'Não realizou (expirou)', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', t };
  }
  if (t?.iniciado_em || conv.status === 'iniciado') return { key: 'andamento', label: 'Em andamento', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300', t };
  return { key: 'enviado', label: 'Enviada — aguardando', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300', t };
}

// Convite de avaliação PRÁTICA (arquivo; a devolução é anexada à mão pelo RH).
export function situacaoPratica(conv, agora = Date.now()) {
  if (conv.retorno_path) return { key: 'devolvido', label: 'Devolvida', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' };
  const expirou = conv.expira_em && new Date(conv.expira_em).getTime() < agora;
  if (conv.status === 'cancelado') return { key: 'cancelado', label: 'Cancelada', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-800' };
  if (expirou) return { key: 'nao_devolveu', label: 'Não devolveu (prazo)', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' };
  return { key: 'enviado', label: 'Enviada — aguardando', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' };
}
