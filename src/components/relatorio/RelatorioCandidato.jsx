import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Printer, X, SlidersHorizontal, AlertTriangle } from 'lucide-react';
import { supabase } from '../../supabase';
import { currentUserInfo } from '../../utils/tests';
import { getPhotoPublicUrl } from '../../utils/urlUtils';
import { carregarRelatorio } from '../../relatorio/carregarRelatorio';
import { montarRelatorio, nomeArquivo, fmtDiaHora, SECOES, LIMITE_WHATSAPP } from '../../relatorio/relatorioCandidato';

// Relatório completo do candidato: uma "folha" que junta tudo o que existe sobre a pessoa
// (currículo, candidaturas, entrevistas e comentários, testes, avaliações, antecedentes,
// WhatsApp e histórico) e sai em PDF pelo "Imprimir" do navegador.
//
// É uma folha de papel: sempre clara, mesmo com o sistema no tema escuro, e na impressão
// só ela aparece (o resto da página é escondido pelo CSS abaixo).

const CSS = `
.rel-overlay{background:rgba(12,12,12,.72);overflow-y:auto;-webkit-overflow-scrolling:touch;color-scheme:light;
  --rel-fg:#17140f;--rel-muted:#726b60;--rel-line:#e6e1d7;--rel-soft:#f6f5f2;--rel-accent:#fe5009;--rel-accent-deep:#b23600;
  --rel-good:#1a7a46;--rel-bad:#c7382f;
  --rel-display:'Space Grotesk',ui-sans-serif,system-ui,sans-serif;
  --rel-body:Inter,'Segoe UI',system-ui,-apple-system,Roboto,'Helvetica Neue',Arial,sans-serif;}
.rel-barra{position:sticky;top:0;z-index:2;background:#0c0c0c;color:#f2efe9;font-family:var(--rel-display)}
.rel-barra-linha{max-width:880px;margin:0 auto;padding:10px max(16px,env(safe-area-inset-left));display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.rel-barra-titulo{font-size:14px;font-weight:600;letter-spacing:-.01em;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rel-btn{display:inline-flex;align-items:center;gap:7px;border-radius:11px;font:600 13px var(--rel-display);padding:8px 13px;border:1px solid rgba(255,255,255,.22);background:transparent;color:#f2efe9;cursor:pointer;transition:background .15s,transform .1s}
.rel-btn:hover{background:rgba(255,255,255,.1)}
.rel-btn:active{transform:translateY(1px)}
.rel-btn:focus-visible{outline:2px solid var(--rel-accent);outline-offset:2px}
.rel-btn[disabled]{opacity:.5;cursor:default}
.rel-btn-primario{background:var(--rel-accent);border-color:var(--rel-accent);color:#fff}
.rel-btn-primario:hover{background:#e04808}
.rel-opcoes{max-width:880px;margin:0 auto;padding:4px max(16px,env(safe-area-inset-left)) 14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px 18px;font:400 13px var(--rel-body)}
.rel-opcoes label{display:flex;align-items:flex-start;gap:8px;cursor:pointer;line-height:1.35}
.rel-opcoes input{accent-color:var(--rel-accent);margin-top:2px}
.rel-opcoes label[data-off="1"]{opacity:.45;cursor:default}

.rel-folha{background:#fff;color:var(--rel-fg);max-width:880px;margin:18px auto 40px;padding:44px 48px 36px;border-radius:4px;box-shadow:0 24px 50px -22px rgba(0,0,0,.6);
  font:400 13.5px/1.55 var(--rel-body);overflow-wrap:anywhere}
.rel-folha *{box-sizing:border-box}
.rel-estado{padding:70px 20px;text-align:center;color:var(--rel-muted)}
.rel-estado svg{display:inline-block;vertical-align:-4px;margin-right:8px}

.rel-topo{display:flex;gap:18px;align-items:flex-start;border-bottom:2px solid var(--rel-fg);padding-bottom:18px}
.rel-foto{width:84px;height:84px;border-radius:11px;object-fit:cover;flex:none;border:1px solid var(--rel-line)}
.rel-topo-texto{flex:1;min-width:0}
.rel-eyebrow{display:flex;align-items:center;gap:9px;font:600 10.5px var(--rel-body);letter-spacing:.15em;text-transform:uppercase;color:var(--rel-muted)}
.rel-eyebrow::before{content:'';width:20px;height:2px;background:var(--rel-accent);flex:none}
.rel-nome{font:600 28px/1.08 var(--rel-display);letter-spacing:-.02em;margin:7px 0 6px;text-wrap:balance}
.rel-contato{color:var(--rel-muted);font-size:13px}
.rel-contato span+span::before{content:'·';margin:0 7px}
.rel-etapa{display:inline-block;margin-top:9px;padding:3px 10px;border-radius:999px;background:#ffe7dc;color:var(--rel-accent-deep);font:700 10.5px var(--rel-body);letter-spacing:.06em;text-transform:uppercase}
.rel-gerado{margin-top:10px;font-size:11.5px;color:var(--rel-muted)}

.rel-aviso{margin-top:16px;border:1px solid #e3b7a2;background:#fff4ee;border-radius:8px;padding:10px 13px;font-size:12.5px;display:flex;gap:9px;align-items:flex-start}
.rel-aviso svg{flex:none;margin-top:2px;color:var(--rel-accent-deep)}

.rel-resumo{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;margin:18px 0 0;border:1px solid var(--rel-line);border-radius:8px;overflow:hidden;background:var(--rel-line)}
.rel-resumo div{padding:10px 12px;min-width:0;background:#fff}
.rel-resumo dt{font:600 9.5px var(--rel-body);letter-spacing:.1em;text-transform:uppercase;color:var(--rel-muted)}
.rel-resumo dd{margin:3px 0 0;font:600 13.5px/1.3 var(--rel-display);font-variant-numeric:tabular-nums}

.rel-secao{margin-top:30px}
.rel-secao>h2{font:600 17px var(--rel-display);letter-spacing:-.01em;margin:0 0 4px;padding-bottom:7px;border-bottom:1px solid var(--rel-fg);display:flex;align-items:baseline;gap:10px}
.rel-secao>h2 small{font:400 12px var(--rel-body);color:var(--rel-muted);letter-spacing:0}
.rel-secao h3{font:600 13px var(--rel-display);margin:18px 0 6px;letter-spacing:-.005em}
.rel-vazio{color:var(--rel-muted);font-style:italic;margin:10px 0 0}
.rel-falhou{color:var(--rel-accent-deep);font-weight:600;margin:10px 0 0}
.rel-falhou svg{display:inline-block;vertical-align:-2px;margin-right:4px}
.rel-nota-rodape{color:var(--rel-muted);font-size:12px;margin:8px 0 0}

.rel-dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 26px;margin:0}
.rel-dl>div{display:flex;gap:8px;padding:4px 0;border-bottom:1px dotted var(--rel-line);min-width:0}
.rel-dl dt{color:var(--rel-muted);flex:none;width:42%;font-size:12.5px}
.rel-dl dd{margin:0;flex:1;min-width:0}
.rel-dl>div.rel-longo{grid-column:1/-1;display:block;border-bottom:0;padding-top:8px}
.rel-dl>div.rel-longo dt{width:auto;margin-bottom:2px}
.rel-pre{white-space:pre-wrap;margin:0}
.rel-folha a{color:var(--rel-accent-deep);text-decoration:underline}

.rel-tabela{width:100%;border-collapse:collapse;margin-top:8px;font-size:12.5px}
.rel-tabela th{text-align:left;font:600 9.5px var(--rel-body);letter-spacing:.1em;text-transform:uppercase;color:var(--rel-muted);padding:5px 8px 5px 0;border-bottom:1px solid var(--rel-line)}
.rel-tabela td{padding:5px 8px 5px 0;border-bottom:1px solid var(--rel-line);vertical-align:top}
.rel-tabela td.rel-quando{white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--rel-muted);width:1%}
.rel-tabela td small{color:var(--rel-muted);display:block}

.rel-bloco{margin-top:14px;padding-left:12px;border-left:3px solid var(--rel-line)}
.rel-bloco-acento{border-left-color:var(--rel-accent)}
.rel-bloco-topo{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:4px}
.rel-bloco-topo strong{font:600 14px var(--rel-display)}
.rel-bloco-topo span{color:var(--rel-muted);font-size:12px}
.rel-chip{display:inline-block;padding:1px 8px;border-radius:999px;border:1px solid var(--rel-line);font:600 10.5px var(--rel-body);color:var(--rel-muted);white-space:nowrap}
.rel-chip-bom{border-color:#b9d9c6;color:var(--rel-good)}
.rel-chip-ruim{border-color:#eab9b4;color:var(--rel-bad)}
.rel-sinais{color:var(--rel-accent-deep);font-size:12.5px;margin:4px 0 0}

.rel-fatores{margin:8px 0 0;display:grid;gap:5px;max-width:520px}
.rel-fator{display:grid;grid-template-columns:170px minmax(0,1fr) 44px;gap:10px;align-items:center;font-size:12.5px}
.rel-fator i{display:block;height:7px;border-radius:999px;background:#e7e2d8;overflow:hidden}
.rel-fator i b{display:block;height:100%;background:var(--rel-accent)}
.rel-fator span:last-child{text-align:right;font-variant-numeric:tabular-nums;color:var(--rel-muted)}

.rel-questao{margin-top:12px}
.rel-questao-topo{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.rel-questao-topo strong{font:600 12.5px var(--rel-display)}
.rel-questao-topo span{color:var(--rel-muted);font-size:11.5px}
.rel-enunciado{color:var(--rel-muted);white-space:pre-wrap;margin:2px 0 4px;font-size:12.5px}
.rel-resposta{white-space:pre-wrap;margin:0;padding:8px 11px;background:var(--rel-soft);border-radius:6px}
.rel-comentario{margin:5px 0 0;font-size:12.5px}
.rel-comentario b{font-weight:600}

.rel-dia{margin-top:14px}
.rel-dia-titulo{font:600 10.5px var(--rel-body);letter-spacing:.1em;text-transform:uppercase;color:var(--rel-muted);border-bottom:1px solid var(--rel-line);padding-bottom:3px;margin-bottom:5px}
.rel-msg{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;padding:3px 0 3px 9px;border-left:3px solid var(--rel-line);margin-bottom:3px;font-size:12.5px}
.rel-msg-young{border-left-color:var(--rel-accent)}
.rel-msg time{color:var(--rel-muted);font-variant-numeric:tabular-nums}
.rel-msg b{font-weight:600}
.rel-msg p{margin:0;white-space:pre-wrap}
.rel-msg em{color:var(--rel-muted)}

.rel-rodape{margin-top:34px;padding-top:10px;border-top:1px solid var(--rel-line);color:var(--rel-muted);font-size:11px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}

@media (max-width:640px){
  .rel-folha{margin:0;border-radius:0;padding:26px 18px}
  .rel-resumo{grid-template-columns:repeat(2,minmax(0,1fr))}
  .rel-dl{grid-template-columns:minmax(0,1fr)}
  .rel-fator{grid-template-columns:120px minmax(0,1fr) 40px}
}
@media (prefers-reduced-motion:reduce){.rel-btn{transition:none}}

@media print{
  html,body{background:#fff !important;height:auto !important;min-height:0 !important;overflow:visible !important}
  body>*:not(.rel-overlay){display:none !important}
  .rel-overlay{position:static !important;inset:auto !important;overflow:visible !important;background:#fff !important;backdrop-filter:none !important}
  .rel-barra{display:none !important}
  .rel-folha{max-width:none;margin:0;padding:0;box-shadow:none;border-radius:0;font-size:10.5pt}
  .rel-folha,.rel-folha *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .rel-secao>h2,.rel-secao h3,.rel-bloco-topo,.rel-questao-topo,.rel-dia-titulo{break-after:avoid;page-break-after:avoid}
  .rel-topo,.rel-resumo,.rel-aviso,.rel-tabela tr,.rel-dl>div:not(.rel-longo),.rel-fatores,.rel-msg{break-inside:avoid;page-break-inside:avoid}
  .rel-folha a{color:inherit}
}
`;

