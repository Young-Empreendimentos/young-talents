import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { ehPar, limparRespostas, montarPares, paraCliente, pontuarPares, provaEhPar } from "./perfil.js";

// Edge function pública (verify_jwt=false) do "Perfil de trabalho" (escolha forçada).
// Complementa a talents-avaliacao: a página pública carrega por lá e, quando a
// avaliação é do tipo "personalidade", chama esta aqui para montar/pontuar os pares.
// Fator, polo e frase "ideal" nunca saem do servidor.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const { action, token, respostas, eventos, tempo_segundos } = body;
    if (!token || typeof token !== "string") return json({ error: "Token ausente." }, 400);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const rh = sb.schema("rh");

    const { data: conv } = await rh.from("talents_aval_convites").select("*").eq("token", token).maybeSingle();
    if (!conv) return json({ error: "Convite não encontrado." }, 404);
    if (conv.status === "cancelado") return json({ status: "cancelado", error: "Este convite foi cancelado." });

    const { data: av } = await rh.from("talents_aval_avaliacoes").select("id, tipo").eq("id", conv.avaliacao_id).maybeSingle();
    if (!av) return json({ error: "Avaliação não encontrada." }, 404);
    if (av.tipo !== "personalidade") return json({ status: "outro_tipo" });

    const { data: tent } = await rh.from("talents_aval_tentativas").select("*").eq("convite_id", conv.id).maybeSingle();
    if (tent?.concluido_em) return json({ status: "concluido" });

    if (conv.expira_em && new Date(conv.expira_em).getTime() < Date.now()) {
      await rh.from("talents_aval_convites").update({ status: "expirado" }).eq("id", conv.id);
      return json({ status: "expirado", error: "O prazo deste convite expirou." });
    }

    if (action === "carregar") {
      let prova = tent?.prova;
      if (!provaEhPar(prova)) {
        const { data: questoes } = await rh.from("talents_aval_questoes").select("id, spec").eq("avaliacao_id", conv.avaliacao_id).eq("ativo", true).order("id");
        const pares = (questoes || []).filter(ehPar);
        // Avaliação antiga (escala 1 a 5): a página segue o fluxo da talents-avaliacao.
        if (pares.length === 0) return json({ status: "likert" });
        prova = montarPares(pares, Number(conv.seed));
        const { error } = await rh.from("talents_aval_tentativas").upsert({
          convite_id: conv.id, candidate_id: conv.candidate_id, avaliacao_id: conv.avaliacao_id,
          iniciado_em: tent?.iniciado_em || new Date().toISOString(), prova,
        }, { onConflict: "convite_id" });
        if (error) return json({ error: "Não foi possível preparar o questionário." }, 500);
        if (conv.status === "enviado") await rh.from("talents_aval_convites").update({ status: "iniciado" }).eq("id", conv.id);
      }
      return json({ status: "ok", formato: "par", questoes: paraCliente(prova) });
    }

    if (action === "salvar") {
      if (!provaEhPar(tent?.prova)) return json({ error: "Questionário não iniciado." }, 400);
      const prova = tent.prova as any[];
      const limpas = limparRespostas(prova, respostas || {});
      // Do navegador só aproveitamos o tempo por bloco, e só dos blocos que existem.
      const bruto = (eventos && typeof eventos === "object" && eventos.tempo_por_questao) || {};
      const tpq: Record<string, number> = {};
      for (const q of prova) {
        const n = Number(bruto[q.slot]);
        if (Number.isFinite(n) && n >= 0) tpq[q.slot] = Math.min(Math.round(n), 3600);
      }
      const ev = { tempo_por_questao: tpq };
      const perfil = pontuarPares(prova, limpas, ev);
      const { error } = await rh.from("talents_aval_tentativas").update({
        respostas: limpas, eventos: ev, tempo_segundos: Number(tempo_segundos) || null,
        concluido_em: new Date().toISOString(), perfil,
      }).eq("id", tent.id);
      if (error) return json({ error: "Não foi possível registrar as respostas." }, 500);
      await rh.from("talents_aval_convites").update({ status: "concluido" }).eq("id", conv.id);
      return json({ status: "ok" });
    }

    return json({ error: "Ação inválida." }, 400);
  } catch (_e) {
    return json({ error: "Erro interno." }, 500);
  }
});
