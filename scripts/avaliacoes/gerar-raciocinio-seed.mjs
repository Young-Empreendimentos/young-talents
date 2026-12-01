// Gera a migration que troca as questões de "Raciocínio Lógico" pelo banco de raciocinio-itens.mjs
// e imprime o md5 do texto canônico, para conferir depois contra o banco.
// Uso: node scripts/avaliacoes/gerar-raciocinio-seed.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { linhasQuestoes, canonico, NOME_AVALIACAO } from './raciocinio-itens.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const destino = resolve(raiz, 'supabase', 'migrations', '064_raciocinio_logico_refeito.sql');

const linhas = linhasQuestoes();
// Linhas compactas: [assunto, dificuldade, enunciado, explicacao, [opções — a 1ª é a correta]]
const compactas = linhas.map((l) => [l.assunto, l.dificuldade, l.enunciado, l.explicacao, l.spec.opcoes]);
const json = '[\n' + compactas.map((l) => JSON.stringify(l)).join(',\n') + '\n]';
if (json.includes('$itens$') || json.includes('$mig$')) throw new Error('Texto colide com o delimitador do SQL.');
const md5 = createHash('md5').update(canonico(linhas), 'utf8').digest('hex');

const sql = `-- ============================================================================
-- Avaliações: refaz as ${linhas.length} questões de "${NOME_AVALIACAO}" (pedido da Elen, 01/12/2026).
-- As antigas eram 6 modelos repetidos, metade conta, nenhuma difícil. As novas são
-- ${linhas.length} tipos diferentes de raciocínio, em escada (4 fáceis, 5 médias, 3 difíceis).
-- Gerado por scripts/avaliacoes/gerar-raciocinio-seed.mjs a partir de raciocinio-itens.mjs
-- (NÃO editar à mão). md5 do conteúdo canônico: ${md5}
-- No banco a opção correta é sempre a primeira (spec.correta = 0); a edge function
-- talents-avaliacao embaralha as opções para cada candidato. Gabarito conferido por
-- cálculo em src/avaliacoes/raciocinio.test.js.
-- ============================================================================
do $mig$
declare
  v_id uuid;
  n int;
begin
  select id into strict v_id
  from rh.talents_aval_avaliacoes
  where tipo = 'objetiva' and nome = '${NOME_AVALIACAO}';

  delete from rh.talents_aval_questoes where avaliacao_id = v_id;

  -- cada linha: [assunto, dificuldade, enunciado, explicacao, [opções]]
  insert into rh.talents_aval_questoes (avaliacao_id, assunto, dificuldade, tipo, enunciado, explicacao, spec, ativo)
  select v_id, e->>0, (e->>1)::int, 'fixa', e->>2, e->>3,
         jsonb_build_object('opcoes', e->4, 'correta', 0), true
  from jsonb_array_elements($itens$${json}$itens$::jsonb) e;
  get diagnostics n = row_count;

  if n <> ${linhas.length} then
    raise exception 'Esperava inserir ${linhas.length} questões, inseriu %.', n;
  end if;

  update rh.talents_aval_avaliacoes set num_questoes = ${linhas.length}, updated_at = now() where id = v_id;
end $mig$;
`;

writeFileSync(destino, sql, { encoding: 'utf8' });
console.log('migration:', destino);
console.log('questões:', linhas.length, '| bytes:', Buffer.byteLength(sql, 'utf8'), '| md5 canônico:', md5);
