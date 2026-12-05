import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Envia uma avaliação a um candidato (RH autenticado). Tipos:
//  - objetiva: link + prazo 24h (avaliação de múltipla escolha online).
//  - personalidade: link (teste de personalidade, sem gabarito, sem cronômetro).
//  - escrita: link (o candidato digita as respostas; a equipe corrige depois). O convite avisa que é para escrever.
//  - pratica: anexa o arquivo-teste (ex.: DWG) no e-mail e como documento no WhatsApp; devolução manual.
// E-mail via enviar-email (remetente da config). WhatsApp via cobranca-whatsapp (instância ADM).
// Os textos enviados ao candidato não usam a palavra "prova" (pedido da Elen, 01/12/2026).

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const REMETENTE_PADRAO = "Young Empreendimentos - Recrutamento <carla@youngempreendimentos.com.br>";

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
const primeiro = (nome: string) => String(nome || "").split(" ")[0] || "Olá";

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

function emailHtml(nome: string, prova: string, link: string, duracao: number | null, escrita = false) {
  const primeiroNome = esc(primeiro(nome));
  const detalhe = escrita
    ? (duracao ? `Duração: ${duracao} minutos · respostas escritas` : "Respostas escritas · sem cronômetro")
    : (duracao ? `Duração: ${duracao} minutos · tela cheia` : "");
  const aviso = escrita
    ? `Você vai <b>escrever</b> as respostas: prefira um computador e um lugar tranquilo. ${duracao ? "Tem tempo cronometrado e só" : "Só"} pode ser enviada uma vez.`
    : "Faça num lugar tranquilo, pois tem tempo cronometrado e só pode ser enviada uma vez.";
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#fff;border-radius:16px;padding:32px;border:1px solid #eee">
      <h1 style="font-size:20px;margin:0 0 4px">Olá, ${primeiroNome}!</h1>
      <p style="color:#555;font-size:15px;line-height:1.5">Você foi convidado(a) para realizar uma avaliação online como parte do processo seletivo da <b>Young Empreendimentos</b>.</p>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:16px;margin:16px 0">
        <p style="margin:0;font-size:13px;color:#9a3412">Avaliação</p>
        <p style="margin:4px 0 0;font-size:17px;font-weight:bold;color:#c2410c">${esc(prova)}</p>
        ${detalhe ? `<p style="margin:8px 0 0;font-size:13px;color:#9a3412">${detalhe}</p>` : ""}
      </div>
      <a href="${esc(link)}" style="display:block;text-align:center;background:#f97316;color:#fff;text-decoration:none;padding:14px;border-radius:12px;font-weight:bold;font-size:15px">Começar a avaliação</a>
      <p style="color:#888;font-size:12px;margin:16px 0 0;line-height:1.5">O link é pessoal e vale por <b>24 horas</b>. ${aviso} Se o botão não abrir, copie e cole no navegador:<br><span style="color:#f97316;word-break:break-all">${esc(link)}</span></p>
    </div>
    <p style="text-align:center;color:#aaa;font-size:11px;margin-top:16px">Young Empreendimentos · Recrutamento</p>
  </div></body></html>`;
}
function whatsappTexto(nome: string, prova: string, link: string) {
  return `Olá, ${primeiro(nome)}! 👋\n\nVocê foi convidado(a) para uma avaliação online do processo seletivo da *Young Empreendimentos*.\n\n*${prova}*\n\nAcesse pelo link (pessoal, vale por 24h, tem tempo cronometrado e só pode ser enviada uma vez):\n${link}`;
}

function whatsappTextoEscrita(nome: string, prova: string, link: string, duracao: number | null) {
  return `Olá, ${primeiro(nome)}! 👋\n\nVocê foi convidado(a) para uma avaliação online do processo seletivo da *Young Empreendimentos*.\n\n*${prova}*\n\nNesta avaliação você *escreve* as respostas, então prefira um computador. Acesse pelo link (pessoal, vale por 24h${duracao ? `, tem ${duracao} minutos de tempo` : ""} e só pode ser enviada uma vez):\n${link}`;
}

function emailHtmlPersonalidade(nome: string, prova: string, link: string) {
  const primeiroNome = esc(primeiro(nome));
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#fff;border-radius:16px;padding:32px;border:1px solid #eee">
      <h1 style="font-size:20px;margin:0 0 4px">Olá, ${primeiroNome}!</h1>
      <p style="color:#555;font-size:15px;line-height:1.5">Como parte do processo seletivo da <b>Young Empreendimentos</b>, pedimos que você responda a um rápido questionário sobre o seu jeito de trabalhar.</p>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:16px;margin:16px 0">
        <p style="margin:0;font-size:13px;color:#9a3412">Para responder</p>
        <p style="margin:4px 0 0;font-size:17px;font-weight:bold;color:#c2410c">${esc(prova)}</p>
      </div>
      <p style="color:#555;font-size:15px;line-height:1.5"><b>Não há respostas certas ou erradas</b> — responda com sinceridade. Leva poucos minutos.</p>
      <a href="${esc(link)}" style="display:block;text-align:center;background:#f97316;color:#fff;text-decoration:none;padding:14px;border-radius:12px;font-weight:bold;font-size:15px;margin-top:12px">Responder agora</a>
      <p style="color:#888;font-size:12px;margin:16px 0 0;line-height:1.5">O link é pessoal e vale por <b>24 horas</b>. Se o botão não abrir, copie e cole no navegador:<br><span style="color:#f97316;word-break:break-all">${esc(link)}</span></p>
    </div>
    <p style="text-align:center;color:#aaa;font-size:11px;margin-top:16px">Young Empreendimentos · Recrutamento</p>
  </div></body></html>`;
}
function whatsappTextoPersonalidade(nome: string, prova: string, link: string) {
  return `Olá, ${primeiro(nome)}! 👋\n\nComo parte do processo seletivo da *Young Empreendimentos*, pedimos que você responda:\n\n*${prova}*\n\nNão tem resposta certa ou errada — responda com sinceridade, leva poucos minutos. Acesse (link pessoal, vale por 24h):\n${link}`;
}