// Margens da folha. Entra na página só enquanto se imprime (ver o efeito no componente).
export const PAGINA_CSS = '@page{size:A4;margin:14mm 13mm 15mm}';

const SECOES_INICIAIS = Object.fromEntries(SECOES.map((s) => [s.key, true]));

function Secao({ titulo, contagem, children }) {
  return (
    <section className="rel-secao">
      <h2>{titulo}{contagem != null && <small>{contagem}</small>}</h2>
      {children}
    </section>
  );
}

const Vazio = ({ children = 'Nada registrado.' }) => <p className="rel-vazio">{children}</p>;

// Parte que não veio do banco: diz isso com todas as letras, em vez de parecer que não existe nada.
const NaoCarregou = ({ oque }) => (
  <p className="rel-falhou"><AlertTriangle size={13} /> Não foi possível carregar {oque}. Feche e abra o relatório de novo.</p>
);

function Curriculo({ grupos }) {
  if (!grupos.length) return <Vazio>Nenhum dado de currículo preenchido.</Vazio>;
  return grupos.map((g) => (
    <div key={g.titulo}>
      <h3>{g.titulo}</h3>
      <dl className="rel-dl">
        {g.itens.map((i, k) => (
          <div key={k} className={i.longo ? 'rel-longo' : undefined}>
            {i.rotulo && <dt>{i.rotulo}</dt>}
            <dd className={i.longo ? 'rel-pre' : undefined}>
              {i.link ? <a href={i.valor} target="_blank" rel="noreferrer noopener">{i.valor}</a> : i.valor}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  ));
}

function LinhaDoTempo({ eventos }) {
  if (!eventos.length) return <Vazio />;
  return (
    <table className="rel-tabela">
      <thead><tr><th>Quando</th><th>O que aconteceu</th></tr></thead>
      <tbody>
        {eventos.map((e, i) => (
          <tr key={i}>
            <td className="rel-quando">{e.quando}</td>
            <td>{e.titulo}{e.detalhe && <small>{e.detalhe}</small>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Processo({ rel }) {
  return (
    <>
      <h3>Candidaturas</h3>
      {rel.falhou.candidaturas ? <NaoCarregou oque="as candidaturas" /> : rel.candidaturas.length === 0 ? <Vazio>Nenhuma candidatura a vaga.</Vazio> : (
        <table className="rel-tabela">
          <thead><tr><th>Quando</th><th>Vaga</th><th>Situação</th></tr></thead>
          <tbody>
            {rel.candidaturas.map((a) => (
              <tr key={a.id}>
                <td className="rel-quando">{a.em}</td>
                <td>
                  {a.vaga}{a.empresa && <small>{a.empresa}</small>}
                  {a.notas.map((n, i) => <small key={i}>Nota{n.por ? ` de ${n.por}` : ''}{n.quando ? ` em ${n.quando}` : ''}: {n.texto}</small>)}
                </td>
                <td>{a.status}{a.encerradaEm && <small>Encerrada em {a.encerradaEm}{a.motivo ? ` — ${a.motivo}` : ''}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3>Mapeamentos de interesse</h3>
      {rel.falhou.mapeamentos ? <NaoCarregou oque="os mapeamentos" /> : rel.mapeamentos.length === 0 ? <Vazio>Não foi mapeado para nenhuma função.</Vazio> : (
        <table className="rel-tabela">
          <thead><tr><th>Quando</th><th>Função</th><th>Nível</th><th>Situação</th></tr></thead>
          <tbody>
            {rel.mapeamentos.map((m) => (
              <tr key={m.id}>
                <td className="rel-quando">{m.em}</td>
                <td>{m.rotulo}{m.cidade && <small>{m.cidade}</small>}{m.obs && <small>Obs.: {m.obs}</small>}{m.por && <small>Mapeado por {m.por}</small>}</td>
                <td>{m.nivel}</td>
                <td>{m.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function Conversas({ rel }) {
  const nada = rel.conversas.length === 0 && rel.anotacoesAntigas.length === 0;
  if (nada && !rel.falhou.interacoes) return <Vazio>Nenhuma entrevista ou comentário registrado.</Vazio>;
  return (
    <>
      {rel.falhou.interacoes && <NaoCarregou oque="as entrevistas e os comentários" />}
      {rel.conversas.map((c) => (
        <article key={c.id} className="rel-bloco rel-bloco-acento">
          <div className="rel-bloco-topo">
            <strong>{c.tipo}</strong>
            <span>{c.quando}{c.por ? ` · registrado por ${c.por}` : ''}</span>
          </div>
          {c.relato ? <p className="rel-pre">{c.relato}</p> : <Vazio>Sem anotações.</Vazio>}
        </article>
      ))}
      {rel.anotacoesAntigas.length > 0 && (
        <>
          <h3>Anotações antigas da ficha</h3>
          {rel.anotacoesAntigas.map((a, i) => (
            <article key={i} className="rel-bloco">
              <div className="rel-bloco-topo"><strong>{a.rotulo}</strong>{a.quando && <span>{a.quando}</span>}</div>
              <p className="rel-pre">{a.valor}</p>
            </article>
          ))}
        </>
      )}
    </>
  );
}

function Avaliacao({ a, comRespostas }) {
  const chipNota = a.nota !== '' ? <span className="rel-chip rel-chip-bom">Nota {a.nota}</span> : null;
  return (
    <article className="rel-bloco">
      <div className="rel-bloco-topo">
        <strong>{a.nome}</strong>
        <span className="rel-chip">{a.tipoLabel}</span>
        <span className="rel-chip">{a.situacao}</span>
        {chipNota}
      </div>
      <p className="rel-nota-rodape" style={{ margin: 0 }}>
        Enviada em {a.enviadaEm || 'data não registrada'}{a.canais ? ` por ${a.canais}` : ''}{a.enviadaPor ? ` (${a.enviadaPor})` : ''}
        {a.concluidaEm ? ` · ${a.tipo === 'pratica' ? 'devolvida' : 'concluída'} em ${a.concluidaEm}` : ''}
        {a.tempo ? ` · tempo ${a.tempo}` : ''}
      </p>
      {a.resumo.length > 0 && <p style={{ margin: '4px 0 0' }}>{a.resumo.join(' · ')}</p>}
      {a.sinais.length > 0 && <p className="rel-sinais">Sinais registrados durante a avaliação: {a.sinais.join(' · ')}</p>}

      {a.perfil && (
        <>
          <div className="rel-fatores">
            {a.perfil.fatores.map((f) => (
              <div key={f.nome} className="rel-fator">
                <span>{f.nome}</span>
                <i><b style={{ width: `${f.pct}%` }} /></i>
                <span>{a.perfil.forcada && f.pontos != null ? `${f.pontos}/${f.max}` : `${Math.round(f.pct)}%`}</span>
              </div>
            ))}
          </div>
          {a.perfil.combinaCom.length > 0 && <p style={{ margin: '6px 0 0' }}>Áreas que combinam com o perfil: {a.perfil.combinaCom.join(', ')}.</p>}
          {a.perfil.sinceridade && <p className="rel-nota-rodape">{a.perfil.sinceridade}</p>}
        </>
      )}

      {a.escrita && (
        <p style={{ margin: '4px 0 0' }}>
          Correção: {a.escrita.correcao}
          {a.escrita.corrigidoEm ? ` em ${a.escrita.corrigidoEm}` : ''}{a.escrita.corrigidoPor ? ` por ${a.escrita.corrigidoPor}` : ''}.
        </p>
      )}
      {a.escrita?.parecer && <p className="rel-comentario"><b>Parecer de quem corrigiu:</b> <span className="rel-pre">{a.escrita.parecer}</span></p>}

      {comRespostas && a.questoes.length > 0 && a.questoes.map((q) => (
        <div key={q.n} className="rel-questao">
          <div className="rel-questao-topo">
            <strong>Questão {q.n}{q.titulo ? ` — ${q.titulo}` : ''}</strong>
            {q.resultado && <span className={`rel-chip ${q.resultado === 'Acertou' ? 'rel-chip-bom' : q.resultado === 'Errou' ? 'rel-chip-ruim' : ''}`}>{q.resultado}</span>}
            {a.escrita && q.nota !== '' && <span className="rel-chip">Nota {q.nota} de 10</span>}
            {q.tempo && <span>{q.tempo}</span>}
            {q.colou && <span>colou texto</span>}
          </div>
          {q.enunciado && <p className="rel-enunciado">{q.enunciado}</p>}
          {a.escrita
            ? (q.resposta ? <p className="rel-resposta">{q.resposta}</p> : <Vazio>Deixou em branco.</Vazio>)
            : (
              <p style={{ margin: 0 }}>
                {q.marcou ? <>Marcou: {q.marcou}</> : 'Não marcou nenhuma alternativa.'}
                {q.resultado !== 'Acertou' && q.correta ? <><br />Correta: {q.correta}</> : null}
              </p>
            )}
          {q.comentario && <p className="rel-comentario"><b>Comentário da correção:</b> <span className="rel-pre">{q.comentario}</span></p>}
        </div>
      ))}
    </article>
  );
}

function Testes({ rel, comRespostas }) {
  return (
    <>
      <h3>Testes registrados pelo RH</h3>
      {rel.falhou.testes ? <NaoCarregou oque="os testes" /> : rel.testes.length === 0 ? <Vazio>Nenhum teste registrado.</Vazio> : (
        <table className="rel-tabela">
          <thead><tr><th>Data</th><th>Teste</th><th>Situação</th><th>Resultado</th></tr></thead>
          <tbody>
            {rel.testes.map((t) => (
              <tr key={t.id}>
                <td className="rel-quando">{t.data}</td>
                <td>{t.tipo}{t.categoria && <small>{t.categoria}</small>}{t.obs && <small>Obs.: {t.obs}</small>}{t.por && <small>Registrado por {t.por}</small>}</td>
                <td>{t.status}</td>
                <td>{[t.resultado, t.nota && `nota ${t.nota}`].filter(Boolean).join(' · ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3>Avaliações online</h3>
      {rel.falhou.convites ? <NaoCarregou oque="as avaliações online" />
        : rel.avaliacoes.length === 0 ? <Vazio>Nenhuma avaliação enviada.</Vazio>
        : rel.avaliacoes.map((a) => <Avaliacao key={a.id} a={a} comRespostas={comRespostas} />)}
    </>
  );
}

function Antecedentes({ a, falhou }) {
  if (falhou) return <NaoCarregou oque="a pesquisa de antecedentes" />;
  if (!a) return <Vazio>Pesquisa de antecedentes não registrada.</Vazio>;
  return (
    <>
      <dl className="rel-dl" style={{ marginTop: 8 }}>
        <div><dt>Resultado</dt><dd>{a.status}</dd></div>
        {a.data && <div><dt>Data da pesquisa</dt><dd>{a.data}</dd></div>}
        {a.por && <div><dt>Registrado por</dt><dd>{a.por}</dd></div>}
        {a.atualizadoEm && <div><dt>Última atualização</dt><dd>{a.atualizadoEm}</dd></div>}
        {a.obs && <div className="rel-longo"><dt>Observações</dt><dd className="rel-pre">{a.obs}</dd></div>}
      </dl>
      {a.anexos.length > 0 && (
        <p className="rel-nota-rodape">
          Anexos guardados no sistema (abrir pela ficha do candidato; não acompanham este relatório): {a.anexos.join(', ')}.
        </p>
      )}
    </>
  );
}

function Whatsapp({ w, falhou }) {
  if (falhou) return <NaoCarregou oque="a conversa de WhatsApp" />;
  if (w.total === 0) return <Vazio>Nenhuma conversa de WhatsApp encontrada para o telefone deste candidato.</Vazio>;
  return (
    <>
      {w.cortado && (
        <div className="rel-aviso">
          <AlertTriangle size={15} />
          <span>A conversa tem mais de {LIMITE_WHATSAPP.toLocaleString('pt-BR')} mensagens. Aqui estão as {LIMITE_WHATSAPP.toLocaleString('pt-BR')} mais antigas; as mais recentes ficaram de fora.</span>
        </div>
      )}
      {w.dias.map((d) => (
        <div key={d.dia} className="rel-dia">
          <div className="rel-dia-titulo">{d.dia}</div>
          {d.mensagens.map((m) => (
            <div key={m.id} className={`rel-msg ${m.deYoung ? 'rel-msg-young' : ''}`}>
              <time>{m.hora}</time>
              <p><b>{m.autor}{m.deYoung ? ' (Young)' : ''}:</b> {m.midia && <em>[{m.midia}] </em>}{m.texto || (!m.midia && <em>mensagem sem texto</em>)}</p>
            </div>
          ))}
        </div>
      ))}
      <p className="rel-nota-rodape">Imagens, áudios e arquivos ficam no Chatwoot; aqui aparece só a indicação de que foram enviados. O histórico começa em 21/09/2026.</p>
    </>
  );
}

function Historico({ rel }) {
  if (rel.falhou.historico) return <NaoCarregou oque="o histórico de alterações" />;
  if (!rel.historicoVisivel) return <Vazio>O histórico de alterações só é entregue a administradores. O seu usuário não tem esse acesso, então esta parte ficou de fora.</Vazio>;
  if (rel.historico.length === 0) return <Vazio>Nenhuma alteração registrada.</Vazio>;
  return (
    <table className="rel-tabela">
      <thead><tr><th>Quando</th><th>Quem</th><th>O que mudou</th></tr></thead>
      <tbody>
        {rel.historico.map((h) => (
          <tr key={h.id}><td className="rel-quando">{h.quando}</td><td>{h.quem || '—'}</td><td>{h.oque}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * @param candidate  candidato já aberto na tela (formato do app)
 * @param mapeamento objeto `mapeamento` do App (nomes das funções e equipes)
 * @param carregar   só para teste: troca a busca no banco
 */
export default function RelatorioCandidato({ candidate, mapeamento, onClose, carregar = carregarRelatorio, aoGerar }) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [secoes, setSecoes] = useState(SECOES_INICIAIS);
  const [mostrarOpcoes, setMostrarOpcoes] = useState(false);
  const [autor, setAutor] = useState('');
  const [geradoEm] = useState(() => new Date());
  const fundoRef = useRef(null);

  useEffect(() => {
    let vivo = true;
    setDados(null); setErro('');
    carregar(candidate.id)
      .then((d) => { if (vivo) setDados(d); })
      .catch((e) => { if (vivo) setErro(e?.message || 'Não foi possível montar o relatório.'); });
    currentUserInfo(supabase).then((u) => { if (vivo) setAutor(u?.name || u?.email || ''); });
    return () => { vivo = false; };
  }, [candidate.id, carregar]);

  // Registra no histórico de ações que o relatório foi gerado (uma vez por abertura, quando o
  // conteúdo fica pronto). O App grava em talents_activity_log com quem gerou e a data/hora.
  const relatorioRegistrado = useRef(false);
  useEffect(() => { relatorioRegistrado.current = false; }, [candidate.id]);
  useEffect(() => {
    if (dados && !relatorioRegistrado.current) {
      relatorioRegistrado.current = true;
      aoGerar?.(candidate);
    }
  }, [dados, aoGerar, candidate]);

  const rel = useMemo(() => {
    if (!dados) return null;
    const alternativaPorId = new Map((mapeamento?.mappings || []).filter((m) => m.alternativa).map((m) => [m.id, m.alternativa]));
    return montarRelatorio(
      { ...dados, candidatoDaTela: candidate },
      { agora: geradoEm, labelOpts: { funcoesById: mapeamento?.funcoesById, equipesById: mapeamento?.equipesById }, alternativaPorId },
    );
  }, [dados, candidate, mapeamento, geradoEm]);

  // Esc fecha o relatório. A ficha em modal, que está por baixo, só fecha quando é ela a
  // camada de cima (confere pelas classes "fixed inset-0", que este fundo também tem).
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Na hora de imprimir (pelo botão ou pelo Ctrl+P): as margens da folha entram na página e o
  // título vira o nome sugerido para o PDF. Depois tudo volta ao que era.
  const nomePdf = rel ? nomeArquivo(rel.cabecalho.nome, geradoEm) : '';
  const impressao = useRef(null); // { titulo, folha } enquanto imprime
  const prepararImpressao = useCallback(() => {
    if (impressao.current || !nomePdf) return;
    const folha = document.createElement('style');
    folha.textContent = PAGINA_CSS;
    document.head.appendChild(folha);
    impressao.current = { titulo: document.title, folha };
    document.title = nomePdf;
  }, [nomePdf]);
  const desfazerImpressao = useCallback(() => {
    if (!impressao.current) return;
    impressao.current.folha.remove();
    document.title = impressao.current.titulo;
    impressao.current = null;
  }, []);
  useEffect(() => {
    window.addEventListener('beforeprint', prepararImpressao);
    window.addEventListener('afterprint', desfazerImpressao);
    return () => {
      window.removeEventListener('beforeprint', prepararImpressao);
      window.removeEventListener('afterprint', desfazerImpressao);
      desfazerImpressao();
    };
  }, [prepararImpressao, desfazerImpressao]);

  const imprimir = useCallback(() => {
    if (!nomePdf) return;
    prepararImpressao();
    window.print();
  }, [nomePdf, prepararImpressao]);

  const ligada = (k) => secoes[k] !== false;
  const foto = getPhotoPublicUrl(rel?.cabecalho.fotoUrl);
  const [fotoFalhou, setFotoFalhou] = useState(false);
  const c = rel?.cabecalho;
  const totalConversas = rel ? rel.conversas.length + rel.anotacoesAntigas.length : 0;

  return createPortal(
    <div ref={fundoRef} className="rel-overlay fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Relatório do candidato">
      <style>{CSS}</style>

      <div className="rel-barra">
        <div className="rel-barra-linha">
          <div className="rel-barra-titulo">Relatório do candidato{c ? ` — ${c.nome}` : ''}</div>
          <button type="button" className="rel-btn" onClick={() => setMostrarOpcoes((v) => !v)} aria-expanded={mostrarOpcoes} disabled={!rel}>
            <SlidersHorizontal size={15} /> Escolher o que entra
          </button>
          <button type="button" className="rel-btn rel-btn-primario" onClick={imprimir} disabled={!rel}>
            <Printer size={15} /> Imprimir / Salvar em PDF
          </button>
          <button type="button" className="rel-btn" onClick={onClose} aria-label="Fechar relatório"><X size={16} /></button>
        </div>
        {mostrarOpcoes && rel && (
          <div className="rel-opcoes">
            {SECOES.map((s) => {
              const travada = s.dependeDe && !ligada(s.dependeDe);
              return (
                <label key={s.key} data-off={travada ? '1' : undefined}>
                  <input
                    type="checkbox"
                    checked={ligada(s.key) && !travada}
                    disabled={travada}
                    onChange={(e) => setSecoes((p) => ({ ...p, [s.key]: e.target.checked }))}
                  />
                  <span>{s.label}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="rel-folha">
        {erro && <div className="rel-estado"><AlertTriangle size={18} />{erro}</div>}
        {!erro && !rel && <div className="rel-estado"><Loader2 size={18} className="animate-spin" />Juntando tudo o que existe sobre o candidato…</div>}

        {rel && (
          <>
            <header className="rel-topo">
              {foto && !fotoFalhou && <img className="rel-foto" src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFotoFalhou(true)} />}
              <div className="rel-topo-texto">
                <div className="rel-eyebrow">Young Talents · Relatório do candidato</div>
                <h1 className="rel-nome">{c.nome}</h1>
                <div className="rel-contato">
                  {[c.email, c.telefone, c.cidade].filter(Boolean).map((v) => <span key={v}>{v}</span>)}
                </div>
                <div className="rel-etapa">{c.status}{c.motivoArquivamento ? ` · ${c.motivoArquivamento}` : ''}</div>
                <div className="rel-gerado">
                  Gerado em {fmtDiaHora(geradoEm)}{autor ? ` por ${autor}` : ''}. Documento interno: contém dados pessoais do candidato.
                </div>
              </div>
            </header>

            {rel.falhas.length > 0 && (
              <div className="rel-aviso" role="alert">
                <AlertTriangle size={15} />
                <span><b>Relatório incompleto.</b> Não foi possível carregar: {rel.falhas.join('; ')}. Feche e abra o relatório de novo antes de usar.</span>
              </div>
            )}

            <dl className="rel-resumo">
              {rel.resumo.map((r) => <div key={r.rotulo}><dt>{r.rotulo}</dt><dd>{r.valor}</dd></div>)}
            </dl>

            {ligada('linha') && <Secao titulo="Linha do tempo"><LinhaDoTempo eventos={rel.linhaDoTempo} /></Secao>}
            {ligada('curriculo') && <Secao titulo="Currículo e dados pessoais"><Curriculo grupos={rel.curriculo} /></Secao>}
            {ligada('processo') && <Secao titulo="Candidaturas e mapeamentos"><Processo rel={rel} /></Secao>}
            {ligada('conversas') && (
              <Secao titulo="Entrevistas e comentários" contagem={totalConversas ? `${totalConversas} ${totalConversas === 1 ? 'registro' : 'registros'}` : null}>
                <Conversas rel={rel} />
              </Secao>
            )}
            {ligada('testes') && <Secao titulo="Testes e avaliações"><Testes rel={rel} comRespostas={ligada('respostas')} /></Secao>}
            {ligada('antecedentes') && <Secao titulo="Pesquisa de antecedentes"><Antecedentes a={rel.antecedentes} falhou={rel.falhou.antecedentes} /></Secao>}
            {ligada('whatsapp') && (
              <Secao titulo="Conversa de WhatsApp" contagem={rel.whatsapp.total ? `${rel.whatsapp.total} mensagens, de ${rel.whatsapp.primeira} a ${rel.whatsapp.ultima}` : null}>
                <Whatsapp w={rel.whatsapp} falhou={rel.falhou.whatsapp} />
              </Secao>
            )}
            {ligada('historico') && <Secao titulo="Histórico de alterações"><Historico rel={rel} /></Secao>}

            <footer className="rel-rodape">
              <span>Young Talents · {c.nome}</span>
              <span>Gerado em {fmtDiaHora(geradoEm)}</span>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
