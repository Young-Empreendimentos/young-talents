import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';

vi.mock('../supabase', () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { email: 'rh@young.com', user_metadata: { full_name: 'Pessoa do RH' } } } }) },
    storage: { from: () => ({ getPublicUrl: (p) => ({ data: { publicUrl: `https://fotos.exemplo/${p}` } }) }) },
  },
}));

import RelatorioCandidato, { PAGINA_CSS } from '../components/relatorio/RelatorioCandidato';

const candidate = { id: 'c1', fullName: 'Maria da Tela', email: 'maria@exemplo.com', status: 'Inscrito' };

const dados = (extra = {}) => ({
  candidato: {
    id: 'c1', full_name: 'Maria Conceição', email: 'maria@exemplo.com', phone: '(51) 99999-0000', city: 'Guaíba',
    status: 'Entrevista I', has_license: 'Sim', experience: 'Vendas por 3 anos', original_timestamp: '2026-10-01T12:00:00Z',
  },
  interacoes: [{ id: 'i1', interaction_type: 'Entrevista Presencial', occurred_at: '2026-11-05T17:30:00Z', notes: 'Comunicativa e pontual.', created_by_name: 'Suelen' }],
  candidaturas: [{ id: 'a1', job_title: 'Corretor', status: 'Em análise', applied_at: '2026-10-02T12:00:00Z', notes: [] }],
  mapeamentos: [], testes: [], tiposTeste: [],
  antecedentes: null,
  convites: [{
    id: 'cv1', status: 'concluido', enviado_em: '2026-11-10T12:00:00Z', canal_email: true,
    avaliacao: { nome: 'Lógica', tipo: 'objetiva' },
    tentativa: [{ concluido_em: '2026-11-10T12:20:00Z', nota: 100, acertos: 1, total: 1, prova: [{ slot: 0, enunciado: 'Quanto é 2+2?', opcoes: ['3', '4'], correta: 1 }], respostas: { 0: 1 } }],
  }],
  whatsapp: [{ id: 'w1', direcao: 'out', autor: 'Suelen', conteudo: 'Olá, tudo bem?', tipo: 'text', msg_em: '2026-11-03T12:00:00Z' }],
  whatsappCortado: false,
  historico: [{ id: 'h1', user_name: 'Suelen', details: 'Status alterado para Entrevista I', created_at: '2026-11-01T12:00:00Z' }],
  historicoVisivel: true,
  falhas: [],
  ...extra,
});

const abrir = (d = dados(), props = {}) => {
  const carregar = vi.fn(async () => d);
  const onClose = vi.fn();
  render(<RelatorioCandidato candidate={candidate} onClose={onClose} carregar={carregar} {...props} />);
  return { carregar, onClose };
};

