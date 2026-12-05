import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const rpc = vi.fn();
vi.mock('../supabase', () => ({ supabase: { rpc: (...a) => rpc(...a) } }));

import AvaliacaoPublica from '../components/avaliacoes/AvaliacaoPublica';
import CorrecaoEscrita from '../components/avaliacoes/CorrecaoEscrita';
import { montarEscrita, paraCliente } from '../../supabase/functions/talents-escrita/escrita.js';
import { linhasQuestoes } from '../../scripts/avaliacoes/comercial-itens.mjs';

const prova = montarEscrita(linhasQuestoes().map((l, i) => ({ id: `q${i + 1}`, ...l })));

// ---------- página do candidato ----------
const abrir = () => render(
  <MemoryRouter initialEntries={['/avaliacao/tok123']}>
    <Routes><Route path="/avaliacao/:token" element={<AvaliacaoPublica />} /></Routes>
  </MemoryRouter>,
);

/** Simula as edge functions. `respostasDe[fn][action]` devolve o JSON (ou lança, se for função). */
function simularFuncoes(respostasDe) {
  const chamadas = [];
  globalThis.fetch = vi.fn(async (url, opts) => {
    const fn = String(url).split('/').pop();
    const body = JSON.parse(opts.body);
    chamadas.push({ fn, ...body });
    const r = respostasDe[fn]?.[body.action];
    if (typeof r === 'function') return { json: async () => r(body) };
    return { json: async () => r ?? { error: 'sem simulação' } };
  });
  return chamadas;
}

