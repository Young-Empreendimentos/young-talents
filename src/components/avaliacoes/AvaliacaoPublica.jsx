import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2, Clock, ShieldAlert, CheckCircle, AlertCircle, Maximize2, ChevronLeft, ChevronRight, Send } from 'lucide-react';

// Página PÚBLICA da avaliação (candidato, sem login). Fala só com as edge functions pelo token —
// nunca toca o banco direto:
//  - `talents-escrita`  : avaliações de resposta escrita (o candidato digita; a equipe corrige depois);
//  - `talents-avaliacao`: múltipla escolha e teste de personalidade antigo (escala 1–5);
//  - `talents-perfil`   : teste de personalidade em escolha forçada (pares de frases).
// Tela cheia + cronômetro + sensores (saída de aba, colagem, cópia, saída de tela cheia).
// Regra de texto: nada que o candidato lê usa a palavra "prova".

const FN_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;
const INTERVALO_RASCUNHO_MS = 15000;

async function chamar(payload, fn = 'talents-avaliacao') {
  const res = await fetch(`${FN_BASE}/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(ANON ? { apikey: ANON, Authorization: `Bearer ${ANON}` } : {}) },
    body: JSON.stringify(payload),
  });
  return res.json();
}

const eventosIniciais = () => ({
  saiu_aba_qtd: 0, saiu_aba_seg: 0, colou_qtd: 0, copiou_qtd: 0, saiu_tela_cheia_qtd: 0,
  tempo_por_questao: {}, fora_por_questao: {}, colou_por_questao: {}, colou_chars_por_questao: {},
});
const preenchida = (v) => String(v ?? '').trim() !== '';

const Casca = ({ children }) => (
  <div className="min-h-screen bg-gradient-to-br from-orange-50 to-gray-50 flex items-center justify-center p-4" style={{ fontFamily: 'system-ui, sans-serif' }}>
    <div className="max-w-xl w-full bg-white rounded-2xl shadow-lg p-8">{children}</div>
  </div>
);

export default function AvaliacaoPublica() {
  const { token } = useParams();
  const [fase, setFase] = useState('carregando'); // carregando|intro|prova|enviando|fim|erro|concluido|indisponivel
  const [erro, setErro] = useState('');
  const [prova, setProva] = useState(null);
  const [questoes, setQuestoes] = useState([]);
  const [formato, setFormato] = useState('padrao'); // 'padrao' | 'par' (personalidade em escolha forçada) | 'escrita'
  const [respostas, setRespostas] = useState({});
  const [slot, setSlot] = useState(0);
  const [restante, setRestante] = useState(null); // segundos restantes (ou null = sem limite)
  // só na resposta escrita
  const [maxCar, setMaxCar] = useState(4000);
  const [jaIniciada, setJaIniciada] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [erroIntro, setErroIntro] = useState('');
  const [salvoEm, setSalvoEm] = useState(null);
  const [confirmar, setConfirmar] = useState(false);

  const inicioRef = useRef(0);
  const slotStartRef = useRef(0);
  const slotRef = useRef(0);
  const fimRef = useRef(null); // instante em que o cronômetro zera (ms) — não atrasa com a aba em segundo plano
  const eventosRef = useRef(eventosIniciais());
  const hiddenAtRef = useRef(0);
  const finalizadoRef = useRef(false);
  const respostasRef = useRef({});
  const sujoRef = useRef(false); // há texto ainda não salvo no rascunho
  const salvandoRef = useRef(false);
  const copiadoRef = useRef(''); // trecho que o candidato copiou/recortou da PRÓPRIA resposta

  useEffect(() => { slotRef.current = slot; }, [slot]);
  useEffect(() => { respostasRef.current = respostas; }, [respostas]);

  const ehPersonalidade = prova?.tipo === 'personalidade';
  const ehPar = formato === 'par';
  const ehEscrita = formato === 'escrita';

  // ---- carregar ----
  useEffect(() => {
    (async () => {
      try {
        // Resposta escrita tem função própria; para os outros tipos ela responde "outro_tipo"
        // (e, se ela falhar, o fluxo antigo abaixo continua valendo para eles).
        let e = null;
        try { e = await chamar({ action: 'carregar', token }, 'talents-escrita'); } catch { e = null; }
        if (e && (e.escrita || (e.status && e.status !== 'outro_tipo'))) {
          if (e.status === 'concluido') { setFase('concluido'); return; }
          if (e.status === 'expirado' || e.status === 'cancelado') { setErro(e.error || 'Convite indisponível.'); setFase('indisponivel'); return; }
          if (e.status === 'ok' && e.formato === 'escrita' && Array.isArray(e.questoes) && e.questoes.length > 0) {
            const salvas = e.respostas && typeof e.respostas === 'object' ? e.respostas : {};
            const ev = e.eventos && typeof e.eventos === 'object' ? e.eventos : {};
            // Página recarregada no meio: respostas e sensores continuam de onde pararam.
            eventosRef.current = { ...eventosIniciais(), ...ev };
            respostasRef.current = salvas;
            setProva(e.prova); setQuestoes(e.questoes); setFormato('escrita'); setRespostas(salvas);
            setMaxCar(Number(e.max_caracteres) || 4000); setJaIniciada(!!e.iniciada);
            setRestante(e.restante_seg ?? null);
            setFase('intro');
            return;
          }
          setErro(e.error || 'Não foi possível carregar. Recarregue a página.'); setFase('erro'); return;
        }

        const d = await chamar({ action: 'carregar', token });
        if (d.status === 'concluido') { setFase('concluido'); return; }
        if (d.status === 'expirado' || d.status === 'cancelado') { setErro(d.error || 'Convite indisponível.'); setFase('indisponivel'); return; }
        if (d.error || !d.questoes) { setErro(d.error || 'Não foi possível carregar. Recarregue a página.'); setFase('erro'); return; }
        // Avaliação escrita só abre pela função dela (acima). Se chegou aqui, ela falhou.
        if (d.prova?.tipo === 'escrita') { setErro('Não foi possível carregar. Recarregue a página.'); setFase('erro'); return; }
        let qs = d.questoes; let fmt = 'padrao';
        if (d.prova?.tipo === 'personalidade') {
          // Escolha forçada: os pares vêm da talents-perfil. Avaliação antiga (1–5) responde "likert".
          const p = await chamar({ action: 'carregar', token }, 'talents-perfil');
          if (p.status === 'concluido') { setFase('concluido'); return; }
          if (p.status === 'expirado' || p.status === 'cancelado') { setErro(p.error || 'Convite indisponível.'); setFase('indisponivel'); return; }
          if (p.status === 'ok' && p.formato === 'par' && Array.isArray(p.questoes)) { qs = p.questoes; fmt = 'par'; }
          else if (p.status !== 'likert') { setErro(p.error || 'Não foi possível carregar o questionário.'); setFase('erro'); return; }
        }
        setProva(d.prova); setQuestoes(qs); setFormato(fmt);
        setRestante(d.prova?.duracao_min ? d.prova.duracao_min * 60 : null);
        setFase('intro');
      } catch {
        setErro('Falha de conexão. Verifique sua internet e recarregue.'); setFase('erro');
      }
    })();
  }, [token]);

  const registrarTempoSlot = useCallback(() => {
    const ev = eventosRef.current;
    const dt = Math.round((Date.now() - slotStartRef.current) / 1000);
    ev.tempo_por_questao[slot] = (ev.tempo_por_questao[slot] || 0) + Math.max(0, dt);
    slotStartRef.current = Date.now();
  }, [slot]);

  // Lê as respostas pelo ref (e não pelo estado) para a função não mudar a cada tecla digitada.
  const finalizar = useCallback(async () => {
    if (finalizadoRef.current) return;
    finalizadoRef.current = true;
    registrarTempoSlot();
    setConfirmar(false);
    setFase('enviando');
    const tempo_segundos = Math.round((Date.now() - inicioRef.current) / 1000);
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* ok */ }
    try {
      const fn = formato === 'par' ? 'talents-perfil' : formato === 'escrita' ? 'talents-escrita' : 'talents-avaliacao';
      const d = await chamar({ action: 'salvar', token, respostas: respostasRef.current, eventos: eventosRef.current, tempo_segundos }, fn);
      if (d && (d.status === 'ok' || d.status === 'concluido')) setFase('fim');
      else { setErro(d?.error || 'Não conseguimos registrar o envio. Tente novamente.'); setFase('erro'); finalizadoRef.current = false; }
    } catch {
      setErro('Não conseguimos registrar o envio. Tente novamente.'); setFase('erro'); finalizadoRef.current = false;
    }
  }, [token, registrarTempoSlot, formato]);

  // ---- resposta escrita: salvamento automático ----
  const salvarRascunho = useCallback(async () => {
    if (formato !== 'escrita' || finalizadoRef.current || salvandoRef.current || !sujoRef.current) return;
    salvandoRef.current = true;
    sujoRef.current = false;
    try {
      const d = await chamar({ action: 'rascunho', token, respostas: respostasRef.current, eventos: eventosRef.current }, 'talents-escrita');
      if (d?.status === 'ok') {
        setSalvoEm(new Date());
        // acerta o cronômetro pelo relógio do servidor
        if (typeof d.restante_seg === 'number' && fimRef.current != null) fimRef.current = Date.now() + d.restante_seg * 1000;
      } else if (d?.status !== 'concluido') sujoRef.current = true;
    } catch { sujoRef.current = true; } finally { salvandoRef.current = false; }
  }, [formato, token]);

  useEffect(() => {
    if (fase !== 'prova' || formato !== 'escrita') return undefined;
    const id = setInterval(salvarRascunho, INTERVALO_RASCUNHO_MS);
    return () => clearInterval(id);
  }, [fase, formato, salvarRascunho]);

  // ---- vigilância + cronômetro (ativos só durante a avaliação) ----
  useEffect(() => {
    if (fase !== 'prova' || ehPersonalidade) return undefined;
    const ev = eventosRef.current;
    const escrita = formato === 'escrita';
    // "Saiu" unifica trocar de aba/minimizar (visibilitychange) E trocar de janela/app (blur).
    // Dedupe: só conta um episódio por vez (o 2º 'sair' é no-op até 'voltar').
    const sair = () => { if (!hiddenAtRef.current) { hiddenAtRef.current = Date.now(); if (escrita) salvarRascunho(); } };
    const voltar = () => { if (hiddenAtRef.current) { const dur = Math.round((Date.now() - hiddenAtRef.current) / 1000); ev.saiu_aba_qtd++; ev.saiu_aba_seg += dur; ev.fora_por_questao[slotRef.current] = (ev.fora_por_questao[slotRef.current] || 0) + dur; hiddenAtRef.current = 0; sujoRef.current = true; } };
    const onVis = () => { if (document.hidden) sair(); else voltar(); };
    const naResposta = (e) => escrita && e.target?.tagName === 'TEXTAREA';
    const onPaste = (e) => {
      if (escrita) {
        const texto = e.clipboardData?.getData('text') || '';
        // Recortou/copiou um trecho da própria resposta e colou de volta: não é cola.
        if (texto && texto === copiadoRef.current) return;
        const s = slotRef.current;
        ev.colou_por_questao[s] = (ev.colou_por_questao[s] || 0) + 1;
        ev.colou_chars_por_questao[s] = (ev.colou_chars_por_questao[s] || 0) + texto.length;
        sujoRef.current = true;
      }
      ev.colou_qtd++;
    };
    const guardarTrecho = (e) => { const el = e.target; copiadoRef.current = String(el.value || '').slice(el.selectionStart ?? 0, el.selectionEnd ?? 0); };
    const onCopy = (e) => {
      if (naResposta(e)) { guardarTrecho(e); return; } // mexer no próprio texto é livre
      ev.copiou_qtd++; e.preventDefault();
    };
    const onCut = (e) => { if (naResposta(e)) guardarTrecho(e); };
    const onDrop = (e) => { if (escrita) e.preventDefault(); }; // arrastar texto para dentro da resposta
    const onCtx = (e) => e.preventDefault();
    const onFs = () => { if (!document.fullscreenElement) ev.saiu_tela_cheia_qtd++; };
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', sair);
    window.addEventListener('focus', voltar);
    document.addEventListener('paste', onPaste);
    document.addEventListener('copy', onCopy);
    document.addEventListener('cut', onCut);
    document.addEventListener('drop', onDrop);
    document.addEventListener('contextmenu', onCtx);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('beforeunload', onBeforeUnload);
    const tick = setInterval(() => {
      if (fimRef.current == null) return;
      const r = Math.max(0, Math.round((fimRef.current - Date.now()) / 1000));
      setRestante(r);
      if (r <= 0) { clearInterval(tick); finalizar(); }
    }, 1000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', sair);
      window.removeEventListener('focus', voltar);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('cut', onCut);
      document.removeEventListener('drop', onDrop);
      document.removeEventListener('contextmenu', onCtx);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('beforeunload', onBeforeUnload);
      clearInterval(tick);
    };
  }, [fase, finalizar, ehPersonalidade, formato, salvarRascunho]);

  const comecar = async () => {
    // Tela cheia é best-effort e precisa sair do clique (por isso vem antes de qualquer espera).
    if (!ehPersonalidade) { try { const p = document.documentElement.requestFullscreen?.(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch { /* ok */ } }
    let rest = restante;
    if (ehEscrita) {
      // O cronômetro da resposta escrita começa no servidor: recarregar a página não devolve tempo.
      setIniciando(true); setErroIntro('');
      let d = null;
      try { d = await chamar({ action: 'iniciar', token }, 'talents-escrita'); } catch { d = null; }
      setIniciando(false);
      if (d?.status === 'concluido') { setFase('concluido'); return; }
      if (d?.status === 'expirado' || d?.status === 'cancelado') { setErro(d.error || 'Convite indisponível.'); setFase('indisponivel'); return; }
      if (d?.status !== 'ok') {
        try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* ok */ }
        setErroIntro(d?.error || 'Não foi possível iniciar. Verifique sua internet e tente de novo.');
        return;
      }
      rest = d.restante_seg ?? null;
    }
    inicioRef.current = Date.now();
    slotStartRef.current = Date.now();
    fimRef.current = rest != null ? Date.now() + rest * 1000 : null;
    setRestante(rest);
    setFase('prova');
  };

  const irPara = (novo) => { registrarTempoSlot(); setSlot(novo); if (ehEscrita) { sujoRef.current = true; salvarRascunho(); } };
  const escolher = (opIdx) => setRespostas((r) => ({ ...r, [slot]: opIdx }));
  // Par de frases: marca e já passa para o próximo (dá para voltar e trocar).
  const escolherPar = (opIdx) => {
    escolher(opIdx);
    const atual = slot;
    if (atual < questoes.length - 1) setTimeout(() => { if (slotRef.current === atual) irPara(atual + 1); }, 220);
  };
  const escrever = (texto) => {
    const novo = { ...respostasRef.current, [slot]: texto.slice(0, maxCar) };
    respostasRef.current = novo;
    sujoRef.current = true;
    setRespostas(novo);
  };

  const fmtTempo = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const respondidas = ehEscrita ? questoes.filter((_, i) => preenchida(respostas[i])).length : Object.keys(respostas).length;
  const emBranco = questoes.length - respondidas;

  // ====== TELAS ======
  if (fase === 'carregando') return <Casca><div className="flex items-center justify-center gap-2 text-gray-500 py-8"><Loader2 className="animate-spin" /> Carregando…</div></Casca>;

  if (fase === 'concluido') return <Casca><div className="text-center py-6"><CheckCircle className="w-14 h-14 text-emerald-500 mx-auto mb-3" /><h1 className="text-xl font-bold text-gray-800">Já respondido</h1><p className="text-gray-500 mt-2">Suas respostas já foram registradas. Obrigado!</p></div></Casca>;

  if (fase === 'indisponivel') return <Casca><div className="text-center py-6"><AlertCircle className="w-14 h-14 text-amber-500 mx-auto mb-3" /><h1 className="text-xl font-bold text-gray-800">Convite indisponível</h1><p className="text-gray-500 mt-2">{erro}</p></div></Casca>;

  if (fase === 'erro') return <Casca><div className="text-center py-6"><AlertCircle className="w-14 h-14 text-red-500 mx-auto mb-3" /><h1 className="text-xl font-bold text-gray-800">Ops…</h1><p className="text-gray-500 mt-2">{erro}</p></div></Casca>;

  if (fase === 'fim') return <Casca><div className="text-center py-6"><CheckCircle className="w-14 h-14 text-emerald-500 mx-auto mb-3" /><h1 className="text-2xl font-bold text-gray-800">{ehPersonalidade ? 'Respostas enviadas! 🎉' : 'Avaliação enviada! 🎉'}</h1><p className="text-gray-600 mt-2">Suas respostas foram registradas com sucesso. A equipe de seleção vai analisar. Obrigado por participar!</p></div></Casca>;

  if (fase === 'enviando') return <Casca><div className="flex items-center justify-center gap-2 text-gray-500 py-8"><Loader2 className="animate-spin" /> Enviando suas respostas…</div></Casca>;

  if (fase === 'intro') return (
    <Casca>
      <div className="text-center mb-5">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-orange-100 text-orange-600 mb-3"><Maximize2 /></div>
        <h1 className="text-2xl font-bold text-gray-800">{prova?.nome}</h1>
        {prova?.descricao && <p className="text-gray-500 mt-1 text-sm">{prova.descricao}</p>}
      </div>
      {ehEscrita ? (
        <>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-gray-50 rounded-lg p-3 text-center"><p className="text-2xl font-bold text-gray-800">{questoes.length}</p><p className="text-xs text-gray-500">questões para responder por escrito</p></div>
            <div className="bg-gray-50 rounded-lg p-3 text-center"><p className="text-2xl font-bold text-gray-800">{prova?.duracao_min ? `${prova.duracao_min} min` : 'Sem limite'}</p><p className="text-xs text-gray-500">{jaIniciada && restante != null ? `faltam ${fmtTempo(restante)}` : 'tempo'}</p></div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-5 text-sm text-amber-800 flex gap-2">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Antes de começar, importante:</p>
              <ul className="list-disc list-inside space-y-0.5 text-amber-700">
                <li>Você <b>escreve</b> as respostas, com as suas palavras. Não há tamanho mínimo: seja claro e direto.</li>
                <li>É mais fácil responder em um <b>computador</b> do que no celular.</li>
                <li>{prova?.duracao_min ? <>A avaliação abre em <b>tela cheia</b> e o tempo começa a contar quando você clicar no botão abaixo.</> : <>A avaliação abre em <b>tela cheia</b>. Não tem cronômetro, mas o link vale por 24 horas.</>}</li>
                <li>O que você escreve é <b>salvo automaticamente</b>.</li>
                <li>Saídas da aba/janela, cópia e colagem são <b>registradas</b>.</li>
                <li>Pode usar calculadora. Responda por conta própria.</li>
                <li>Só é possível enviar <b>uma vez</b>.</li>
              </ul>
            </div>
          </div>
          {erroIntro && <p className="text-sm text-red-600 text-center mb-3" role="alert">{erroIntro}</p>}
          <button onClick={comecar} disabled={iniciando} className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2">
            {iniciando && <Loader2 size={18} className="animate-spin" />}{jaIniciada ? 'Continuar de onde parei' : 'Começar a avaliação'}
          </button>
        </>
      ) : ehPar ? (
        <>
          <div className="bg-gray-50 rounded-lg p-3 text-center mb-5"><p className="text-2xl font-bold text-gray-800">{questoes.length}</p><p className="text-xs text-gray-500">pares de frases · cerca de 8 minutos</p></div>
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 mb-5 text-sm text-sky-800 flex gap-2">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Como responder:</p>
              <ul className="list-disc list-inside space-y-0.5 text-sky-700">
                <li>Em cada tela aparecem <b>duas frases</b>. Escolha a que tem mais a ver com você.</li>
                <li>Às vezes as duas parecem boas, ou nenhuma parece com você. Escolha a que chega <b>mais perto</b>.</li>
                <li><b>Não há resposta certa ou errada.</b> Responda como você é no dia a dia, não como gostaria de ser.</li>
                <li>Se ainda não trabalhou, pense nos estudos ou em atividades em grupo.</li>
              </ul>
            </div>
          </div>
          <button onClick={comecar} className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold transition-colors">Começar</button>
        </>
      ) : ehPersonalidade ? (
        <>
          <div className="bg-gray-50 rounded-lg p-3 text-center mb-5"><p className="text-2xl font-bold text-gray-800">{questoes.length}</p><p className="text-xs text-gray-500">afirmações · leva poucos minutos</p></div>
          <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 mb-5 text-sm text-sky-800 flex gap-2">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Como responder:</p>
              <ul className="list-disc list-inside space-y-0.5 text-sky-700">
                <li><b>Não há respostas certas ou erradas.</b></li>
                <li>Diga o quanto você concorda com cada frase, de 1 a 5.</li>
                <li>Responda com sinceridade, sem pensar demais.</li>
              </ul>
            </div>
          </div>
          <button onClick={comecar} className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold transition-colors">Começar</button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="bg-gray-50 rounded-lg p-3 text-center"><p className="text-2xl font-bold text-gray-800">{questoes.length}</p><p className="text-xs text-gray-500">questões</p></div>
            <div className="bg-gray-50 rounded-lg p-3 text-center"><p className="text-2xl font-bold text-gray-800">{prova?.duracao_min ? `${prova.duracao_min} min` : '—'}</p><p className="text-xs text-gray-500">tempo</p></div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-5 text-sm text-amber-800 flex gap-2">
            <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Antes de começar, importante:</p>
              <ul className="list-disc list-inside space-y-0.5 text-amber-700">
                <li>A avaliação abre em <b>tela cheia</b> e tem tempo cronometrado.</li>
                <li>Saídas da aba/janela, cópia e colagem são <b>registradas</b>.</li>
                <li>Pode usar calculadora. Resolva por conta própria.</li>
                <li>Só é possível enviar <b>uma vez</b>.</li>
              </ul>
            </div>
          </div>
          <button onClick={comecar} className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold transition-colors">Começar a avaliação</button>
        </>
      )}
    </Casca>
  );

  // ---- avaliação em andamento ----
  const q = questoes[slot];
  const textoAtual = ehEscrita ? String(respostas[slot] ?? '') : '';
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col" style={{ fontFamily: 'system-ui, sans-serif' }}>
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="text-sm font-medium text-gray-700 truncate">{prova?.nome}</div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-gray-500">{respondidas}/{questoes.length} respondidas</span>
          {restante != null && (
            <span className={`inline-flex items-center gap-1 text-sm font-bold tabular-nums ${restante < 60 ? 'text-red-600' : 'text-gray-700'}`}><Clock size={15} /> {fmtTempo(restante)}</span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="max-w-2xl mx-auto px-4 py-6 w-full select-none">
          <div className="h-1.5 bg-gray-200 rounded-full mb-6 overflow-hidden"><div className="h-full bg-orange-500 transition-all" style={{ width: `${((slot + 1) / questoes.length) * 100}%` }} /></div>
          {ehEscrita && (
            <div className="flex flex-wrap gap-1.5 mb-5" aria-label="Questões">
              {questoes.map((_, i) => (
                <button key={i} onClick={() => irPara(i)} aria-label={`Ir para a questão ${i + 1}${preenchida(respostas[i]) ? ' (respondida)' : ''}`} aria-current={i === slot ? 'true' : undefined}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${preenchida(respostas[i]) ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-600'} ${i === slot ? 'ring-2 ring-offset-2 ring-gray-800' : ''}`}>{i + 1}</button>
              ))}
            </div>
          )}
          <p className="text-xs font-semibold text-orange-600 mb-2">{ehPar ? 'Par' : ehPersonalidade ? 'Afirmação' : 'Questão'} {slot + 1} de {questoes.length}</p>
          <p className={`text-gray-800 mb-5 leading-relaxed ${ehPar ? 'text-base font-medium' : ehEscrita ? 'text-base whitespace-pre-wrap' : 'text-lg'}`}>{q?.enunciado}</p>
          {ehEscrita ? (
            // key={slot}: cada questão monta um campo novo (cursor e rolagem não "vazam" de uma para a outra).
            <div key={slot}>
              <label htmlFor="resposta-escrita" className="text-xs font-semibold text-gray-600">Sua resposta</label>
              <textarea id="resposta-escrita" value={textoAtual} onChange={(e) => escrever(e.target.value)} onBlur={salvarRascunho}
                rows={10} maxLength={maxCar} spellCheck autoComplete="off"
                placeholder="Escreva aqui…"
                className="mt-1 w-full select-text rounded-xl border-2 border-gray-200 bg-white px-4 py-3 text-base leading-relaxed text-gray-800 focus:border-orange-500 focus:outline-none resize-y" />
              <div className="flex items-center justify-between gap-3 text-xs text-gray-500 mt-1">
                <span>{salvoEm ? `Salvo automaticamente às ${salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'O que você escreve é salvo automaticamente.'}</span>
                <span className={`tabular-nums ${textoAtual.length >= maxCar ? 'text-red-600 font-semibold' : ''}`}>{textoAtual.length.toLocaleString('pt-BR')}/{maxCar.toLocaleString('pt-BR')}</span>
              </div>
            </div>
          ) : ehPar ? (
            // key={slot}: cada par monta botões novos — o destaque e o foco do par anterior não "vazam" para o seguinte.
            <div key={slot} className="space-y-3">
              {q?.opcoes.map((op, i) => {
                const sel = respostas[slot] === i;
                return (
                  <button key={i} onClick={() => escolherPar(i)} className={`w-full text-left px-5 py-5 rounded-xl border-2 transition-all text-lg leading-relaxed ${sel ? 'border-orange-500 bg-orange-50 text-gray-900' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-300'}`}>{op}</button>
                );
              })}
            </div>
          ) : ehPersonalidade ? (
            <div className="mt-2">
              <div className="flex items-stretch gap-2">
                {[1, 2, 3, 4, 5].map((v) => {
                  const sel = respostas[slot] === v;
                  return (
                    <button key={v} onClick={() => escolher(v)} className={`flex-1 py-4 rounded-xl border-2 text-lg font-bold transition-all ${sel ? 'border-orange-500 bg-orange-500 text-white' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>{v}</button>
                  );
                })}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-2"><span>Discordo totalmente</span><span>Concordo totalmente</span></div>
            </div>
          ) : (
            <div className="space-y-2">
              {q?.opcoes.map((op, i) => {
                const sel = respostas[slot] === i;
                return (
                  <button key={i} onClick={() => escolher(i)} className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all flex items-center gap-3 ${sel ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                    <span className={`flex-shrink-0 w-7 h-7 rounded-full border-2 flex items-center justify-center text-sm font-bold ${sel ? 'border-orange-500 bg-orange-500 text-white' : 'border-gray-300 text-gray-500'}`}>{String.fromCharCode(65 + i)}</span>
                    <span className="text-gray-800">{op}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border-t border-gray-200 px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <button disabled={slot === 0} onClick={() => irPara(slot - 1)} className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-40 flex items-center gap-1"><ChevronLeft size={18} /> Anterior</button>
          {slot < questoes.length - 1 ? (
            <button disabled={ehPar && respostas[slot] == null} onClick={() => irPara(slot + 1)} className="px-5 py-2 rounded-lg bg-gray-800 hover:bg-gray-900 text-white font-medium flex items-center gap-1 disabled:opacity-40">Próxima <ChevronRight size={18} /></button>
          ) : (
            <button disabled={ehPar && respondidas < questoes.length} title={ehPar && respondidas < questoes.length ? 'Responda todos os pares para enviar' : undefined} onClick={ehEscrita ? () => setConfirmar(true) : finalizar} className="px-5 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold flex items-center gap-2 disabled:opacity-40"><Send size={16} /> Finalizar e enviar</button>
          )}
        </div>
      </div>

      {/* Confirmação na própria página: window.confirm tiraria a tela cheia e contaria como saída. */}
      {confirmar && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-20 p-4" role="dialog" aria-modal="true" aria-labelledby="confirmar-envio">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center">
            <h2 id="confirmar-envio" className="text-lg font-bold text-gray-800">Enviar as respostas?</h2>
            <p className="text-sm text-gray-600 mt-2">
              {emBranco > 0 && <><b className="text-amber-700">{emBranco === 1 ? 'Ficou 1 questão em branco.' : `Ficaram ${emBranco} questões em branco.`}</b>{' '}</>}
              Depois de enviar, não dá para alterar.
            </p>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setConfirmar(false)} className="flex-1 px-4 py-2.5 rounded-xl border-2 border-gray-200 text-gray-700 font-medium hover:bg-gray-50">Voltar e revisar</button>
              <button onClick={finalizar} className="flex-1 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold">Enviar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
