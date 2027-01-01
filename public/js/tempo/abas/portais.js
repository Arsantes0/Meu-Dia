// Portais no Tempo: só sincroniza (o banco de horas depende deles). A tela fica na página Reino.
import { porDia } from "../dados.js";
import { S, renderizar } from "../estado.js";
import { sincronizar } from "../../lib/portais-ui.js";

let sincronizado = false;
document.addEventListener("tempo:dados", () => {
  if (sincronizado || !S.banco) return;
  sincronizado = true;
  sincronizar(porDia(), S.banco.desde, S.banco, S.periodo);
});
document.addEventListener("portais:mudou", () => renderizar());
