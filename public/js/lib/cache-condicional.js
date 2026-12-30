// Cache local leve para GETs à API: guarda o último par (ETag, resposta) por URL em sessionStorage.
// Se o navegador reenviar o mesmo endereço com "If-None-Match" e o servidor responder 304,
// usamos o que já está guardado — sem baixar de novo o que não mudou.
const PREFIXO = "meuDiaGet:";
const LIMITE = 40; // nº máximo de respostas guardadas; ao passar, limpa tudo (evento raro)

function chave(url) { return PREFIXO + url; }

export function lerCacheGet(url) {
  try {
    const salvo = sessionStorage.getItem(chave(url));
    if (!salvo) return null;
    const dado = JSON.parse(salvo);
    return dado && dado.etag && dado.dados !== undefined ? dado : null;
  } catch { return null; }
}

export function guardarCacheGet(url, etag, dados) {
  try {
    if (!etag) return;
    const chaves = Object.keys(sessionStorage).filter((k) => k.startsWith(PREFIXO));
    if (chaves.length >= LIMITE) {
      for (const k of chaves) sessionStorage.removeItem(k); // recomposição simples: começa do zero
    }
    sessionStorage.setItem(chave(url), JSON.stringify({ etag, dados }));
  } catch { /* cota cheia ou modo privado: simplesmente não guarda */ }
}

// Ao sair da conta: nenhuma resposta da API fica guardada na aba.
export function limparCacheGet() {
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(PREFIXO)) sessionStorage.removeItem(k);
  } catch { /* armazenamento indisponível: não há o que limpar */ }
}
