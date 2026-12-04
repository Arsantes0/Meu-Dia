// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
import { hooks } from "./estado.js";
import { ls } from "./ls.js";
import { criaApi } from "../lib/api.js";

export const { chamar } = criaApi({
  chaveUltimaGravacao: "tempo_ult_gravacao",
  aoSessaoExpirada: (msg) => {
    ls.set("tempo_logado", false);
    try { localStorage.removeItem("tarefas_cache"); localStorage.removeItem("leitura_pag_cache"); } catch {}
    hooks.login(msg);
  },
  mensagemHttp: (status) => "Erro " + status,
});
