// Formulário de registro/edição de saídas de pedal (usado na aba Hoje).
import { R } from "./config.js";
import { D, S, renderizar } from "./estado.js";
import { chamar, op } from "./sync.js";
import { hojeBR } from "../lib/datas.js";
import { parseDuracao } from "./formato.js";
import { $, confirmar } from "../lib/dom.js";

const val = (id) => $(id)?.value ?? "";

// Preenche o formulário a partir de uma saída (modo edição)
export function editarSaida(t) {
  S.editId = t.id;
  const f = $("form-pedal");
  if (!f) return;
  $('f-pedal-data').value = t.data || "";
  $('f-pedal-tipo').value = t.tipo || "Estrada";
  $('f-pedal-dist').value = t.distancia ?? "";
  $('f-pedal-dur').value = t.duracao ?? "";
  $('f-pedal-fc').value = t.fc ?? "";
  $('f-pedal-cad').value = t.cadencia ?? "";
  $('f-pedal-elev').value = t.elevacao ?? "";
  $('f-pedal-bike').value = t.bike || "";
  $('f-pedal-perc').value = t.percepcao || "";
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
  renderizar();
}

// Chama o endpoint (criar ou editar) e aplica o resultado em D.saidas
export async function salvarSaida(ev) {
  ev?.preventDefault();
  const body = {
    data: val("f-pedal-data"),
    tipo: val("f-pedal-tipo"),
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
  cancelarEdicaoSaida();
  avisoPedal("");
}

// Apaga uma saída (confirmação antes)
export async function apagarSaida(id) {
  const t = D.saidas.find((s) => s.id === id); if (!t) return;
  if (!await confirmar(`Apagar a saída de ${t.data} (${Math.round(Number(t.distancia) || 0)} km)?`)) return;
  await op(async () => {
    await chamar(R + "?id=" + encodeURIComponent(id), null, "DELETE");
    D.saidas = D.saidas.filter((s) => s.id !== id);
  });
  if (S.editId === id) cancelarEdicaoSaida();
}

// Aviso discreto no próprio formulário (usa a faixa #f-pedal-msg, vazia esconde)
export function avisoPedal(texto) {
  const m = $("f-pedal-msg");
  if (!m) return;
  m.textContent = texto;
  m.hidden = !texto;
}

// Liga os eventos do formulário (chamado uma vez no boot do main.js)
export function iniciarFormPedal() {
  const form = $("form-pedal"); if (!form) return;
  form.addEventListener("submit", salvarSaida);
  const cancel = $("btn-cancel-pedal"); if (cancel) cancel.onclick = cancelarEdicaoSaida;
  const dataCampo = $("f-pedal-data");
  if (dataCampo && !dataCampo.value) dataCampo.value = hojeBR();
  // Atualiza o rótulo de data relativa enquanto escolhe
  dataCampo?.addEventListener("change", () => { renderizar(); });
}
