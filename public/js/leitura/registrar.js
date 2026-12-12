// Formulário de topo "Registrar leitura" (página atual ou porcentagem).
import { guardaPendente } from "./cache.js";
import { lidasDoLivro, livroPor, paginasPorDia, ritmoMinPag } from "./dados.js";
import { D, S, anunciar, renderizar } from "./estado.js";
import { chamar, falhaGravacao, fimGravacao, inicioGravacao } from "./sync.js";
import { pag } from "./ui.js";
import { $, h } from "../lib/dom.js";
import { mostrarErro } from "../lib/erro.js";

export function atualizaLivrosForm() {
  const sel = $("novo").elements.livro;
  // TODOS os livros entram na lista suspensa (os já lidos por último, para releitura/ajuste).
  const ordem = ["Lendo", "Quero ler", "Lido"];
  const rank = (l) => { const i = ordem.indexOf(l.status); return i < 0 ? 9 : i; };
  const ordenados = [...D.livros].sort((a, b) => rank(a) - rank(b) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  const assinatura = ordenados.map((l) => l.id + "|" + l.titulo + "|" + l.status).join("||");
  if (sel.dataset.l === assinatura) return;
  const atual = sel.value;
  sel.replaceChildren(...ordenados.map((l) => h("option", { value: l.id }, l.titulo)));
  if (ordenados.some((l) => l.id === atual)) sel.value = atual;
  sel.dataset.l = assinatura;
}
export function defineModo(m) {
  S.modo = m;
  const el = $("novo").elements.valor, pct = m === "pct";
  el.placeholder = el.ariaLabel = pct ? "% do livro lida" : "Página em que parou";
  el.setAttribute("aria-label", el.placeholder);
  el.max = pct ? 100 : 10000; el.step = pct ? "any" : 1; el.min = pct ? 0.1 : 1; el.inputMode = pct ? "decimal" : "numeric";
  $("modo").querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === m)));
  estima();
}
function calcLeitura() {
  const f = $("novo").elements, l = livroPor(f.livro.value), v = Number(String(f.valor.value).replace(",", "."));
  if (!l || !(v > 0)) return null;
  const antes = Math.min(l.paginas, lidasDoLivro(l));
  const atual = S.modo === "pct" ? Math.round((v / 100) * l.paginas) : Math.round(v);
  return { l, antes, atual, lidas: atual - antes, v };
}
export function estima() {
  const f = $("novo").elements, el = $("estima"), c = calcLeitura();
  el.hidden = !c;
  if (el.hidden) return;
  const ate = `${pag(c.atual)} de ${c.l.paginas} (${Math.round((c.atual / c.l.paginas) * 100)}%)`;
  if (c.atual > c.l.paginas) el.textContent = `Este livro tem ${pag(c.l.paginas)}.`;
  else if (c.lidas <= 0) el.textContent = c.l.status === "Lido"
    ? `Este livro consta como lido (${pag(c.l.paginas)} páginas). Para voltar a registrar nele, mude o status para “Lendo” na aba Livros.`
    : `Você já estava na página ${c.antes}. Informe um ponto depois dela.`;
  else {
    el.textContent = `Estava na página ${c.antes} → vai para ${ate}: +${pag(c.lidas)} lidas.` +
      (f.minutos.value === "" ? ` Estimativa: ~${Math.max(1, Math.round(c.lidas * ritmoMinPag()))} min (deixe Minutos em branco para usar).` : "");
  }
}
export async function registrar(ev) {
  ev.preventDefault();
  if (!S.temDados) return;
  const f = ev.target.elements;
  const livro = f.livro.value, c = calcLeitura(), paginas = c ? c.lidas : 0, minutos = Number(f.minutos.value) || 0, data = f.data.value;
  if (!livro) return mostrarErro("Escolha um livro (ou adicione um na aba Livros).");
  if (!c) return mostrarErro(S.modo === "pct" ? "Informe a porcentagem do livro em que você parou." : "Informe a página em que você parou.");
  if (S.modo === "pct" && c.v > 100) return mostrarErro("A porcentagem não pode passar de 100%.");
  if (c.atual > c.l.paginas) return mostrarErro(`Este livro tem ${pag(c.l.paginas)}. Informe um ponto até lá.`);
  if (!(paginas > 0)) return mostrarErro(c.l.status === "Lido"
    ? `Este livro está marcado como “Lido”. Mude o status para “Lendo” na aba Livros para voltar a registrar leitura nele.`
    : `Você já estava na página ${c.antes}. Informe um ponto depois dela.`);
  if (!data) return mostrarErro("Informe a data da leitura.");
  // para a celebração da meta diária: quantas páginas já tinham sido lidas hoje ANTES deste registro
  const antesHoje = (paginasPorDia()[D.hoje] || 0);
  const metaDia = D.metas.dia || 0;
  const tmp = { id: "tmp:" + ++S.seqTmp, livro, data, paginas, minutos };
  const valores = { valor: f.valor.value, minutos: f.minutos.value };
  inicioGravacao(); D.sessoes = [...D.sessoes, tmp];
  f.valor.value = ""; f.minutos.value = ""; estima(); renderizar();
  try {
    const d = await chamar("/api/sessao", { livro, paginas, minutos, data }, "POST");
    S.recarregar = true;
    window.registrarMarco?.("leitura");
    // celebração leve quando o registro cruza a meta diária + anúncio para leitores de tela
    const depoisHoje = antesHoje + paginas;
    const cruzouMeta = metaDia > 0 && antesHoje < metaDia && depoisHoje >= metaDia;
    if (cruzouMeta) {
      const chave = "leitura_celeb_" + D.hoje;
      let jaCelebrado = false;
      try { jaCelebrado = sessionStorage.getItem(chave) === "1"; sessionStorage.setItem(chave, "1"); } catch {}
      if (!jaCelebrado) {
        try { navigator.vibrate?.([80, 40, 140]); } catch {}
        anunciar(`🔥 Meta diária batida! ${antesHoje} → ${depoisHoje} páginas hoje.`, 3600);
      } else {
        anunciar(`Leitura registrada: +${paginas} página(s) em ${c.l.titulo}.`, 3000);
      }
    } else {
      anunciar(`Leitura registrada: +${paginas} página(s) em ${c.l.titulo}.`, 3000);
    }
    if (d.statusPendente) guardaPendente(livro, d.statusPendente);
    if (d.statusErro) mostrarErro("Leitura registrada, mas o status do livro não foi atualizado: " + d.statusErro + (d.statusPendente ? ". Vou tentar de novo." : ". Confira em Livros."));

    // Fecha o formulário depois de salvar (ele costumava ficar aberto ocupando espaço)
    S.registroAberto = false;
    document.getElementById("reg-abrir")?.setAttribute("aria-expanded", "false");
    $("novo").hidden = true;
  } catch (e) {
    D.sessoes = D.sessoes.filter((s) => s.id !== tmp.id);
    if (!e.login) {
      if (!f.valor.value && !f.minutos.value) { f.valor.value = valores.valor; f.minutos.value = valores.minutos; estima(); }
      falhaGravacao("registrar a leitura", e);
    }
  } finally { fimGravacao(); }
}
