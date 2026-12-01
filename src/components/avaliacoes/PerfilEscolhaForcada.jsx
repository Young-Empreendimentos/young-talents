import React from 'react';
import { AlertTriangle, ShieldCheck, Clock, MessageCircleQuestion, Building2 } from 'lucide-react';
import { melhoresAreas, rankingAreas } from '../../avaliacoes/areasPerfil';

// Resultado do teste de personalidade (escolha forçada). O cálculo vem pronto da edge function
// talents-perfil em tentativa.perfil = { <fator>: {pontos,max,pct}, _meta: {...} }.

export const ORDEM_FATORES = ['Abertura', 'Organização', 'Conscienciosidade', 'Extroversão', 'Amabilidade', 'Estabilidade emocional'];

export const fatoresDoPerfil = (perfil) => {
  if (!perfil) return [];
  const chaves = Object.keys(perfil).filter((k) => !k.startsWith('_'));
  return [...ORDEM_FATORES.filter((f) => chaves.includes(f)), ...chaves.filter((f) => !ORDEM_FATORES.includes(f))];
};

export const ehEscolhaForcada = (perfil) => perfil?._meta?.formato === 'escolha_forcada';

const FATOR_INFO = {
  'Abertura': {
    oque: 'Curiosidade, gosto por novidade e por aprender.',
    pergunta: 'Conte a última vez que você precisou aprender algo novo ou mudar o jeito de fazer uma tarefa. O que foi mais difícil?',
  },
  'Organização': {
    oque: 'Planejamento, capricho e cumprimento de prazos e combinados.',
    pergunta: 'Como você controla suas tarefas e prazos numa semana cheia? Conte uma vez em que algo atrasou e o que você fez.',
  },
  'Extroversão': {
    oque: 'Energia no contato com pessoas e iniciativa para falar e puxar a frente.',
    pergunta: 'Conte uma situação em que você precisou procurar alguém que não conhecia ou falar para um grupo. Como foi?',
  },
  'Amabilidade': {
    oque: 'Cooperação, paciência e cuidado com os outros.',
    pergunta: 'Conte um desentendimento com um colega ou cliente. O que você fez e como terminou?',
  },
  'Estabilidade emocional': {
    oque: 'Calma sob pressão; lida bem com crítica e imprevisto.',
    pergunta: 'Conte uma situação recente de muita pressão ou uma crítica difícil. Como você reagiu nos dias seguintes?',
  },
};

const faixa = (pct) => (pct >= 75 ? { rotulo: 'marcante', cls: 'text-emerald-600' } : pct <= 25 ? { rotulo: 'pouco presente', cls: 'text-amber-600' } : { rotulo: 'intermediário', cls: 'text-muted-foreground' });

const POLO = { positivo: 'Qualidades', negativo: 'Pontos fracos', sinceridade: 'Sinceridade' };

