// Formulário de registro/edição de saídas de pedal (usado na aba Hoje).
import { R, SENSACOES } from "./config.js";
import { D, S, anunciar, renderizar } from "./estado.js";
import { chamar, op } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { km1, km2, parseDuracao } from "./formato.js";
import { oferecerDesfazer } from "../lib/desfazer.js";
import { $, confirmar } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";
import { hm } from "../lib/formato.js";

const val = (id) => $(id)?.value ?? "";

function mostrarSensacao() {
  const hint = $("f-pedal-perc-hint");
  if (hint) hint.textContent = SENSACOES[val("f-pedal-perc")] || "Escala de 1 (muito leve) a 10 (esforço máximo)";
}

// Preenche o formulário a partir de uma saída (modo edição)
export function editarSaida(t) {
  S.editId = t.id;
  const f = $("form-pedal");
  if (!f) return;
  $('f-pedal-data').value = t.data || "";
  $('f-pedal-dist').value = t.distancia ?? "";
  $('f-pedal-dur').value = t.duracao ?? "";
  $('f-pedal-fc').value = t.fc ?? "";
  $('f-pedal-cad').value = t.cadencia ?? "";
  $('f-pedal-elev').value = t.elevacao ?? "";
  $('f-pedal-bike').value = t.bike || "";
  $('f-pedal-perc').value = t.percepcao || "";
  mostrarSensacao();
  $('f-pedal-notas').value = t.notas || "";
  const btn = $("btn-salvar-pedal"); if (btn) btn.textContent = "Salvar alterações";
  const cancel = $("btn-cancel-pedal"); if (cancel) cancel.hidden = false;
  try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch {}
  setTimeout(() => $('f-pedal-dist')?.focus(), 80);
}

export function cancelarEdicaoSaida() {
  S.editId = null;
  const btn = $("btn-salvar-pedal"); if (btn) btn.textContent = "Salvar saída";
  const cancel = $("btn-cancel-pedal"); if (cancel) cancel.hidden = true;
  const f = $("form-pedal"); if (f) f.reset();
  mostrarSensacao();
  renderizar();
}

// Chama o endpoint (criar ou editar) e aplica o resultado em D.saidas
async function salvarSaida(ev) {
  ev?.preventDefault();
  const body = {
    data: val("f-pedal-data"),
    distancia: Number(val("f-pedal-dist")),
    duracao: parseDuracao(val("f-pedal-dur")),
    fc: val("f-pedal-fc") === "" ? null : Number(val("f-pedal-fc")),
    cadencia: val("f-pedal-cad") === "" ? null : Number(val("f-pedal-cad")),
    elevacao: val("f-pedal-elev") === "" ? null : Number(val("f-pedal-elev")),
    bike: val("f-pedal-bike").trim(),
    percepcao: val("f-pedal-perc"),
    notas: val("f-pedal-notas").trim(),
  };
  if (!body.data) return avisoPedal("Informe a data da saída.");
  if (!(body.distancia > 0)) return avisoPedal("Informe a distância em km (maior que zero).");
  if (body.duracao === null || body.duracao < 1) return avisoPedal("Duração inválida — use 90, 1h30 ou 1h30min.");
  if (body.fc !== null && !(body.fc > 0 && body.fc <= 300)) return avisoPedal("FC média entre 1 e 300 bpm.");
  if (body.cadencia !== null && !(body.cadencia > 0 && body.cadencia <= 300)) return avisoPedal("Cadência entre 1 e 300 rpm.");
  if (body.elevacao !== null && body.elevacao < 0) return avisoPedal("Elevação não pode ser negativa.");

  const criando = !S.editId;
  const recAntes = melhoresRegistros();
  const ok = await op(async () => {
    if (S.editId) {
      const r = await chamar(R, { id: S.editId, ...body }, "PATCH");
      const i = D.saidas.findIndex((s) => s.id === S.editId);
      if (r.saida && i >= 0) D.saidas[i] = r.saida;
      else if (i >= 0) Object.assign(D.saidas[i], body);
    } else {
      const r = await chamar(R, body, "POST");
      if (r.saida) D.saidas.unshift(r.saida);
    }
  });
  if (!ok) return;
  if (criando) {
    const km = Number(body.distancia) || 0;
    const vel = body.duracao > 0 ? km / (body.duracao / 60) : null;
    const prs = [];
    if (km > (recAntes.maxKm || 0)) prs.push(`🏆 Novo recorde de distância: ${km1(km)} km!`);
    else if (vel != null && km >= 10 && vel > (recAntes.maxVel || 0)) prs.push(`🏆 Nova melhor velocidade média: ${km2(vel)} km/h!`);
    anunciar(prs.length ? `${prs.join(" ")} Saída registrada.` : `Saída registrada: ${km1(km)} km em ${hm(body.duracao)}.`);
  } else {
    anunciar(`Alterações salvas na saída de ${body.data}.`);
  }
  cancelarEdicaoSaida();
  avisoPedal("");
}