const titulosDasSecoes = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const margensDaFolha = () => [...document.head.querySelectorAll('style')].filter((e) => e.textContent === PAGINA_CSS);

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('relatório do candidato — tela', () => {
  it('busca pelo candidato aberto e mostra tudo', async () => {
    const { carregar } = abrir();
    expect(screen.getByText(/Juntando tudo/)).toBeInTheDocument();
    await screen.findByRole('heading', { level: 1, name: 'Maria Conceição' });
    expect(carregar).toHaveBeenCalledWith('c1');

    expect(titulosDasSecoes().map((t) => t.replace(/\d.*$/, '').trim())).toEqual([
      'Linha do tempo', 'Currículo e dados pessoais', 'Candidaturas e mapeamentos', 'Entrevistas e comentários',
      'Testes e avaliações', 'Pesquisa de antecedentes', 'Conversa de WhatsApp', 'Histórico de alterações',
    ]);
    expect(screen.getByText('Comunicativa e pontual.')).toBeInTheDocument();
    expect(screen.getByText(/registrado por Suelen/)).toBeInTheDocument();
    expect(screen.getByText('Olá, tudo bem?')).toBeInTheDocument();
    expect(screen.getByText('Quanto é 2+2?')).toBeInTheDocument();
    expect(screen.getByText('Vendas por 3 anos')).toBeInTheDocument();
    expect(screen.getByText('Pesquisa de antecedentes não registrada.')).toBeInTheDocument();
    expect(screen.getByText(/por Pessoa do RH/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('avisa o App (histórico de ações) uma vez quando o relatório é gerado', async () => {
    const aoGerar = vi.fn();
    abrir(dados(), { aoGerar });
    await screen.findByRole('heading', { level: 1, name: 'Maria Conceição' });
    expect(aoGerar).toHaveBeenCalledTimes(1);
    expect(aoGerar).toHaveBeenCalledWith(candidate);
  });

  it('não registra geração se o relatório falhar ao carregar', async () => {
    const aoGerar = vi.fn();
    const carregar = vi.fn(async () => { throw new Error('caiu a busca'); });
    render(<RelatorioCandidato candidate={candidate} onClose={() => {}} carregar={carregar} aoGerar={aoGerar} />);
    await screen.findByText(/caiu a busca/);
    expect(aoGerar).not.toHaveBeenCalled();
  });

  it('avisa em destaque quando alguma parte não carregou', async () => {
    abrir(dados({ falhas: ['whatsapp'], whatsapp: [] }));
    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('Relatório incompleto');
    expect(aviso).toHaveTextContent('conversa de WhatsApp');
    // Na própria parte: "não carregou", e não "nenhuma conversa encontrada".
    expect(screen.getByText(/Não foi possível carregar a conversa de WhatsApp/)).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma conversa de WhatsApp encontrada/)).toBeNull();
  });

  it('cada parte que falha diz que falhou, sem se passar por vazia', async () => {
    abrir(dados({
      falhas: ['interacoes', 'candidaturas', 'mapeamentos', 'testes', 'convites', 'antecedentes', 'historico'],
      interacoes: [], candidaturas: [], convites: [], historico: [],
    }));
    await screen.findByRole('alert');
    for (const oque of ['as entrevistas e os comentários', 'as candidaturas', 'os mapeamentos', 'os testes', 'as avaliações online', 'a pesquisa de antecedentes', 'o histórico de alterações']) {
      expect(screen.getByText(new RegExp(`Não foi possível carregar ${oque}`))).toBeInTheDocument();
    }
    for (const falso of [/Nenhuma entrevista/, /Nenhuma candidatura/, /Não foi mapeado/, /Nenhum teste/, /Nenhuma avaliação/, /não registrada\.$/, /Nenhuma alteração/]) {
      expect(screen.queryByText(falso)).toBeNull();
    }
    expect(screen.getAllByText('não carregou').length).toBeGreaterThanOrEqual(5);
  });

  it('quem não é administrador vê o motivo de não haver histórico', async () => {
    abrir(dados({ historico: [], historicoVisivel: false }));
    expect(await screen.findByText(/só é entregue a administradores/)).toBeInTheDocument();
  });

  it('avisa quando a conversa passou do limite', async () => {
    abrir(dados({ whatsappCortado: true }));
    expect(await screen.findByText(/as mais recentes ficaram de fora/)).toBeInTheDocument();
  });

  it('dá para tirar partes do relatório antes de imprimir', async () => {
    abrir();
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Escolher o que entra/ }));

    fireEvent.click(screen.getByRole('checkbox', { name: 'Conversa de WhatsApp' }));
    expect(titulosDasSecoes().join('|')).not.toContain('Conversa de WhatsApp');
    expect(screen.queryByText('Olá, tudo bem?')).toBeNull();

    // As respostas, questão a questão, saem sem tirar o resultado da avaliação.
    fireEvent.click(screen.getByRole('checkbox', { name: /questão a questão/ }));
    expect(screen.queryByText('Quanto é 2+2?')).toBeNull();
    expect(screen.getByText('Lógica')).toBeInTheDocument();

    // Sem "Testes e avaliações", a opção das respostas fica travada.
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testes e avaliações' }));
    expect(screen.queryByText('Lógica')).toBeNull();
    expect(screen.getByRole('checkbox', { name: /questão a questão/ })).toBeDisabled();
  });

  it('imprimir sugere o nome do arquivo e devolve o título da página depois', async () => {
    document.title = 'Young Talents ATS';
    let tituloNaHora = '';
    window.print = vi.fn(() => { tituloNaHora = document.title; });
    abrir();
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
    expect(window.print).toHaveBeenCalledTimes(1);
    expect(tituloNaHora).toMatch(/^Relatorio - Maria Conceicao - \d{4}-\d{2}-\d{2}$/);
    expect(margensDaFolha()).toHaveLength(1);
    window.dispatchEvent(new Event('afterprint'));
    expect(document.title).toBe('Young Talents ATS');
    expect(margensDaFolha()).toHaveLength(0);
  });

  it('pelo Ctrl+P do navegador vale o mesmo, e fechar no meio não deixa sobra', async () => {
    document.title = 'Young Talents ATS';
    const { unmount } = render(<RelatorioCandidato candidate={candidate} onClose={() => {}} carregar={async () => dados()} />);
    await screen.findByRole('heading', { level: 1 });
    window.dispatchEvent(new Event('beforeprint'));
    window.dispatchEvent(new Event('beforeprint')); // o navegador pode avisar duas vezes
    expect(document.title).toMatch(/^Relatorio - Maria Conceicao/);
    expect(margensDaFolha()).toHaveLength(1);
    unmount();
    expect(document.title).toBe('Young Talents ATS');
    expect(margensDaFolha()).toHaveLength(0);
  });

  it('não deixa imprimir antes de carregar, e mostra o erro se a busca quebrar', async () => {
    window.print = vi.fn();
    const carregar = vi.fn(() => Promise.reject(new Error('Sem conexão.')));
    render(<RelatorioCandidato candidate={candidate} onClose={() => {}} carregar={carregar} />);
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
    expect(await screen.findByText('Sem conexão.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Imprimir/ })).toBeDisabled();
  });

  it('fecha pelo botão e pelo Esc', async () => {
    const { onClose } = abrir();
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar relatório' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('fica fora do #root (para a impressão esconder o resto) e é a camada de cima', async () => {
    const raiz = document.createElement('div');
    raiz.id = 'root';
    document.body.appendChild(raiz);
    const carregar = vi.fn(async () => dados());
    render(<RelatorioCandidato candidate={candidate} onClose={() => {}} carregar={carregar} />, { container: raiz });
    await screen.findByRole('heading', { level: 1 });
    const camada = screen.getByRole('dialog');
    expect(camada.parentElement).toBe(document.body);
    expect(raiz.contains(camada)).toBe(false);
    // A ficha em modal só fecha no Esc quando ela é o último ".fixed.inset-0" da página.
    const camadas = document.querySelectorAll('.fixed.inset-0');
    expect(camadas[camadas.length - 1]).toBe(camada);
    expect(within(camada).getByText(/Documento interno/)).toBeInTheDocument();
    raiz.remove();
  });

  it('se a ficha fresca não veio, usa a que estava na tela e avisa', async () => {
    abrir(dados({ candidato: null, falhas: ['candidato'] }));
    await screen.findByRole('heading', { level: 1, name: 'Maria da Tela' });
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('dados atualizados da ficha'));
  });
});