export function AvisoSinceridade({ meta, compacto = false }) {
  const s = meta?.sinceridade;
  if (!s || !s.total) return null;
  if (s.nivel === 'ok') {
    if (compacto) return null;
    return <p className="inline-flex items-center gap-1 text-[11px] text-emerald-600"><ShieldCheck size={12} /> Sinceridade ok ({s.ideais} de {s.total} frases "boas demais")</p>;
  }
  const alto = s.nivel === 'alto';
  if (compacto) return <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${alto ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'}`}><AlertTriangle size={10} /> {alto ? 'pode estar maquiado' : 'sinceridade: atenção'}</span>;
  return (
    <div className={`rounded-lg border px-3 py-2.5 text-xs flex gap-2 ${alto ? 'border-red-300 bg-red-50 text-red-800 dark:bg-red-900/20 dark:text-red-200 dark:border-red-800' : 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800'}`}>
      <AlertTriangle size={15} className="flex-shrink-0 mt-0.5" />
      <p>
        <b>{alto ? 'Resultado pode estar maquiado.' : 'Atenção à sinceridade.'}</b> O candidato escolheu {s.ideais} de {s.total} frases
        "boas demais para ser verdade" (ex.: nunca ter perdido um prazo). {alto ? 'Não confie no perfil sem confirmar na entrevista.' : 'Vale confirmar os pontos fortes na entrevista.'}
      </p>
    </div>
  );
}

export default function PerfilEscolhaForcada({ perfil, prova = [], respostas = {}, eventos = {} }) {
  const meta = perfil?._meta || {};
  const fatores = fatoresDoPerfil(perfil);
  const tpq = eventos?.tempo_por_questao || {};
  const emBranco = (meta.pares || 0) - (meta.respondidos || 0);
  const rapido = meta.tempo_mediano_seg != null && meta.tempo_mediano_seg < 3;
  const maisBaixos = [...fatores].sort((a, b) => (perfil[a]?.pct ?? 0) - (perfil[b]?.pct ?? 0)).slice(0, 2);
  const areas = melhoresAreas(perfil);
  const ranking = rankingAreas(perfil);
  const maquiado = meta?.sinceridade?.nivel === 'alto';

  return (
    <>
      <p className="text-xs text-muted-foreground mb-3">
        O candidato escolheu, em cada par, a frase que mais parece com ele. Cada par dá 1 ponto a um traço e o total é fixo —
        <b> ninguém consegue sair alto em tudo</b>. Leia como as <b>prioridades</b> da pessoa, não como nota.
      </p>

      <div className="space-y-2 mb-4">
        <AvisoSinceridade meta={meta} />
        {rapido && <p className="inline-flex items-center gap-1 text-[11px] text-amber-600"><Clock size={12} /> Respondeu muito rápido (mediana de {meta.tempo_mediano_seg}s por par) — pode não ter lido com atenção.</p>}
        {emBranco > 0 && <p className="text-[11px] text-amber-600">{emBranco} par(es) ficaram sem resposta.</p>}
      </div>

      <div className="space-y-3 mb-5">
        {fatores.map((f) => {
          const v = perfil[f] || {};
          const pct = Math.max(0, Math.min(100, v.pct ?? 0));
          const fx = faixa(pct);
          return (
            <div key={f}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-foreground">{f}</span>
                <span className="text-muted-foreground">{v.pontos} de {v.max} <span className={`text-[10px] font-semibold ${fx.cls}`}>· {fx.rotulo}</span></span>
              </div>
              <div className="relative h-2.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-brand-orange rounded-full" style={{ width: `${pct}%` }} />
                <div className="absolute inset-y-0 left-1/2 w-px bg-foreground/30" title="meio da escala" />
              </div>
              {FATOR_INFO[f] && <p className="text-[11px] text-muted-foreground mt-0.5">{FATOR_INFO[f].oque}</p>}
            </div>
          );
        })}
      </div>

      {ranking.length > 0 && (
        <div className="rounded-lg border border-border px-3 py-2.5 mb-3">
          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-1.5"><Building2 size={13} className="text-brand-orange" /> Áreas da Young que mais combinam</p>
          {areas.length === 0 ? (
            <p className="text-xs text-muted-foreground">Traços equilibrados: nenhuma área se destaca. Use a entrevista para decidir.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {areas.map((a) => (
                <span key={a.area} className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground bg-brand-orange/10 border border-brand-orange/30 px-2 py-1 rounded-lg" title={`Pesam: ${a.tracos.join(', ')}`}>
                  {a.area} <span className="text-[10px] font-bold text-brand-orange">{a.aderencia}%</span>
                </span>
              ))}
            </div>
          )}
          <details className="mt-2">
            <summary className="text-[11px] text-muted-foreground cursor-pointer hover:text-foreground">Ver todas as áreas e os traços que pesam em cada uma</summary>
            <div className="mt-2 space-y-1">
              {ranking.map((a) => (
                <div key={a.area} className="flex items-center gap-2 text-[11px]">
                  <span className="w-28 flex-shrink-0 text-foreground">{a.area}</span>
                  <div className="w-20 flex-shrink-0 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full bg-brand-orange/70 rounded-full" style={{ width: `${a.aderencia}%` }} /></div>
                  <span className="w-8 flex-shrink-0 text-right text-muted-foreground">{a.aderencia}%</span>
                  <span className="text-muted-foreground truncate">{a.tracos.join(' · ')}</span>
                </div>
              ))}
            </div>
          </details>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            Sugestão calculada pelos traços que mais pesam em cada área (pesos iniciais, ainda sem calibração com dados da Young).{' '}
            {maquiado ? <b className="text-red-600">Como o resultado pode estar maquiado, não use esta sugestão sem confirmar na entrevista.</b> : 'É ponto de partida, não veredito.'}
          </p>
        </div>
      )}

      {maisBaixos.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5 mb-5">
          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-1.5"><MessageCircleQuestion size={13} className="text-brand-orange" /> Para confirmar na entrevista</p>
          <ul className="space-y-1.5">
            {maisBaixos.filter((f) => FATOR_INFO[f]).map((f) => (
              <li key={f} className="text-xs text-muted-foreground"><b className="text-foreground">{f} ({perfil[f]?.pontos} de {perfil[f]?.max}):</b> {FATOR_INFO[f].pergunta}</li>
            ))}
            <li className="text-xs text-muted-foreground">Nos traços mais altos, peça um exemplo concreto e recente — quem maquiou a resposta costuma não ter.</li>
          </ul>
        </div>
      )}

      <h4 className="text-sm font-semibold text-foreground mb-2 pt-2 border-t border-border">Respostas por par</h4>
      <div className="space-y-2">
        {prova.map((q) => {
          const r = respostas[q.slot] ?? respostas[String(q.slot)];
          const rn = r == null ? null : Number(r);
          const tempo = tpq[q.slot] ?? tpq[String(q.slot)];
          return (
            <div key={q.slot} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{POLO[q.polo] || q.polo}</span>
                <span className="text-[11px] text-muted-foreground">{rn == null ? 'Em branco' : ''}{tempo != null ? ` ${tempo}s` : ''}</span>
              </div>
              <div className="space-y-1">
                {(q.opcoes || []).map((op, i) => {
                  const escolhida = rn === i;
                  return (
                    <div key={i} className={`text-xs flex items-start gap-2 px-2 py-1.5 rounded ${escolhida ? 'bg-brand-orange/10 text-foreground' : 'text-muted-foreground'}`}>
                      <span className={`mt-0.5 w-3 h-3 rounded-full border flex-shrink-0 ${escolhida ? 'bg-brand-orange border-brand-orange' : 'border-muted-foreground/40'}`} />
                      <span className="flex-1">{op.texto}</span>
                      <span className="text-[10px] uppercase font-semibold flex-shrink-0 opacity-70">{op.fator || (op.ideal ? 'boa demais' : 'admissão')}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
