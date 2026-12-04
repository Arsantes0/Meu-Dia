// Aba Ajustes: metas, exceções por dia da semana e sincronização da configuração.
import { chamar } from "./api.js";
import { aviso } from "./aviso.js";
import { CATS, COR, METAS_PADRAO, NOMES_DIA, PROD } from "./config.js";
import { S, renderizar } from "./estado.js";
import { fmt } from "./formato.js";
import { ls } from "./ls.js";
import { cfgPayload } from "./metas.js";
import { $ } from "../lib/dom.js";

export function aplicarConfig(c) {
  if (!c) return;
  S.metas = { ...METAS_PADRAO, ...c.metas }; S.diasMeta = c.dias || {}; S.tol = c.tol || 0; S.freq = c.freq || {}; const dia = c.leitura?.dia || c.pag; if (dia > 0) { S.metaPag = dia; ls.set("tempo_metapag", S.metaPag); }
  ls.set("tempo_metas", S.metas); ls.set("tempo_dias", S.diasMeta); ls.set("tempo_tol", S.tol); ls.set("tempo_freq", S.freq); montarAjustes();
}
// Texto de apoio de cada meta e visibilidade das exceções por dia (não se aplicam a metas semanais)
export function textoMeta(i) {
  const c = CATS[i], m = Number($("m" + i).value) || 0, f = c === "Tela" ? 0 : Number($("f" + i)?.value) || 0;
  $("mf" + i).textContent = m > 0 ? (f ? `mín. ${fmt(m)} por vez · ${f}× por semana` : fmt(m) + " por dia") : "—";
  const dc = $("dc" + i); if (dc) dc.hidden = f > 0;
}
export function montarAjustes() {
  $("metas").innerHTML = CATS.map((c, i) => {
    const prod = c !== "Tela";
    const sel = prod ? `<select id="f${i}" class="u-mb6" aria-label="${c}: tipo de meta">${[0, 1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}"${(S.freq[c] || 0) === n ? " selected" : ""}>${n ? n + "× por semana" : "Meta por dia"}</option>`).join("")}</select>` : "";
    return `<div class="meta-c"><label for="m${i}"><i class="dot" data-bg="${COR[c]}"></i>${prod ? c : "Tela (limite máx.)"}</label>${sel}<input id="m${i}" type="number" min="1" value="${S.metas[c]}"><div class="mut meta-f" id="mf${i}"></div></div>`;
  }).join("");
  $("dias").innerHTML = PROD.map((c, i) => `<div class="dias-c" id="dc${i}"${(S.freq[c] || 0) > 0 ? " hidden" : ""}><div class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</div><div class="dias-l">` +
    [0, 1, 2, 3, 4, 5, 6].map((w) => { const v = S.diasMeta[c]?.[w]; return `<label class="dia-cel${v === 0 ? " folga" : ""}"><span class="mut">${["D", "S", "T", "Q", "Q", "S", "S"][w]}</span><input id="d${i}_${w}" type="number" min="0" placeholder="${S.metas[c]}" aria-label="${c}, ${NOMES_DIA[w]}" value="${v == null ? "" : v}"></label>`; }).join("") + `</div></div>`).join("") +
    `<div class="dias-leg mut"><span><i class="dot pr"></i>número = meta própria</span><span><i class="dot vz"></i>vazio = usa a meta</span><span><i class="dot fo"></i>0 = folga</span></div>`;
  $("tol").value = String(S.tol);
  CATS.forEach((_, i) => textoMeta(i));
}
export async function salvarMetas() {
  CATS.forEach((c, i) => { S.metas[c] = Math.max(1, Number($("m" + i).value) || METAS_PADRAO[c]); });
  PROD.forEach((c, i) => { S.diasMeta[c] = [0, 1, 2, 3, 4, 5, 6].map((w) => { const v = $(`d${i}_${w}`).value; return v === "" ? null : Math.max(0, Number(v) || 0); }); });
  S.tol = Number($("tol").value) || 0;
  PROD.forEach((c, i) => { S.freq[c] = Math.min(6, Math.max(0, Math.round(Number($("f" + i).value) || 0))); });
  ls.set("tempo_metas", S.metas); ls.set("tempo_dias", S.diasMeta); ls.set("tempo_tol", S.tol); ls.set("tempo_freq", S.freq); renderizar();
  try { await chamar("/api/config", cfgPayload(), "PUT"); aviso("Metas salvas e sincronizadas ✅", true); }
  catch (e) { if (!e.login) aviso("Salvas só neste aparelho: " + e.message, false); }
}
