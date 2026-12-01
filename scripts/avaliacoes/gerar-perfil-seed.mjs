// Gera a migration que troca as questões do perfil pelo banco de itens (perfil-itens.mjs)
// e imprime o md5 do texto canônico, para conferir depois contra o banco.
// Uso: node scripts/avaliacoes/gerar-perfil-seed.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { linhasQuestoes, canonico, FATORES, ENUNCIADO, PARES, SINCERIDADE } from './perfil-itens.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const destino = resolve(raiz, 'supabase', 'migrations', '063_perfil_escolha_forcada.sql');

const linhas = linhasQuestoes();
// Linhas compactas: [ordem, polo, fatorA, textoA, fatorB, textoB]. Na sinceridade, A é a frase "ideal".
const compactas = [
  ...PARES.map(([polo, fa, ta, fb, tb], i) => [i + 1, polo, fa, ta, fb, tb]),
  ...SINCERIDADE.map(([ideal, real], i) => [PARES.length + i + 1, 'sinceridade', null, ideal, null, real]),
];
const json = '[\n' + compactas.map((l) => JSON.stringify(l)).join(',\n') + '\n]';
if (json.includes('$itens$') || json.includes('$mig$')) throw new Error('Texto colide com o delimitador do SQL.');
const md5 = createHash('md5').update(canonico(linhas), 'utf8').digest('hex');

const sql = `-- ============================================================================
-- Avaliações: o perfil comportamental deixa de ser escala 1 a 5 (Likert) e vira
-- ESCOLHA FORÇADA em pares ("Perfil de trabalho"). Pedido do Eduardo (01/12/2026):
-- o candidato não pode conseguir "maquiar" o resultado com facilidade.
--
-- ${linhas.length} pares: 30 pontuados (5 fatores, 12 pares cada) + 6 de sinceridade.
-- Gerado por scripts/avaliacoes/gerar-perfil-seed.mjs a partir de perfil-itens.mjs
-- (NÃO editar à mão). md5 do conteúdo canônico: ${md5}
-- A pontuação roda na edge function talents-perfil. A avaliação não tinha convite
-- nem tentativa; as 20 afirmações antigas ficaram em
-- docs/avaliacoes/provas-removidas-2026-12-01.md.
-- ============================================================================
do $mig$
declare
  v_id uuid;
  n int;
  v_fat jsonb := '${JSON.stringify(FATORES)}';
  v_enunciado text := '${ENUNCIADO}';
begin
  select id into strict v_id
  from rh.talents_aval_avaliacoes
  where tipo = 'personalidade' and nome = 'Perfil comportamental (Big Five)';

  if exists (select 1 from rh.talents_aval_convites where avaliacao_id = v_id) then
    raise exception 'O perfil já tem convite enviado — nada foi alterado.';
  end if;

  delete from rh.talents_aval_questoes where avaliacao_id = v_id;

  update rh.talents_aval_avaliacoes
  set nome = 'Perfil de trabalho',
      descricao = 'Queremos conhecer o seu jeito de trabalhar. Não existe resposta certa ou errada.',
      num_questoes = ${linhas.length},
      duracao_min = null,
      updated_at = now()
  where id = v_id;

  -- cada linha: [ordem, polo, fatorA, textoA, fatorB, textoB]; na sinceridade, A é a frase "ideal"
  insert into rh.talents_aval_questoes (avaliacao_id, assunto, dificuldade, tipo, enunciado, spec, ativo)
  select v_id,
         case when e->>1 = 'sinceridade' then 'Sinceridade'
              else (v_fat->>(e->>2)) || ' × ' || (v_fat->>(e->>4)) end,
         1, 'fixa', v_enunciado,
         case when e->>1 = 'sinceridade'
           then jsonb_build_object('formato', 'par', 'ordem', (e->>0)::int, 'polo', e->>1,
                  'a', jsonb_build_object('texto', e->>3, 'ideal', true),
                  'b', jsonb_build_object('texto', e->>5))
           else jsonb_build_object('formato', 'par', 'ordem', (e->>0)::int, 'polo', e->>1,
                  'a', jsonb_build_object('texto', e->>3, 'fator', v_fat->>(e->>2)),
                  'b', jsonb_build_object('texto', e->>5, 'fator', v_fat->>(e->>4)))
         end,
         true
  from jsonb_array_elements($itens$${json}$itens$::jsonb) e;
  get diagnostics n = row_count;

  if n <> ${linhas.length} then
    raise exception 'Esperava inserir ${linhas.length} pares, inseriu %.', n;
  end if;
end $mig$;
`;

writeFileSync(destino, sql, { encoding: 'utf8' });
console.log('migration:', destino);
console.log('pares:', linhas.length, '| bytes:', Buffer.byteLength(sql, 'utf8'), '| md5 canônico:', md5);