// Records atuais no histórico (usado para detectar marcas pessoais ao registrar uma nova saída).
function melhoresRegistros() {
  let maxKm = 0, maxVel = 0;
  for (const s of D.saidas) {
    const d = Number(s.distancia) || 0;
    if (d > maxKm) maxKm = d;
    const dur = Number(s.duracao) || 0;
    if (dur > 0 && d >= 10) { const v = d / (dur / 60); if (v > maxVel) maxVel = v; }
  }
  return { maxKm, maxVel };
}

// Apaga uma saída (confirmação antes; permite desfazer por alguns segundos)
export async function apagarSaida(id) {
  const t = D.saidas.find((s) => s.id === id); if (!t) return;
  if (!await confirmar(`Apagar a saída de ${t.data} (${Math.round(Number(t.distancia) || 0)} km)?`)) return;
  const copia = { ...t };
  const ok = await op(async () => {
    await chamar(R + "?id=" + encodeURIComponent(id), null, "DELETE");
    D.saidas = D.saidas.filter((s) => s.id !== id);
  });
  if (!ok) return;
  if (S.editId === id) cancelarEdicaoSaida();
  anunciar(`Saída de ${copia.data} (${km1(copia.distancia)} km) apagada.`);
  oferecerDesfazer("Saída apagada.", async () => {
    try {
      const r = await chamar(R, {
        data: copia.data, distancia: copia.distancia, duracao: copia.duracao,
        fc: copia.fc ?? null, cadencia: copia.cadencia ?? null, elevacao: copia.elevacao ?? null,
        bike: copia.bike || "", percepcao: copia.percepcao || "", notas: copia.notas || "",
      }, "POST");
      D.saidas.push(r.saida || { ...copia, id: "tmp:" + ++S.seqTmp });
      S.recarregar = true; renderizar();
      anunciar(`Saída restaurada (${km1(copia.distancia)} km).`);
    } catch (e) { if (!e.login) mostrarErro(e); }
  }, 20000);
}

// Aviso discreto no próprio formulário (usa a faixa #f-pedal-msg, vazia esconde); anuncia para leitores de tela
function avisoPedal(texto) {
  const m = $("f-pedal-msg");
  if (!m) return;
  m.textContent = texto;
  m.hidden = !texto;
  if (texto) anunciar(texto);
}

// Liga os eventos do formulário (chamado uma vez no boot do main.js)
export function iniciarFormPedal() {
  const form = $("form-pedal"); if (!form) return;
  form.addEventListener("submit", salvarSaida);
  $("f-pedal-perc")?.addEventListener("change", mostrarSensacao);
  $("f-pedal-perc-guia")?.replaceChildren(...Object.values(SENSACOES).map((t) => Object.assign(document.createElement("li"), { textContent: t })));
  const cancel = $("btn-cancel-pedal"); if (cancel) cancel.onclick = cancelarEdicaoSaida;
  const dataCampo = $("f-pedal-data");
  if (dataCampo && !dataCampo.value) dataCampo.value = hojeBR();
  // Atualiza o rótulo de data relativa enquanto escolhe
  dataCampo?.addEventListener("change", () => { renderizar(); });
}
