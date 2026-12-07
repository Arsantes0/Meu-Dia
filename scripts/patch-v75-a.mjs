// Aplica os patches da leva "UX fino" (v75): tempo/main.js, hooks de marco nos 4 domínios,
// botão compartilhar no tempo.html, checklist injetado nos 6 HTMLs, estilos e bump do SW.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const R = "/workspace/site/Gerente-de-tempo-main/";
const p = (f) => resolve(R, f);
let feitas = 0;

function patch(rel, edits, extrasAppend = null) {
  const path = p(rel);
  let s = readFileSync(path, "utf8");
  for (const [oldS, newS] of edits) {
    const n = s.split(oldS).length - 1;
    if (n !== 1) throw new Error(`${rel}: âncora ${n === 0 ? "ausente" : `múltipla (${n})`}:\n${oldS.slice(0, 90)}`);
    s = s.replace(oldS, newS, 1);
  }
  if (extrasAppend) {
    const [marker, text] = extrasAppend;
    if (marker && !s.includes(marker)) throw new Error(`${rel}: marcador ausente para append`);
    s = s.endsWith("\n") ? s + text + "\n" : s + "\n" + text + "\n";
  }
  writeFileSync(path, s, "utf8");
  feitas++;
  console.log("ok:", rel);
}

/* ---------------- tempo/main.js ---------------- */
patch("public/js/tempo/main.js", [
  [`import { cor, exportarGraficosZip } from "../lib/exportar.js";`,
   `import { cor, exportarGraficosZip, compartilharGraficos } from "../lib/exportar.js";
import { inicioSemana, lerPref, montarTexto, publicarResumo, gravarSnapshot } from "../lib/resumo-semanal.js";`],
  [`      const catQ = PROD.map((c) => ({ tipo: "quad", cor: cor(COR[c]), texto: c }));
      const glifo = { ok: "--ok-ink", atrasada: "--pend-ink", folga: "--mute", andamento: "--mute" };
      const estados = Object.entries(ESTADO).map(([k, v]) => ({ tipo: "glifo", g: v.g, cor: cor(\`var(\${glifo[k]})\`), texto: v.t }));
      const sw = (c) => {
        const ref = document.querySelector("#heat " + c);
        return ref ? cor(getComputedStyle(ref).backgroundColor) : cor("var(--mute)");
      };
      const catHeat = $("heat-cat").selectedOptions[0]?.textContent || "Total";
      const heatMin = $("heat").dataset.modo === "min";
      const defs = [
        { nome: "ultimos-14-dias", sel: "#grafico svg", titulo: "Minutos por dia — últimos 14 dias", unidade: "Unidade: minutos por dia (número sobre a barra = total do dia)",
          legenda: [...catQ, { tipo: "linha", texto: "Meta do dia" }, ...estados], nota: ["Barras empilhadas por categoria; a linha marca a meta do dia.", "Tela fica de fora (não entra no total produtivo)."] },
        { nome: "mapa-de-calor", sel: "#heat svg", titulo: "Mapa de calor — 20 semanas (" + catHeat + ")", unidade: "Cada quadrado = 1 dia, em minutos · colunas = semanas · linhas = S T Q Q S S D",
          legenda: heatMin
            ? [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Poucos minutos" }, { tipo: "quad", cor: sw(".sw2"), texto: "Médio" }, { tipo: "quad", cor: sw(".sw3"), texto: "Muitos minutos" }]
            : [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Abaixo da meta (claro)" }, { tipo: "quad", cor: sw(".sw3"), texto: "Abaixo da meta (escuro)" }, { tipo: "quadPonto", cor: sw(".sw4"), texto: "Em dia" }, { tipo: "quadTrac", texto: "Folga" }],
          nota: [heatMin ? "Sem meta diária (todas semanais): quanto mais escuro, mais minutos no dia, em relação ao melhor dia." : "Quanto mais escuro, mais perto de bater a meta."] },
        { nome: "media-por-dia-da-semana", sel: "#dsem svg", titulo: "Média por dia da semana", unidade: "Unidade: média de minutos por dia (número sobre a barra = total das 3 categorias)",
          legenda: catQ, nota: ["Média calculada desde o início do histórico carregado."] },
      ];`,
   `      const defs = graficoDefs();`],
  [`  cronIniciar: () => cronIniciar(),`,
   `  cronIniciar: () => cronIniciar(),
  compartilharGraficos: async (el) => {
    const m = $("exp-msg");
    const dica = (t, tipo) => {
      if (!m) return;
      m.textContent = t;
      m.hidden = !t;
      m.classList.toggle("erro", tipo === "err");
      m.classList.toggle("mut", tipo !== "err");
    };
    el.disabled = true;
    dica("Preparando imagens…");
    try {
      const lista = await montarListaGraficos(graficoDefs());
      const r = await compartilharGraficos(lista, \`graficos-\${hojeStr()}\`);
      if (r.compartilhado) dica("Compartilhamento aberto ✅");
      else if (r.fallback) dica(\`Seu navegador não abriu o compartilhamento; baixei o pacote (.zip) com \${r.arquivos} arquivo(s).\`);
      else dica(\`Erro ao compartilhar: \${r.erro || "não foi possível"}\`);
    } catch (e) {
      dica("Falha ao compartilhar: " + e.message, "err");
    } finally {
      el.disabled = false;
    }
  },`],
], [null, `
// ----- gráficos das análises: definição compartilhada entre exportar e compartilhar -----
function graficoDefs() {
  const catQ = PROD.map((c) => ({ tipo: "quad", cor: cor(COR[c]), texto: c }));
  const glifo = { ok: "--ok-ink", atrasada: "--pend-ink", folga: "--mute", andamento: "--mute" };
  const estados = Object.entries(ESTADO).map(([k, v]) => ({ tipo: "glifo", g: v.g, cor: cor(\`var(\${glifo[k]})\`), texto: v.t }));
  const sw = (c) => {
    const ref = document.querySelector("#heat " + c);
    return ref ? cor(getComputedStyle(ref).backgroundColor) : cor("var(--mute)");
  };
  const catHeat = $("heat-cat").selectedOptions[0]?.textContent || "Total";
  const heatMin = $("heat").dataset.modo === "min";
  return [
    { nome: "ultimos-14-dias", sel: "#grafico svg", titulo: "Minutos por dia — últimos 14 dias", unidade: "Unidade: minutos por dia (número sobre a barra = total do dia)",
      legenda: [...catQ, { tipo: "linha", texto: "Meta do dia" }, ...estados], nota: ["Barras empilhadas por categoria; a linha marca a meta do dia.", "Tela fica de fora (não entra no total produtivo)."] },
    { nome: "mapa-de-calor", sel: "#heat svg", titulo: "Mapa de calor — 20 semanas (" + catHeat + ")", unidade: "Cada quadrado = 1 dia, em minutos · colunas = semanas · linhas = S T Q Q S S D",
      legenda: heatMin
        ? [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Poucos minutos" }, { tipo: "quad", cor: sw(".sw2"), texto: "Médio" }, { tipo: "quad", cor: sw(".sw3"), texto: "Muitos minutos" }]
        : [{ tipo: "quad", cor: sw(".sw0"), texto: "Sem registro" }, { tipo: "quad", cor: sw(".sw1"), texto: "Abaixo da meta (claro)" }, { tipo: "quad", cor: sw(".sw3"), texto: "Abaixo da meta (escuro)" }, { tipo: "quadPonto", cor: sw(".sw4"), texto: "Em dia" }, { tipo: "quadTrac", texto: "Folga" }],
      nota: [heatMin ? "Sem meta diária (todas semanais): quanto mais escuro, mais minutos no dia, em relação ao melhor dia." : "Quanto mais escuro, mais perto de bater a meta."] },
    { nome: "media-por-dia-da-semana", sel: "#dsem svg", titulo: "Média por dia da semana", unidade: "Unidade: média de minutos por dia (número sobre a barra = total das 3 categorias)",
      legenda: catQ, nota: ["Média calculada desde o início do histórico carregado."] },
  ];
}
async function montarListaGraficos(defs) {
  const lista = defs.map((d) => ({ ...d, svg: document.querySelector(d.sel) })).filter((g) => g.svg);
  if (!lista.length) throw new Error("Nenhum gráfico encontrado na tela.");
  return lista;
}
// ----- resumo semanal opcional: mantém o item agendado atualizado quando esta página sincroniza -----
(function () {
  if (!lerPref()) return;
  async function atualizar() {
    try {
      const r = montarTexto({ hoje: hojeStr() }, { registros: S.registros || [], leitura: S.leitura });
      gravarSnapshot({ ...r, semana: inicioSemana(hojeStr()), atualizadoEm: Date.now() });
      await publicarResumo(r.corpo);
    } catch {}
  }
  document.addEventListener("tempo:dados", atualizar);
})();
`]);