function emailHtmlPratica(nome: string, prova: string) {
  const primeiroNome = esc(primeiro(nome));
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#fff;border-radius:16px;padding:32px;border:1px solid #eee">
      <h1 style="font-size:20px;margin:0 0 4px">Olá, ${primeiroNome}!</h1>
      <p style="color:#555;font-size:15px;line-height:1.5">Esta é a etapa prática da sua avaliação. Segue em anexo o arquivo do teste em formato DWG (AutoCAD).</p>
      <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:16px;margin:16px 0">
        <p style="margin:0;font-size:13px;color:#9a3412">Teste prático</p>
        <p style="margin:4px 0 0;font-size:17px;font-weight:bold;color:#c2410c">${esc(prova)}</p>
      </div>
      <p style="color:#555;font-size:15px;line-height:1.5">Pedimos que você realize o teste e nos <b>retorne o arquivo ainda hoje</b>, respondendo a este e-mail com o arquivo.</p>
      <p style="color:#888;font-size:13px;line-height:1.5;margin:16px 0 0">Em caso de dúvidas, estamos à disposição.</p>
    </div>
    <p style="text-align:center;color:#aaa;font-size:11px;margin-top:16px">Young Empreendimentos · Recrutamento</p>
  </div></body></html>`;
}
function whatsappTextoPratica(nome: string) {
  return `Olá, ${primeiro(nome)}! 👋\n\nEsta é a etapa prática da sua avaliação na *Young Empreendimentos*.\n\nSegue em anexo o arquivo do teste. Pedimos que você faça e nos devolva *ainda hoje*.\n\nQualquer dúvida, estamos à disposição!`;
}

async function chamar(fn: string, corpo: unknown) {
  const r = await fetch(`${URL_}/functions/v1/${fn}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const rd = await r.json().catch(() => ({}));
  return { ok: r.ok && (rd as { ok?: boolean }).ok, rd };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return J({ error: "Não autorizado" }, 401);
    const asUser = createClient(URL_, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await asUser.auth.getUser();
    if (!userData?.user) return J({ error: "Não autorizado" }, 401);
    const { data: ehStaff } = await asUser.rpc("talents_has_staff_access");
    if (ehStaff !== true) return J({ error: "Sem acesso de recrutador." }, 403);
    const enviadoPor = userData.user.email || userData.user.id;

    const body = await req.json().catch(() => ({}));
    const { candidate_id, avaliacao_id, dry, canais: canaisPedidos } = body;
    if (!candidate_id || !avaliacao_id) return J({ error: "candidate_id e avaliacao_id obrigatórios" }, 400);
    const querEmail = canaisPedidos?.email !== false;
    const querWhats = canaisPedidos?.whatsapp !== false;

    const sb = createClient(URL_, SERVICE);
    const rh = sb.schema("rh");
    const { data: cand } = await rh.from("talents_candidates").select("id, full_name, email, phone").eq("id", candidate_id).maybeSingle();
    if (!cand) return J({ error: "Candidato não encontrado." }, 404);
    const { data: av } = await rh.from("talents_aval_avaliacoes").select("id, nome, duracao_min, tipo, arquivo_teste_path, arquivo_teste_nome").eq("id", avaliacao_id).maybeSingle();
    if (!av) return J({ error: "Avaliação não encontrada." }, 404);
    const { data: cfg } = await rh.from("talents_aval_config").select("email_remetente").eq("id", 1).maybeSingle();
    const remetente = (cfg?.email_remetente || "").trim() || REMETENTE_PADRAO;
    const ehPratica = av.tipo === "pratica";
    const ehPers = av.tipo === "personalidade";
    const ehEscrita = av.tipo === "escrita";
    const instadm = (Deno.env.get("EVOLUTION_INSTANCE_ADM") ?? "").trim() || "ADM";
    const origin = req.headers.get("origin") || Deno.env.get("TALENTS_APP_URL") || "";
    const canais: Record<string, string> = {};

    if (ehPratica && !av.arquivo_teste_path) return J({ error: "Esta avaliação prática ainda não tem arquivo de teste. Faça o upload do arquivo na avaliação." }, 400);

    if (dry) {
      return J({ ok: true, dry: true, tipo: av.tipo, candidato: cand.full_name, email: cand.email, telefone: cand.phone, prova: av.nome, remetente, arquivo: av.arquivo_teste_nome ?? null, link: ehPratica ? null : `${origin}/avaliacao/<token>` });
    }

    // ---------- PRÁTICA: anexa o arquivo-teste ----------
    if (ehPratica) {
      const { data: blob, error: dlErr } = await sb.storage.from("candidate-documents").download(av.arquivo_teste_path);
      if (dlErr || !blob) return J({ error: "Falha ao ler o arquivo de teste: " + (dlErr?.message || "não encontrado") }, 500);
      const b64 = bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
      const nomeArq = av.arquivo_teste_nome || "teste.dwg";

      const { data: conv, error: convErr } = await rh.from("talents_aval_convites")
        .insert({ avaliacao_id, candidate_id, enviado_por: enviadoPor }).select("id, token").single();
      if (convErr || !conv) return J({ error: convErr?.message || "Falha ao criar convite." }, 500);

      if (querEmail && cand.email) {
        const { ok, rd } = await chamar("enviar-email", { to: cand.email, from: remetente, subject: `Teste prático: ${av.nome} — devolução ainda hoje`, html: emailHtmlPratica(cand.full_name, av.nome), attachments: [{ filename: nomeArq, content: b64 }] });
        canais.email = ok ? "enviado" : `erro: ${JSON.stringify((rd as { error?: unknown }).error ?? rd).slice(0, 140)}`;
      } else canais.email = cand.email ? "não solicitado" : "sem e-mail";

      if (querWhats && cand.phone) {
        try {
          await chamar("cobranca-whatsapp", { action: "send_text", instance: instadm, number: cand.phone, text: whatsappTextoPratica(cand.full_name) });
          const { ok, rd } = await chamar("cobranca-whatsapp", { action: "send_document", instance: instadm, number: cand.phone, media: b64, fileName: nomeArq, mimetype: "application/octet-stream" });
          canais.whatsapp = ok ? "enviado" : `erro: ${JSON.stringify((rd as { error?: unknown }).error ?? rd).slice(0, 140)}`;
        } catch (e) { canais.whatsapp = "erro: " + String(e).slice(0, 140); }
      } else canais.whatsapp = querWhats ? "sem telefone" : "não solicitado";

      await rh.from("talents_aval_convites").update({ canal_email: canais.email === "enviado", canal_whatsapp: canais.whatsapp === "enviado" }).eq("id", conv.id);
      return J({ ok: true, tipo: "pratica", convite_id: conv.id, remetente, arquivo: nomeArq, canais });
    }

    // ---------- OBJETIVA, ESCRITA e PERSONALIDADE: link ----------
    const { data: conv, error: convErr } = await rh.from("talents_aval_convites")
      .insert({ avaliacao_id, candidate_id, enviado_por: enviadoPor }).select("token, expira_em").single();
    if (convErr || !conv) return J({ error: convErr?.message || "Falha ao criar convite." }, 500);
    const link = `${origin}/avaliacao/${conv.token}`;

    const assunto = ehPers ? `${av.nome} — Young Empreendimentos` : `Avaliação: ${av.nome} — Young Empreendimentos`;
    const htmlMail = ehPers ? emailHtmlPersonalidade(cand.full_name, av.nome, link) : emailHtml(cand.full_name, av.nome, link, av.duracao_min, ehEscrita);
    const wtext = ehPers ? whatsappTextoPersonalidade(cand.full_name, av.nome, link)
      : ehEscrita ? whatsappTextoEscrita(cand.full_name, av.nome, link, av.duracao_min)
      : whatsappTexto(cand.full_name, av.nome, link);

    if (querEmail && cand.email) {
      const { ok, rd } = await chamar("enviar-email", { to: cand.email, from: remetente, subject: assunto, html: htmlMail });
      canais.email = ok ? "enviado" : `erro: ${JSON.stringify((rd as { error?: unknown }).error ?? rd).slice(0, 140)}`;
    } else canais.email = cand.email ? "não solicitado" : "sem e-mail";

    if (querWhats && cand.phone) {
      const { ok, rd } = await chamar("cobranca-whatsapp", { action: "send_text", instance: instadm, number: cand.phone, text: wtext });
      canais.whatsapp = ok ? "enviado" : `erro: ${JSON.stringify((rd as { error?: unknown }).error ?? rd).slice(0, 140)}`;
    } else canais.whatsapp = querWhats ? "sem telefone" : "não solicitado";

    await rh.from("talents_aval_convites").update({ canal_email: canais.email === "enviado", canal_whatsapp: canais.whatsapp === "enviado" }).eq("token", conv.token);
    return J({ ok: true, tipo: av.tipo, token: conv.token, link, expira_em: conv.expira_em, remetente, canais });
  } catch (e) {
    return J({ error: String(e) }, 500);
  }
});
