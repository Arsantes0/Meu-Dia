// Aba Hoje: metas do dia, saldo da semana, sugestão e últimos registros.
import { CATS, COR, ESTADO, PROD } from "../config.js";
import { ehTmp, semNome, soma } from "../dados.js";
import { addDias, dsem, maxD, rotulo } from "../datas.js";
import { S, renderizar } from "../estado.js";
import { fmt } from "../formato.js";
import { ehLivre, ehSem, estadoDia, metaDia, minLivre, naoCabeNaSemana, saldoTela, seqInfo, vezesSem, vz } from "../metas.js";
import { curto, pilula, pilulaTela } from "../ui.js";
import { esc, $ } from "../../lib/dom.js";
import { contarRepetidos } from "../registros.js";
import { blocoImpulso } from "../impulso.js";
import { ls } from "../../lib/ls.js";

export function alternaLista() { S.listaCompleta = !S.listaCompleta; renderizar(); }

// Filtro por categoria dos "últimos registros" ("" = todos). Persistido neste aparelho:
// sobrevive a recarregamentos e fica fora do Notion de propósito.
const FILTRO_LS = "tempo_filtro_cat";
let filtroCat = "";
try { filtroCat = ls.get(FILTRO_LS, "") || ""; } catch {}
export function setFiltroCat(c) { filtroCat = c || ""; try { ls.set(FILTRO_LS, filtroCat); } catch {} renderizar(); }


