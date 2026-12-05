// Traduz erro técnico em frase calma: o que aconteceu, que nada se perdeu e o que fazer.
// Mensagens curtas do próprio servidor (ex.: "Senha incorreta", "Meta inválida") já são humanas e ficam como estão.

export const MSG_SEM_REDE = "Sem conexão com a internet agora. O que você fez continua na tela; tente de novo quando a conexão voltar.";
export const MSG_SERVIDOR = "O servidor teve um problema agora. Nada se perdeu na tela; tente de novo em alguns instantes.";
export const MSG_DEMORA = "O Notion está demorando para responder. Seus dados estão a salvo; tente de novo em instantes.";

// jeitos de texto técnico: JSON, nomes de API, códigos, rastros de código
const TECNICO = /[{}[\]<>]|notion|validation|body\.|properties|object_not_found|rate_limit|restricted_resource|unauthorized|forbidden|ECONN|ENOTFOUND|TypeError|ReferenceError|SyntaxError|undefined|null|status code|fetch|stack|data_source|database_id|Cloudflare|Worker|exception/i;

export function humanizaErro(status, texto) {
  const t = typeof texto === "string" ? texto.trim() : "";
  if (/demorou demais/i.test(t)) return MSG_DEMORA;
  if (status === 429) return t && !TECNICO.test(t) ? t : "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
  if (status === 408 || status === 504) return MSG_DEMORA;
  if (status >= 500) return MSG_SERVIDOR;
  if (!t || t.length > 160 || TECNICO.test(t)) {
    if (status === 404) return "Não encontrei isso. Pode ter sido apagado em outro aparelho; atualize a página.";
    if (status === 403) return "Você não tem permissão para fazer isso.";
    if (status === 400 || status === 422) return "Algo no que foi enviado não estava certo. Confira os campos e tente de novo.";
    return "Não foi possível concluir agora. Tente de novo em instantes.";
  }
  return t;
}
