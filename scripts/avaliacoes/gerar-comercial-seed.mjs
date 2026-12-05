// Gera a migration que cria a avaliação "Comercial" (resposta escrita) com o banco de
// comercial-itens.mjs e imprime o md5 do texto canônico, para conferir depois contra o banco.
// Uso: node scripts/avaliacoes/gerar-comercial-seed.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { AVALIACAO, linhasQuestoes, canonico } from './comercial-itens.mjs';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const destino = resolve(raiz, 'supabase', 'migrations', '066_avaliacao_comercial_escrita.sql');

const linhas = linhasQuestoes();
// Linhas compactas: [ordem, título, enunciado, o que observar]
const compactas = linhas.map((l) => [l.spec.ordem, l.assunto, l.enunciado, l.explicacao]);
const json = '[\n' + compactas.map((l) => JSON.stringify(l)).join(',\n') + '\n]';
const cabecalho = JSON.stringify(AVALIACAO);
for (const t of [json, cabecalho]) {
  if (t.includes('$itens$') || t.includes('$mig$') || t.includes('$av$')) throw new Error('Texto colide com o delimitador do SQL.');
}
const md5 = createHash('md5').update(canonico(linhas), 'utf8').digest('hex');

const sql = `-- ============================================================================
-- Avaliações: cria a avaliação "${AVALIACAO.nome}" (tipo escrita) com ${linhas.length} questões.
-- Questões 1 a 6: Caroline Bortoluzzi. Questões 7 a 12: escritas na mesma linha para fechar 12.
-- Nasce INATIVA: falta a revisão da Caroline e a aprovação do Eduardo. Para liberar o envio:
-- Avaliações > ${AVALIACAO.nome} > Editar avaliação > marcar "Ativa".
-- Gerado por scripts/avaliacoes/gerar-comercial-seed.mjs a partir de comercial-itens.mjs
-- (NÃO editar à mão). md5 do conteúdo canônico: ${md5}
-- Se a avaliação já existir, só as questões são trocadas (nome, tempo e ativo ficam como estão).
-- ============================================================================
do $mig$
declare
  v_av jsonb := $av$${cabecalho}$av$::jsonb;
  v_id uuid;
  n int;
begin
  select id into v_id from rh.talents_aval_avaliacoes where tipo = 'escrita' and nome = v_av->>'nome';
  if v_id is null then
    insert into rh.talents_aval_avaliacoes (nome, categoria, descricao, duracao_min, num_questoes, ativo, tipo)
    values (v_av->>'nome', v_av->>'categoria', v_av->>'descricao', (v_av->>'duracao_min')::int, ${linhas.length}, false, 'escrita')
    returning id into v_id;
  end if;

  delete from rh.talents_aval_questoes where avaliacao_id = v_id;

  -- cada linha: [ordem, título, enunciado, o que observar na correção]
  insert into rh.talents_aval_questoes (avaliacao_id, assunto, dificuldade, tipo, enunciado, explicacao, spec, ativo)
  select v_id, e->>1, 1, 'fixa', e->>2, e->>3,
         jsonb_build_object('formato', 'escrita', 'ordem', (e->>0)::int), true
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
