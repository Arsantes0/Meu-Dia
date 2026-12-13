// Chamadas à API do Worker (o site e a API ficam no mesmo endereço).
import { hooks } from "./estado.js";
import { ls } from "../lib/ls.js";
import { criaApi } from "../lib/api.js";

export const { chamar } = criaApi({
  chaveUltimaGravacao: "tempo_ult_gravacao",
  aoSessaoExpirada: (msg) => {
    ls.set("tempo_logado", false);
    ls.del("tarefas_cache"); ls.del("leitura_pag_cache");
    hooks.login(msg);
  },
});
