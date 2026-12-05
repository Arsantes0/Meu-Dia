// Lembretes: regras puras (sem DOM), para poderem ser testadas.
// Um lembrete: { id, ativo, hora: "HH:MM", texto, dias: "todos" | "semana" (seg–sex), url }

export const LEMBRETES_PADRAO = [
  { id: "dia", ativo: false, hora: "09:00", texto: "Olhar o seu dia com calma", dias: "todos", url: "/tarefas" },
  { id: "tempo", ativo: false, hora: "21:00", texto: "Registrar o tempo do dia", dias: "todos", url: "/tempo" },
];

const dois = (n) => String(n).padStart(2, "0");
export const horaValida = (h) => typeof h === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
export const dataLocal = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
const minutosDoDia = (d) => d.getHours() * 60 + d.getMinutes();
const minutosDe = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

// limpa o que veio do localStorage (nunca confia no formato)
export function normaliza(lista) {
  if (!Array.isArray(lista)) return LEMBRETES_PADRAO.map((l) => ({ ...l }));
  const vistos = new Set(), out = [];
  for (const l of lista.slice(0, 12)) {
    if (!l || typeof l !== "object") continue;
    const id = typeof l.id === "string" && /^[\w-]{1,40}$/.test(l.id) && !vistos.has(l.id) ? l.id : "l" + Math.random().toString(36).slice(2, 8);
    vistos.add(id);
    out.push({
      id, ativo: !!l.ativo, hora: horaValida(l.hora) ? l.hora : "09:00",
      texto: typeof l.texto === "string" ? l.texto.trim().slice(0, 80) : "",
      dias: l.dias === "semana" ? "semana" : "todos",
      url: typeof l.url === "string" && /^\/[a-z]*$/.test(l.url) ? l.url : "/tarefas",
    });
  }
  return out;
}

export const aplicaNoDia = (l, d) => l.dias !== "semana" || (d.getDay() >= 1 && d.getDay() <= 5);

// Lembretes que já passaram da hora hoje e ainda não foram mostrados hoje.
// feitos = { [id]: "AAAA-MM-DD" }. atrasoMin = quanto tempo faz que deu a hora.
export function devidos(lista, agora, feitos) {
  const hoje = dataLocal(agora), m = minutosDoDia(agora);
  return lista
    .filter((l) => l.ativo && horaValida(l.hora) && aplicaNoDia(l, agora) && minutosDe(l.hora) <= m && (feitos || {})[l.id] !== hoje)
    .map((l) => ({ l, atrasoMin: m - minutosDe(l.hora) }));
}

// ---------- arquivo de agenda (.ics) ----------
const esc = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// linhas do .ics não passam de 75 bytes: o excedente vai na linha seguinte, começando com um espaço
function dobra(linha) {
  const enc = new TextEncoder(), dec = new TextDecoder(), b = enc.encode(linha);
  if (b.length <= 75) return linha;
  const partes = []; let ini = 0, lim = 75;
  while (ini < b.length) {
    let fim = Math.min(ini + lim, b.length);
    while (fim < b.length && (b[fim] & 0xc0) === 0x80) fim--; // não corta no meio de uma letra acentuada
    partes.push(dec.decode(b.slice(ini, fim))); ini = fim; lim = 74;
  }
  return partes.join("\r\n ");
}
const carimbo = (d) => `${d.getUTCFullYear()}${dois(d.getUTCMonth() + 1)}${dois(d.getUTCDate())}T${dois(d.getUTCHours())}${dois(d.getUTCMinutes())}${dois(d.getUTCSeconds())}Z`;

export function gerarIcs(lista, agora = new Date()) {
  const ativos = lista.filter((l) => l.ativo && horaValida(l.hora));
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Gerente de Tempo//Lembretes//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Gerente de Tempo"];
  for (const l of ativos) {
    // primeira data: hoje (ou o próximo dia útil, nos lembretes de segunda a sexta). Horário "flutuante": vale no fuso do aparelho.
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    while (!aplicaNoDia(l, d)) d.setDate(d.getDate() + 1);
    const ini = `${d.getFullYear()}${dois(d.getMonth() + 1)}${dois(d.getDate())}T${l.hora.replace(":", "")}00`;
    const texto = l.texto || "Gerente de Tempo";
    L.push("BEGIN:VEVENT", `UID:${l.id}-lembrete@gerentedetempo`, `DTSTAMP:${carimbo(agora)}`, `DTSTART:${ini}`, "DURATION:PT10M",
      `RRULE:FREQ=${l.dias === "semana" ? "WEEKLY;BYDAY=MO,TU,WE,TH,FR" : "DAILY"}`, `SUMMARY:${esc(texto)}`,
      "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(texto)}`, "TRIGGER:PT0M", "END:VALARM", "END:VEVENT");
  }
  L.push("END:VCALENDAR");
  return L.map(dobra).join("\r\n") + "\r\n";
}