/* ---------------- ganchos de marco (4 domínios) ---------------- */
patch("public/js/tarefas/acoes.js", [[
  `    anterior.set(id, r.anterior); troca(id, r.tarefa);`,
  `    anterior.set(id, r.anterior); troca(id, r.tarefa); window.registrarMarco?.("tarefas");`]]);

patch("public/js/tempo/registros.js", [[
  `    S.registros = S.registros.map((r) => (r.id === tmp.id ? d.registro : r)); salvaCache();`,
  `    S.registros = S.registros.map((r) => (r.id === tmp.id ? d.registro : r)); salvaCache(); window.registrarMarco?.("tempo");`]]);

patch("public/js/leitura/registrar.js", [[
  `    const d = await chamar("/api/sessao", { livro, paginas, minutos, data }, "POST");
    S.recarregar = true;`,
  `    const d = await chamar("/api/sessao", { livro, paginas, minutos, data }, "POST");
    S.recarregar = true;
    window.registrarMarco?.("leitura");`]]);

patch("public/js/estudo/acoes.js", [[
  `  trocaAssunto(r.assunto); S.recarregar = true;
  if (r.aviso)`,
  `  trocaAssunto(r.assunto); S.recarregar = true;
  window.registrarMarco?.("estudo");
  if (r.aviso)`]]);

/* ---------------- tempo.html: botão compartilhar + texto ---------------- */
patch("public/tempo.html", [
  [`<button class="sec" data-ac="exportarGraficos">Exportar gráficos (.zip)</button>`,
   `<button class="sec" data-ac="exportarGraficos">Exportar gráficos (.zip)</button>
    <button class="sec" data-ac="compartilharGraficos">Compartilhar</button>`],
  [`<div class="mut u-mb8">Baixa os gráficos desta aba (últimos 14 dias, mapa de calor e média por dia da semana) em SVG e PNG, num arquivo .zip.</div>`,
   `<div class="mut u-mb8">Baixa os gráficos desta aba (últimos 14 dias, mapa de calor e média por dia da semana) em SVG e PNG, num arquivo .zip. Ou compartilhe direto pelo botão Compartilhar.</div>`],
]);

console.log(`\nPatches principais aplicados: ${feitas} arquivos.`);
