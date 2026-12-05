import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Clock, Loader2, LogOut } from 'lucide-react';
import { supabase } from '../../supabase';
import { NOTA_MAX, notaValida, respostaDe, resumoCorrecao, sinaisDaTentativa } from '../../avaliacoes/correcaoEscrita';

// Correção de uma avaliação de RESPOSTA ESCRITA: quem corrige lê o que o candidato escreveu,
// dá de 0 a 10 em cada questão e, se quiser, deixa comentário e um parecer geral.
// Quem grava e calcula a nota final é a RPC talents_aval_corrigir_escrita (a conta daqui é só a prévia).

const fmtDur = (s) => { s = Math.round(s || 0); return s >= 60 ? `${Math.floor(s / 60)}min${String(s % 60).padStart(2, '0')}s` : `${s}s`; };
const fmtNota = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const fmtData = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const NOTAS = Array.from({ length: NOTA_MAX + 1 }, (_, i) => i);

const itensIniciais = (salvos) => {
  const out = {};
  for (const [slot, it] of Object.entries(salvos || {})) {
    out[slot] = { nota: notaValida(it?.nota) ? it.nota : undefined, comentario: it?.comentario || '' };
  }
  return out;
};

export default function CorrecaoEscrita({ tentativa, onSaved }) {
  const prova = useMemo(() => (Array.isArray(tentativa?.prova) ? tentativa.prova : []), [tentativa?.prova]);
  const respostas = tentativa?.respostas || {};
  const ev = tentativa?.eventos || {};
  const [itens, setItens] = useState(() => itensIniciais(tentativa?.correcao?.itens));
  const [parecer, setParecer] = useState(tentativa?.correcao?.parecer || '');
  const [saving, setSaving] = useState(false);
  const [aviso, setAviso] = useState(null); // { ok, texto }
  const [gravado, setGravado] = useState({ em: tentativa?.corrigido_em || null, por: tentativa?.corrigido_por || null });

  const resumo = useMemo(() => resumoCorrecao(prova, respostas, itens), [prova, respostas, itens]);
  const sinais = sinaisDaTentativa(ev);
  const entregue = !!tentativa?.concluido_em;

  const mudar = (slot, campos) => { setItens((p) => ({ ...p, [slot]: { ...p[slot], ...campos } })); setAviso(null); };
  // Clicar de novo na mesma nota tira a nota.
  const darNota = (slot, n) => mudar(slot, { nota: itens[slot]?.nota === n ? undefined : n });

  const salvar = async () => {
    setSaving(true); setAviso(null);
    try {
      const payload = {};
      for (const q of prova) {
        const it = itens[q.slot];
        if (!it) continue;
        const o = {};
        if (notaValida(it.nota)) o.nota = it.nota;
        if (String(it.comentario || '').trim()) o.comentario = String(it.comentario).trim();
        if (Object.keys(o).length) payload[q.slot] = o;
      }
      const { data, error } = await supabase.rpc('talents_aval_corrigir_escrita', {
        p_tentativa_id: tentativa.id, p_itens: payload, p_parecer: parecer.trim() || null,
      });
      if (error) throw error;
      const faltam = (data?.total || 0) - (data?.corrigidas || 0);
      setGravado({ em: data?.completa ? new Date().toISOString() : null, por: null });
      setAviso({ ok: true, texto: data?.completa ? `Correção concluída. Nota ${fmtNota(data.nota)}.` : `Correção salva. ${faltam === 1 ? 'Falta 1 questão' : `Faltam ${faltam} questões`} para fechar a nota.` });
      onSaved?.(data);
    } catch (e) {
      setAviso({ ok: false, texto: e?.message || 'Erro ao salvar a correção.' });
    } finally { setSaving(false); }
  };

  return (
    <div>
      {/* resumo */}
      <div className="flex items-center gap-x-4 gap-y-1 flex-wrap text-sm mb-3 pb-3 border-b border-border">
        <span className="font-bold text-foreground">{resumo.completa ? `Nota ${fmtNota(resumo.nota)}` : `Corrigidas ${resumo.corrigidas} de ${resumo.total}`}</span>
        {resumo.completa && <span className="text-xs text-muted-foreground">média das {resumo.total} questões × 10</span>}
        {tentativa?.tempo_segundos != null && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock size={13} /> Total {fmtDur(tentativa.tempo_segundos)}</span>}
        {gravado.em && <span className="text-xs text-muted-foreground">Corrigida em {fmtData(gravado.em)}{gravado.por ? ` por ${gravado.por}` : ''}</span>}
      </div>

      {!entregue && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 mb-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
          <p>O candidato <b>não finalizou</b>. Abaixo está o que ficou salvo automaticamente enquanto ele escrevia.</p>
        </div>
      )}

      {sinais.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap mb-3">
          {sinais.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
              <AlertTriangle size={11} /> {s.texto}{s.seg ? ` · ${fmtDur(s.seg)}` : ''}
            </span>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground mb-3">Dê de 0 a {NOTA_MAX} em cada resposta. Resposta em branco vale 0. A nota final sai quando todas tiverem nota.</p>

      {/* questões */}
      <div className="space-y-3">
        {prova.map((q) => {
          const resp = respostaDe(respostas, q.slot);
          const it = itens[q.slot] || {};
          const tempo = ev.tempo_por_questao?.[q.slot];
          const fora = ev.fora_por_questao?.[q.slot];
          const colou = ev.colou_por_questao?.[q.slot];
          const colouChars = ev.colou_chars_por_questao?.[q.slot];
          return (
            <div key={q.slot} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2 mb-1 flex-wrap">
                <p className="text-sm font-semibold text-foreground">{q.slot + 1}. {q.titulo || 'Questão'}</p>
                <span className="inline-flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
                  {tempo != null && <span className="inline-flex items-center gap-0.5"><Clock size={11} /> {fmtDur(tempo)}</span>}
                  {fora > 0 && <span className="inline-flex items-center gap-0.5 text-amber-600"><LogOut size={11} /> fora {fmtDur(fora)}</span>}
                  {colou > 0 && <span className="inline-flex items-center gap-0.5 text-amber-600 font-medium"><AlertTriangle size={11} /> colou {colou}×{colouChars ? ` (${colouChars.toLocaleString('pt-BR')} caracteres)` : ''}</span>}
                </span>
              </div>

              <details className="mb-2">
                <summary className="text-[11px] text-muted-foreground cursor-pointer hover:text-foreground">Ver enunciado</summary>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap mt-1.5">{q.enunciado}</p>
              </details>

              {resp
                ? <p className="text-sm text-foreground whitespace-pre-wrap border-l-2 border-brand-orange pl-3 py-0.5">{resp}</p>
                : <p className="text-sm text-muted-foreground italic border-l-2 border-border pl-3 py-0.5">Em branco — vale 0.</p>}

              {q.criterio && <p className="text-[11px] text-muted-foreground bg-muted/40 rounded px-2 py-1.5 mt-2"><b className="text-foreground">O que observar:</b> {q.criterio}</p>}

              {resp && (
                <div className="mt-2.5">
                  <div className="flex items-center gap-1 flex-wrap" role="group" aria-label={`Nota da questão ${q.slot + 1}`}>
                    <span className="text-[11px] font-medium text-muted-foreground mr-1">Nota</span>
                    {NOTAS.map((n) => {
                      const sel = it.nota === n;
                      return (
                        <button key={n} type="button" aria-pressed={sel} onClick={() => darNota(q.slot, n)}
                          className={`w-7 h-7 rounded-md text-xs font-bold border transition-colors ${sel ? 'bg-brand-orange border-brand-orange text-white' : 'border-border text-muted-foreground hover:text-foreground hover:border-brand-orange/50'}`}>{n}</button>
                      );
                    })}
                  </div>
                  <input value={it.comentario || ''} onChange={(e) => mudar(q.slot, { comentario: e.target.value })} maxLength={2000}
                    aria-label={`Comentário da questão ${q.slot + 1}`} placeholder="Comentário (opcional)"
                    className="w-full mt-2 px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* parecer + salvar */}
      <div className="mt-4">
        <label htmlFor="parecer-escrita" className="text-xs font-medium text-muted-foreground">Parecer geral (opcional)</label>
        <textarea id="parecer-escrita" value={parecer} onChange={(e) => { setParecer(e.target.value); setAviso(null); }} rows={2} maxLength={4000}
          className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-foreground text-sm resize-y" placeholder="Pontos fortes, pontos de atenção, recomendação…" />
      </div>

      <div className="sticky bottom-0 -mx-6 -mb-6 mt-4 px-6 py-3 bg-card border-t border-border flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs min-w-0">
          {aviso
            ? <p role="status" className={`inline-flex items-center gap-1 font-medium ${aviso.ok ? 'text-emerald-600' : 'text-red-600'}`}>{aviso.ok && <Check size={13} />}{aviso.texto}</p>
            : <p className="text-muted-foreground">{resumo.completa ? `Todas com nota: nota final ${fmtNota(resumo.nota)}.` : `${resumo.faltam === 1 ? 'Falta 1 questão' : `Faltam ${resumo.faltam} questões`} — dá para salvar e continuar depois.`}</p>}
        </div>
        <button onClick={salvar} disabled={saving} className="px-4 py-2 rounded-lg bg-brand-orange text-white text-sm font-medium hover:bg-orange-600 disabled:opacity-50 inline-flex items-center gap-1.5">
          {saving && <Loader2 size={14} className="animate-spin" />} Salvar correção
        </button>
      </div>
    </div>
  );
}
