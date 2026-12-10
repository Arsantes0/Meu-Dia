// Datas no formato AAAA-MM-DD (fuso de São Paulo).
export const hojeBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
export const dias = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
export const somaDias = (data, n) => { const d = new Date(data + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fmt = (iso) => (iso ? iso.split("-").reverse().slice(0, 2).join("/") : "");

// Vocabulário canônico de datas — uma única fonte para rótulos usados por todas as telas.
export const MESES_ABREV = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const DIAS_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]; // índice = getDay (0 = domingo)
export const DIAS_LONGO = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