export function renderHoje(mp, hoje, d0, iniAtual) {
  const ini = maxD(iniAtual, d0);
  const cats = PROD.map((c) => {
    const v = mp[hoje]?.[c] || 0, m = metaDia(c, hoje), seq = seqInfo(mp, c, d0, hoje);
    if (ehLivre(c)) { // semana livre: total de minutos na semana, distribuído como quiser
      const alvo = minLivre(c), feitoSem = soma(mp, iniAtual, hoje, c), bateu = feitoSem >= alvo;
      const faltam = Math.max(0, alvo - feitoSem);
      return { c, v, m: 0, k: bateu ? "ok" : naoCabeNaSemana(faltam, hoje) ? "atrasada" : "andamento", seq, livre: { alvo, feitoSem, faltam, bateu } };
    }
    if (ehSem(c)) { // meta semanal: quantas vezes já foram (seg–dom) e se ainda cabe cumprir
      const n = S.freq[c], mn = S.metas[c], bateu = v >= mn, cnt = vezesSem(mp, c, iniAtual, hoje), faltam = Math.max(0, n - cnt);
      const rest = 6 - dsem(hoje) + (bateu ? 0 : 1); // dias que ainda dá para usar (hoje só conta se ainda não bateu)
      return { c, v, m: 0, k: faltam === 0 ? "ok" : faltam > rest ? "atrasada" : "andamento", seq, sem: { n, mn, bateu, cnt, faltam, rest } };
    }
    return { c, v, m, k: estadoDia(v, m, hoje, hoje), seq };
  });
  const comMeta = cats.filter((x) => x.m > 0), emDia = comMeta.filter((x) => x.k === "ok").length;
  const sems = cats.filter((x) => x.sem), semOk = sems.filter((x) => x.k === "ok").length;
  const livres = cats.filter((x) => x.livre), livOk = livres.filter((x) => x.k === "ok").length;
  const alvoDia = comMeta.reduce((s, x) => s + x.m, 0), feitoDia = comMeta.reduce((s, x) => s + Math.min(x.v, x.m), 0);
  const lim = S.metas["Tela"] || 1, vt = mp[hoje]?.["Tela"] || 0, sh = saldoTela(mp, hoje, hoje, hoje), ss = saldoTela(mp, iniAtual, hoje, d0, hoje);
  const telaSem = mp[hoje]?.["Tela"] === undefined; // sem lançamento hoje (diferente de zero)
  const faltaTela = ss.falta ? `${ss.falta} ${ss.falta === 1 ? "dia" : "dias"} sem lançar Tela nesta semana` : "";
  const saldoTxt = (s) => `${fmt(Math.abs(s.saldo))} ${s.saldo >= 0 ? "abaixo" : "acima"} do limite`;
  const telaOk = vt <= lim;

  // cabeçalho compacto: metas em dia + saldo de Tela, barra de progresso e sequência
  const seg = comMeta.filter((x) => x.v > 0).map((x) => `<i data-flex="${Math.min(x.v, x.m)}" data-bg="${COR[x.c]}" title="${x.c}: ${x.v} min"></i>`).join("") + (alvoDia > feitoDia ? `<i data-flex="${alvoDia - feitoDia}"></i>` : "");
  const totSem = sems.length + livres.length, okSem = semOk + livOk;
  const titulo = comMeta.length ? `${emDia} <small>de ${comMeta.length} ${comMeta.length === 1 ? "meta em dia" : "metas em dia"}</small>` + (totSem ? ` <small>· ${okSem}/${totSem} semanais cumpridas</small>` : "")
    : totSem ? `${okSem} <small>de ${totSem} metas semanais cumpridas</small>` : `Folga <small>sem metas hoje</small>`;
  const topo = `<div class="dia-topo"><div class="dia-metas">${titulo}</div>${telaSem ? `<span class="mut">Tela: sem registro hoje</span>` : pilulaTela(sh.saldo >= 0, `Tela: ${saldoTxt(sh)}`)}</div>
    ${comMeta.length ? `<div class="comp" role="img" aria-label="Progresso das metas de hoje: ${Math.round((feitoDia / alvoDia) * 100)}%">${seg}</div>` : ""}
    <div class="seq" title="Dias seguidos batendo a meta (semanas seguidas, nas metas semanais)"><span>Sequência</span>${cats.map((x) => `<span><i class="dot" data-bg="${COR[x.c]}"></i>${curto(x.c)} <b>${x.seq.atual} ${x.seq.un || (x.seq.atual === 1 ? "dia" : "dias")}</b></span>`).join("")}</div>`;

  // Botões rápidos por categoria: Assistir usa episódios (+25/+50); as demais mantêm 15/30/60
  const quick = (i) => {
    const tempos = CATS[i] === "Assistir" ? [25, 50] : [15, 30, 60];
    return `<div class="quick">${tempos.map((n) => `<button class="sec" aria-label="Adicionar ${n} minutos em ${CATS[i]}" data-ac="rapido" data-a="${i},${n}">+${n}</button>`).join("")}</div>`;
  };
  const linhaCat = (c, pct, cor, valor, pill) => `<div class="cat"><div class="cat-topo"><span class="cat-nome"><i class="dot" data-bg="${COR[c]}"></i>${c}</span>${pill}</div>
    <div class="bar" aria-hidden="true"><i data-w="${pct}" data-bg="${cor}"></i></div>
    <div class="cat-pe"><span class="cat-valor">${valor}</span>${quick(CATS.indexOf(c))}</div></div>`;
  const linhaSemanal = (x) => {
    const s = x.sem;
    const pill = x.k === "ok" ? pilula("ok", "Meta da semana cumprida")
      : x.k === "atrasada" ? pilula("atrasada", `Não cabe mais: faltam ${s.faltam}`)
      : pilula("andamento", `Faltam ${s.faltam} ${vz(s.faltam)}${s.faltam >= s.rest ? " · sem folga" : ""}`);
    return linhaCat(x.c, Math.min(100, (s.cnt / s.n) * 100), COR[x.c],
      `${s.cnt} de ${s.n} <span class="mut">${vz(s.n)} na semana · hoje ${fmt(x.v)}${s.bateu ? " ✓" : ` (mín. ${fmt(s.mn)})`}</span>`, pill);
  };
  const linhaLivre = (x) => {
    const l = x.livre;
    const pill = x.k === "ok" ? pilula("ok", "Total da semana atingido")
      : x.k === "atrasada" ? pilula("atrasada", `Não dá mais: faltam ${fmt(l.faltam)}`)
      : pilula("andamento", `Faltam ${fmt(l.faltam)}`);
    return linhaCat(x.c, Math.min(100, (l.feitoSem / l.alvo) * 100), COR[x.c], `${fmt(l.feitoSem)} de ${fmt(l.alvo)} <span class="mut">na semana · distribuição livre</span>`, pill);
  };
  const linhas = cats.map((x) => x.sem ? linhaSemanal(x) : x.livre ? linhaLivre(x) : linhaCat(x.c, x.m ? Math.min(100, (x.v / x.m) * 100) : 0, COR[x.c],
    x.k === "folga" ? `${fmt(x.v)} <span class="mut">· sem meta hoje</span>` : `${fmt(x.v)} <span class="mut">de ${fmt(x.m)}</span>`,
    x.k === "andamento" ? pilula("andamento", `Faltam ${fmt(x.m - x.v)}`) : pilula(x.k))).join("")
    + linhaCat("Tela", Math.min(100, (vt / lim) * 100), telaOk ? COR["Tela"] : "var(--bad)", `${telaSem ? "sem registro" : fmt(vt)} <span class="mut">limite ${fmt(lim)}</span>`,
      telaSem ? `<button class="sec" data-ac="rapido" data-a="${CATS.indexOf("Tela")},0">Usei zero</button>` : pilulaTela(telaOk, telaOk ? "Dentro do limite" : "Acima do limite"))
    + (() => {
        const av = mp[hoje]?.["Assistir"] || 0;
        return `<div class="cat"><div class="cat-topo"><span class="cat-nome"><i class="dot" data-bg="${COR["Assistir"]}"></i>Assistir</span><span class="mut">gasto do banco</span></div>
    <div class="cat-pe"><span class="cat-valor">${fmt(av)} <span class="mut">min hoje</span></span>${quick(CATS.indexOf("Assistir"))}</div></div>`;
      })()
    + (faltaTela ? `<div class="mut">${faltaTela}. Para dia sem uso, lance 0.</div>` : "");

  // saldo da semana e recordes: recolhido (consulta, não rotina)
  const semana = PROD.map((c) => {
    if (ehLivre(c)) {
      const x = cats.find((y) => y.c === c), l = x.livre;
      const restDiasL = Math.max(1, 7 - dsem(hoje)); // dias até domingo, contando hoje
      const ritmoLivre = !l.bateu && restDiasL > 0 ? Math.ceil(l.faltam / restDiasL) : 0;
      const txt = x.k === "ok" ? `${fmt(l.feitoSem)} de ${fmt(l.alvo)} (atingido)` : x.k === "atrasada" ? `Faltam ${fmt(l.faltam)} · não cabe mais` : ritmoLivre ? `Recupera ≈ ${fmt(ritmoLivre)}/dia até domingo · ${fmt(l.feitoSem)} de ${fmt(l.alvo)}` : `Em andamento · ${fmt(l.feitoSem)} de ${fmt(l.alvo)}`;
      return `<div class="row"><span><i class="dot" data-bg="${COR[c]}"></i>${c} <span class="mut">· semana livre: ${fmt(l.alvo)} no total</span></span>${pilula(x.k, txt)}</div>`;
    }
    if (ehSem(c)) {
      const x = cats.find((y) => y.c === c), s = x.sem;
      const txt = x.k === "ok" ? (s.cnt > s.n ? `${s.cnt} ${vz(s.cnt)} (meta ${s.n})` : "Meta cumprida") : x.k === "atrasada" ? `Não cabe mais · ${s.cnt} de ${s.n}` : `Em andamento · ${s.cnt} de ${s.n}`;
      return `<div class="row"><span><i class="dot" data-bg="${COR[c]}"></i>${c} <span class="mut">· ${s.n}× por semana, mín. ${fmt(s.mn)}</span></span>${pilula(x.k, txt)}</div>`;
    }
    let metaSem = 0, metaOntem = 0, feitoOntem = 0, abaixo = 0;
    for (let d = ini; d <= hoje; d = addDias(d, 1)) {
      const m = metaDia(c, d), v = mp[d]?.[c] || 0; metaSem += m;
      if (d < hoje) { metaOntem += m; feitoOntem += v; if (v < m) abaixo++; }
    }
    const saldo = soma(mp, ini, hoje, c) - metaSem;
    const k = metaSem === 0 ? "folga" : saldo >= 0 ? "ok" : feitoOntem - metaOntem < 0 ? "atrasada" : "andamento";
    const restDias = Math.max(1, 7 - dsem(hoje)); // dias até domingo, contando hoje
    const ritmoDia = saldo < 0 ? Math.ceil(-saldo / restDias) : 0;
    const txt = k === "ok" ? (saldo === 0 ? "Meta batida" : `${fmt(saldo)} acima da meta`) : k === "folga" ? "Folga" : `${ESTADO[k].t} · faltam ${fmt(-saldo)} · recupera ≈ ${fmt(ritmoDia)}/dia`;
    return `<div class="row"><span><i class="dot" data-bg="${COR[c]}"></i>${c}${abaixo ? ` <span class="mut">· ${abaixo} dia(s) abaixo da meta</span>` : ""}</span>${pilula(k, txt)}</div>`;
  }).join("") + `<div class="row"><span><i class="dot" data-bg="${COR["Tela"]}"></i>Tela</span>${ss.dias ? pilulaTela(ss.saldo >= 0, saldoTxt(ss)) : `<span class="mut">sem registro</span>`}</div>
    <div class="u-mt6 mut" >Limite de ${fmt(lim)} por dia · ${ss.acima} dia(s) acima na semana · conta só os dias registrados${faltaTela ? ` · ${faltaTela}` : ""}.</div>`;
  const recordes = cats.map((x) => `<span><i class="dot" data-bg="${COR[x.c]}"></i>${curto(x.c)} <b>${x.seq.max} ${x.seq.un || (x.seq.max === 1 ? "dia" : "dias")}</b></span>`).join("");
  $("resumo-dia").innerHTML = `<h2>Hoje</h2>${topo}${blocoImpulso({ cats, mp, hoje, d0, iniAtual })}${linhas}
    <details class="saldo"><summary>Saldo da semana e recordes</summary>
      <div class="saldo-bloco"><div class="u-mt0 sub" >Semana (desde ${rotulo(ini)})</div>${semana}</div>
      <div class="saldo-bloco"><div class="u-mt0 sub" >Maior sequência</div><div class="seq">${recordes}</div></div>
    </details>`;

  // Sugestão de categoria: a mais distante da meta de hoje
  const falta = PROD.map((c) => {
    const l = cats.find((x) => x.c === c)?.livre;
    if (l && !l.bateu) return { c, p: l.feitoSem / l.alvo };
    const s = cats.find((x) => x.c === c)?.sem;
    if (s && !s.bateu && s.faltam > 0 && s.faltam >= s.rest) return { c, p: -1, urg: true }; // meta semanal: só dá se for hoje
    const m = metaDia(c, hoje); return { c, p: m ? (mp[hoje]?.[c] || 0) / m : 1 };
  }).filter((x) => x.p < 1).sort((a, b) => a.p - b.p)[0];
  $("f-sug").innerHTML = falta ? `<span class="mut">${falta.urg ? "Precisa ser hoje (meta semanal):" : "Mais longe da meta hoje:"}</span> <button type="button" class="sec" data-ac="usarCat" data-a="${CATS.indexOf(falta.c)}">${falta.c}</button>` : "";

  // Histórico: 6 mais recentes; "Mostrar mais" abre até 30. Com filtro por categoria
  // (chips no container reservado no HTML), que vale também para a lista estendida.
  const catOK = new Set(S.registros.map((r) => r.categoria));
  const presentes = CATS.filter((c) => catOK.has(c));
  if (filtroCat && !catOK.has(filtroCat)) { filtroCat = ""; try { ls.set(FILTRO_LS, ""); } catch {} } // categoria saiu dos dados
  const elFiltro = $("lista-filtro");
  if (elFiltro) {
    const chip = (rot, val) => `<button type="button" class="chip" aria-pressed="${val === filtroCat ? "true" : "false"}" data-ac="filtrarReg" data-a="${val}">${rot}</button>`;
    const dupN = contarRepetidos();
    const hintDup = dupN ? `<span class="dchip warn" title="${dupN} grupo(s) de registros repetidos no mesmo dia e categoria. Use Unificar registros para juntá-los.">${dupN} repetido(s)</span>` : "";
    elFiltro.innerHTML = hintDup + chip("Todos", "") + presentes.map((c) => chip(c, c)).join("");
  }
  const filtrados = S.registros.filter((r) => !filtroCat || r.categoria === filtroCat).sort((a, b) => b.data.localeCompare(a.data));
  const todos = filtrados.slice(0, 30), rec = S.listaCompleta ? todos : todos.slice(0, 6);
  $("lista").innerHTML = (rec.length ? rec.map((r) => {
    const rot = esc(semNome(r) ? r.categoria : r.nome);
    const acoes = r.externo ? `<span class="mut">${r.origem === "pedal" ? "do Pedal" : "da Leitura"}</span>` : ehTmp(r) || r.salvando ? `<span class="mut">salvando…</span>`
      : `<span class="btns"><button class="sec" aria-label="Editar registro de ${rot}" data-ac="editar" data-a="${r.id}">editar</button><button class="sec" aria-label="Apagar registro de ${rot}" data-ac="apagar" data-a="${r.id}">apagar</button></span>`;
    const quando = r.data === hoje ? "Hoje" : r.data === addDias(hoje, -1) ? "Ontem" : rotulo(r.data);
    return `<div class="reg${r.id === S.editId ? " editando" : ""}"><i class="reg-faixa" data-bg="${COR[r.categoria] || "var(--mute)"}"></i><div class="reg-corpo"><div class="reg-nome">${rot}</div>
      <div class="reg-meta">${quando}${semNome(r) ? "" : " · " + esc(r.categoria)}${r.estimado ? " · estimado pelas páginas" : ""}</div></div><div class="reg-lado"><span class="reg-dur">${r.estimado ? "~" : ""}${fmt(r.minutos)}</span>${acoes}</div></div>`;
  }).join("") : `<div class="mut">${S.registros.length ? "Nenhum registro neste filtro." : "Nenhum registro ainda."}</div>`)
    + (todos.length > 6 ? `<button class="sec mais" data-ac="alternaLista">${S.listaCompleta ? "Mostrar menos" : `Mostrar mais (${todos.length - 6})`}</button>` : "");
}
