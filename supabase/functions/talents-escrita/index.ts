import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  MAX_CARACTERES, decorridoSeg, ehEscrita, juntarEventos, limparEventos, limparRespostas, montarEscrita,
  paraCliente, provaEhEscrita, restanteSeg, situacaoPrazo,
} from "./escrita.js";

// Edge function pública (verify_jwt=false) das avaliações de RESPOSTA ESCRITA (tipo "escrita").
// Autentica pelo token do convite. A página pública chama esta função primeiro; se a avaliação
// for de outro tipo, ela responde {status:"outro_tipo"} e a página segue pela talents-avaliacao.
// Aqui não há correção automática: grava o que o candidato escreveu e a equipe dá a nota depois
// (RPC talents_aval_corrigir_escrita). O "o que observar" de cada questão nunca sai do servidor.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const MAX_CORPO = 300_000; // bytes; 12 respostas de 4.000 caracteres cabem com folga

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const bruto = await req.text();
    if (bruto.length > MAX_CORPO) return json({ error: "Texto grande demais." }, 413);
    let body: any = {};
    try { body = JSON.parse(bruto || "{}"); } catch { body = {}; }
    const { action, token, respostas, eventos } = body;
    if (!token || typeof token !== "string") return json({ error: "Token ausente." }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const rh = sb.schema("rh");

    const { data: conv } = await rh.from("talents_aval_convites").select("*").eq("token", token).maybeSingle();
    if (!conv) return json({ status: "outro_tipo" });
    const { data: av } = await rh.from("talents_aval_avaliacoes")
      .select("id, nome, categoria, descricao, duracao_min, tipo").eq("id", conv.avaliacao_id).maybeSingle();
    if (!av || av.tipo !== "escrita") return json({ status: "outro_tipo" });

    if (conv.status === "cancelado") return json({ status: "cancelado", error: "Este convite foi cancelado." });
    const { data: tent } = await rh.from("talents_aval_tentativas").select("*").eq("convite_id", conv.id).maybeSingle();
    if (tent?.concluido_em) return json({ status: "concluido" });

    const agora = Date.now();
    const gravados = (tent?.eventos && typeof tent.eventos === "object") ? tent.eventos as Record<string, unknown> : {};
    const comecouEm = (gravados.comecou_em as string | undefined) || null;
    const prazo = situacaoPrazo({ expiraEm: conv.expira_em, comecouEm, duracaoMin: av.duracao_min, agora });
    const provaGravada = provaEhEscrita(tent?.prova) ? (tent!.prova as any[]) : null;

    // Envio final. Zera qualquer correção feita em cima de rascunho: a nota vale para o que foi entregue.
    const concluir = async (campos: Record<string, unknown>) => {
      const { error } = await rh.from("talents_aval_tentativas")
        .update({ ...campos, concluido_em: new Date(agora).toISOString(), correcao: null, nota: null, corrigido_em: null, corrigido_por: null })
        .eq("id", tent!.id).is("concluido_em", null);
      if (error) return false;
      await rh.from("talents_aval_convites").update({ status: "concluido" }).eq("id", conv.id);
      return true;
    };

    // ---------------- carregar ----------------
    if (action === "carregar") {
      // O tempo acabou com a página fechada: encerra com o que ficou salvo automaticamente.
      if (prazo === "tempo_esgotado" && provaGravada) {
        const ok = await concluir({
          eventos: { ...gravados, encerrado_por: "tempo" },
          tempo_segundos: Math.round(Number(av.duracao_min) * 60),
        });
        return ok ? json({ status: "concluido" }) : json({ escrita: true, error: "Não foi possível carregar. Recarregue a página." }, 500);
      }
      if (prazo !== "ok") {
        if (conv.status !== "concluido") await rh.from("talents_aval_convites").update({ status: "expirado" }).eq("id", conv.id);
        return json({ status: "expirado", error: "O prazo deste convite expirou." });
      }

      let prova = provaGravada;
      let ev = gravados;
      if (!prova) {
        const { data: questoes } = await rh.from("talents_aval_questoes")
          .select("id, assunto, enunciado, explicacao, spec, created_at")
          .eq("avaliacao_id", conv.avaliacao_id).eq("ativo", true).order("created_at").order("id");
        prova = montarEscrita((questoes || []).filter(ehEscrita));
        if (prova.length === 0) return json({ escrita: true, error: "Esta avaliação ainda não tem questões." }, 409);
        const { error } = await rh.from("talents_aval_tentativas").upsert({
          convite_id: conv.id, candidate_id: conv.candidate_id, avaliacao_id: conv.avaliacao_id,
          iniciado_em: tent?.iniciado_em || new Date(agora).toISOString(), prova,
        }, { onConflict: "convite_id" });
        if (error) return json({ escrita: true, error: "Não foi possível preparar a avaliação." }, 500);
        if (conv.status === "enviado") await rh.from("talents_aval_convites").update({ status: "iniciado" }).eq("id", conv.id);
      } else if (comecouEm) {
        // Recarregou a página no meio: conta, para o corretor saber.
        ev = { ...gravados, recarregou_qtd: (Number(gravados.recarregou_qtd) || 0) + 1 };
        await rh.from("talents_aval_tentativas").update({ eventos: ev }).eq("id", tent!.id);
      }

      return json({
        status: "ok",
        formato: "escrita",
        prova: { nome: av.nome, categoria: av.categoria, descricao: av.descricao, duracao_min: av.duracao_min, tipo: av.tipo },
        questoes: paraCliente(prova),
        respostas: limparRespostas(prova, tent?.respostas),
        eventos: limparEventos(prova, ev),
        iniciada: !!comecouEm,
        restante_seg: restanteSeg(av.duracao_min, comecouEm, agora),
        max_caracteres: MAX_CARACTERES,
      });
    }

    if (!provaGravada) return json({ escrita: true, error: "Avaliação não iniciada. Recarregue a página." }, 400);
    if (prazo === "expirado") return json({ status: "expirado", error: "O prazo deste convite expirou." });

    // ---------------- iniciar (clique em "Começar") ----------------
    if (action === "iniciar") {
      let ini = comecouEm;
      if (!ini) {
        ini = new Date(agora).toISOString();
        const { error } = await rh.from("talents_aval_tentativas").update({ eventos: { ...gravados, comecou_em: ini } }).eq("id", tent!.id);
        if (error) return json({ escrita: true, error: "Não foi possível iniciar. Tente de novo." }, 500);
      }
      return json({ status: "ok", restante_seg: restanteSeg(av.duracao_min, ini, agora) });
    }

    // ---------------- rascunho (salvamento automático) ----------------
    if (action === "rascunho") {
      // "concluido_em is null": um rascunho atrasado nunca passa por cima do envio final.
      const { error } = await rh.from("talents_aval_tentativas").update({
        respostas: limparRespostas(provaGravada, respostas),
        eventos: juntarEventos(provaGravada, gravados, eventos),
      }).eq("id", tent!.id).is("concluido_em", null);
      if (error) return json({ escrita: true, error: "Não foi possível salvar o rascunho." }, 500);
      return json({ status: "ok", restante_seg: restanteSeg(av.duracao_min, comecouEm, agora) });
    }

    // ---------------- salvar (envio final, uma vez só) ----------------
    if (action === "salvar") {
      const ev: Record<string, unknown> = juntarEventos(provaGravada, gravados, eventos);
      const tempo = decorridoSeg(comecouEm, agora);
      if (prazo === "tempo_esgotado") {
        // Enviou depois do tempo (aba dormindo, cronômetro burlado…): aceita e deixa marcado.
        ev.encerrado_por = "tempo";
        ev.atraso_seg = Math.max(0, (tempo || 0) - Math.round(Number(av.duracao_min) * 60));
      }
      const ok = await concluir({
        respostas: limparRespostas(provaGravada, respostas),
        eventos: ev,
        tempo_segundos: tempo ?? (Number(body.tempo_segundos) || null),
      });
      if (!ok) return json({ escrita: true, error: "Não foi possível registrar as respostas." }, 500);
      return json({ status: "ok" });
    }

    return json({ escrita: true, error: "Ação inválida." }, 400);
  } catch (_e) {
    // Sem "escrita: true": a falha pode ter sido antes de saber o tipo, então a página segue pelo fluxo antigo.
    return json({ error: "Erro interno." }, 500);
  }
});