describe('página do candidato — avaliação de resposta escrita', () => {
  beforeEach(() => { rpc.mockReset(); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  const duas = paraCliente(prova).slice(0, 2);
  const carregarOk = {
    status: 'ok', formato: 'escrita',
    prova: { nome: 'Comercial', descricao: 'Situações do dia a dia de vendas.', duracao_min: 60, tipo: 'escrita' },
    questoes: duas, respostas: { 0: 'rascunho que já estava salvo' }, eventos: {}, iniciada: false, restante_seg: 3600, max_caracteres: 4000,
  };

  it('carrega, retoma o rascunho, salva sozinha ao trocar de questão e envia depois de confirmar', async () => {
    const chamadas = simularFuncoes({
      'talents-escrita': { carregar: carregarOk, iniciar: { status: 'ok', restante_seg: 3600 }, rascunho: { status: 'ok', restante_seg: 3500 }, salvar: { status: 'ok' } },
    });
    abrir();

    const comecar = await screen.findByRole('button', { name: 'Começar a avaliação' });
    expect(screen.getByText('questões para responder por escrito')).toBeInTheDocument();
    expect(screen.getByText('60 min')).toBeInTheDocument();
    // avaliação escrita não passa pela função antiga
    expect(chamadas.map((c) => c.fn)).toEqual(['talents-escrita']);
    fireEvent.click(comecar);

    const campo = await screen.findByLabelText('Sua resposta');
    expect(campo).toHaveValue('rascunho que já estava salvo');
    expect(screen.getByText(/Você está atendendo um casal no plantão de vendas/)).toBeInTheDocument();
    // o título da questão (que dá pista da resposta) não aparece para o candidato
    expect(screen.queryByText(/Contorno de Objeção/)).not.toBeInTheDocument();
    expect(screen.getByText('1/2 respondidas')).toBeInTheDocument();

    fireEvent.change(campo, { target: { value: 'Entendo a comparação. Posso mostrar o que está incluso no valor?' } });
    fireEvent.click(screen.getByRole('button', { name: /Próxima/ }));
    await waitFor(() => expect(chamadas.some((c) => c.action === 'rascunho')).toBe(true));
    expect(chamadas.find((c) => c.action === 'rascunho').respostas[0]).toMatch(/^Entendo a comparação/);
    expect(await screen.findByText(/Salvo automaticamente às/)).toBeInTheDocument();

    // última questão em branco: pede confirmação na própria página
    expect(screen.getByLabelText('Sua resposta')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: /Finalizar e enviar/ }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('Ficou 1 questão em branco.');
    expect(chamadas.some((c) => c.action === 'salvar')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));

    expect(await screen.findByText('Avaliação enviada! 🎉')).toBeInTheDocument();
    const envio = chamadas.find((c) => c.action === 'salvar');
    expect(envio.fn).toBe('talents-escrita');
    expect(envio.token).toBe('tok123');
    expect(envio.respostas[0]).toMatch(/^Entendo a comparação/);
    expect(envio.eventos.tempo_por_questao).toBeTypeOf('object');
    expect(chamadas.some((c) => c.fn === 'talents-avaliacao')).toBe(false);
  });

  it('colagem de fora é registrada por questão; recortar e colar o próprio texto, não', async () => {
    const chamadas = simularFuncoes({
      'talents-escrita': { carregar: { ...carregarOk, respostas: {} }, iniciar: { status: 'ok', restante_seg: null }, rascunho: { status: 'ok', restante_seg: null }, salvar: { status: 'ok' } },
    });
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Começar a avaliação' }));
    const campo = await screen.findByLabelText('Sua resposta');

    fireEvent.change(campo, { target: { value: 'meu texto' } });
    campo.setSelectionRange(0, 3);
    fireEvent.cut(campo); // recortou "meu" da própria resposta
    fireEvent.paste(campo, { clipboardData: { getData: () => 'meu' } }); // colou de volta: não conta
    fireEvent.paste(campo, { clipboardData: { getData: () => 'texto pronto vindo de outro lugar' } }); // conta

    fireEvent.click(screen.getByRole('button', { name: /Próxima/ }));
    fireEvent.click(screen.getByRole('button', { name: /Finalizar e enviar/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Enviar' }));
    await screen.findByText('Avaliação enviada! 🎉');
    const ev = chamadas.find((c) => c.action === 'salvar').eventos;
    expect(ev.colou_qtd).toBe(1);
    expect(ev.colou_por_questao).toEqual({ 0: 1 });
    expect(ev.colou_chars_por_questao).toEqual({ 0: 'texto pronto vindo de outro lugar'.length });
  });

  it('página recarregada no meio mostra "Continuar" e o tempo que falta; se não conseguir iniciar, avisa e não abre', async () => {
    simularFuncoes({ 'talents-escrita': { carregar: { ...carregarOk, iniciada: true, restante_seg: 1500 }, iniciar: { escrita: true, error: 'Não foi possível iniciar. Tente de novo.' } } });
    abrir();
    const continuar = await screen.findByRole('button', { name: 'Continuar de onde parei' });
    expect(screen.getByText('faltam 25:00')).toBeInTheDocument();
    fireEvent.click(continuar);
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível iniciar. Tente de novo.');
    expect(screen.queryByLabelText('Sua resposta')).not.toBeInTheDocument();
  });

  it('mostra o erro da função da escrita em vez de cair no fluxo de múltipla escolha', async () => {
    const chamadas = simularFuncoes({ 'talents-escrita': { carregar: { escrita: true, error: 'Esta avaliação ainda não tem questões.' } } });
    abrir();
    expect(await screen.findByText('Esta avaliação ainda não tem questões.')).toBeInTheDocument();
    expect(chamadas.map((c) => c.fn)).toEqual(['talents-escrita']);
  });

  it('se a função da escrita cair, avaliação escrita não abre como múltipla escolha', async () => {
    simularFuncoes({
      'talents-escrita': { carregar: () => { throw new Error('fora do ar'); } },
      'talents-avaliacao': { carregar: { status: 'ok', prova: { nome: 'Comercial', tipo: 'escrita', duracao_min: 60 }, questoes: [{ slot: 0, enunciado: 'x', opcoes: [] }] } },
    });
    abrir();
    expect(await screen.findByText('Não foi possível carregar. Recarregue a página.')).toBeInTheDocument();
  });
});

describe('página do candidato — os outros tipos continuam iguais', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  const objetiva = { status: 'ok', prova: { nome: 'Raciocínio Lógico', tipo: 'objetiva', duracao_min: 20 }, questoes: [{ slot: 0, enunciado: 'Quanto é 2 + 2?', opcoes: ['3', '4', '5'] }] };

  it('múltipla escolha: passa pela função antiga e envia o índice marcado', async () => {
    const chamadas = simularFuncoes({ 'talents-escrita': { carregar: { status: 'outro_tipo' } }, 'talents-avaliacao': { carregar: objetiva, salvar: { status: 'ok', nota: 100 } } });
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Começar a avaliação' }));
    fireEvent.click(await screen.findByRole('button', { name: /4/ }));
    fireEvent.click(screen.getByRole('button', { name: /Finalizar e enviar/ }));
    expect(await screen.findByText('Avaliação enviada! 🎉')).toBeInTheDocument();
    const envio = chamadas.find((c) => c.action === 'salvar');
    expect(envio.fn).toBe('talents-avaliacao');
    expect(envio.respostas).toEqual({ 0: 1 });
    expect(chamadas.some((c) => c.action === 'rascunho' || c.action === 'iniciar')).toBe(false);
  });

  it('múltipla escolha abre mesmo se a função da escrita estiver fora do ar', async () => {
    simularFuncoes({ 'talents-escrita': { carregar: { error: 'Erro interno.' } }, 'talents-avaliacao': { carregar: objetiva } });
    abrir();
    expect(await screen.findByRole('button', { name: 'Começar a avaliação' })).toBeInTheDocument();
    expect(screen.getByText('20 min')).toBeInTheDocument();
  });
});

// ---------- tela de correção (equipe) ----------
describe('correção da avaliação escrita', () => {
  beforeEach(() => { rpc.mockReset(); });
  afterEach(() => { cleanup(); });

  const tres = prova.slice(0, 3);
  const tentativa = {
    id: 'tent-1', prova: tres, concluido_em: '2026-12-04T15:00:00Z', tempo_segundos: 1500,
    respostas: { 0: 'Entendo a comparação.\nPosso mostrar o que está incluso?', 2: 'Perguntaria se é para morar ou investir.' },
    eventos: { saiu_aba_qtd: 2, saiu_aba_seg: 70, colou_qtd: 1, colou_por_questao: { 2: 1 }, colou_chars_por_questao: { 2: 480 }, tempo_por_questao: { 0: 300 } },
    correcao: null, corrigido_em: null,
  };

  it('mostra respostas, guia de correção e sinais; em branco vale 0; salva pela RPC', async () => {
    rpc.mockResolvedValue({ data: { corrigidas: 3, total: 3, completa: true, nota: 56.7 }, error: null });
    const onSaved = vi.fn();
    render(<CorrecaoEscrita tentativa={tentativa} onSaved={onSaved} />);

    expect(screen.getByText('1. Contorno de Objeção de Preço e Concorrência')).toBeInTheDocument();
    expect(screen.getByText(/Posso mostrar o que está incluso\?/)).toBeInTheDocument();
    expect(screen.getByText('Em branco — vale 0.')).toBeInTheDocument();
    expect(screen.getAllByText(/O que observar:/)).toHaveLength(3);
    expect(screen.getByText(/Saiu da aba 2×/)).toBeInTheDocument();
    expect(screen.getByText(/colou 1× \(480 caracteres\)/)).toBeInTheDocument();
    // em branco não tem botões de nota: só as 2 respondidas (11 botões cada)
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(22);
    expect(screen.getByText('Corrigidas 1 de 3')).toBeInTheDocument();

    const q1 = screen.getByRole('group', { name: 'Nota da questão 1' });
    const q3 = screen.getByRole('group', { name: 'Nota da questão 3' });
    fireEvent.click(q1.querySelectorAll('button')[8]); // 8
    expect(screen.getByText('Corrigidas 2 de 3')).toBeInTheDocument();
    fireEvent.click(q3.querySelectorAll('button')[9]); // 9
    // (8 + 0 + 9) ÷ 3 × 10 = 56,7
    expect(screen.getByText('Nota 56,7')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Comentário da questão 1'), { target: { value: ' Boa condução ' } });
    fireEvent.change(screen.getByLabelText('Parecer geral (opcional)'), { target: { value: 'Segue para entrevista.' } });

    fireEvent.click(screen.getByRole('button', { name: /Salvar correção/ }));
    expect(await screen.findByText('Correção concluída. Nota 56,7.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('talents_aval_corrigir_escrita', {
      p_tentativa_id: 'tent-1',
      p_itens: { 0: { nota: 8, comentario: 'Boa condução' }, 2: { nota: 9 } },
      p_parecer: 'Segue para entrevista.',
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('reabre com as notas já dadas, avisa quando o candidato não finalizou e mostra erro da RPC', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'O candidato ainda está respondendo.' } });
    render(<CorrecaoEscrita tentativa={{ ...tentativa, concluido_em: null, correcao: { itens: { 0: { nota: 6, comentario: 'ok' } }, parecer: 'Parcial', corrigidas: 2, total: 3 } }} />);
    expect(screen.getByText(/não finalizou/)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Nota da questão 1' }).querySelectorAll('button')[6]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Comentário da questão 1')).toHaveValue('ok');
    expect(screen.getByLabelText('Parecer geral (opcional)')).toHaveValue('Parcial');
    fireEvent.click(screen.getByRole('button', { name: /Salvar correção/ }));
    expect(await screen.findByText('O candidato ainda está respondendo.')).toBeInTheDocument();
  });
});
