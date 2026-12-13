// Núcleo comum da edição de uma tarefa (usado pelas páginas Casa e Tarefas): compara com o estado
// inicial, envia só o que mudou e padroniza bloqueio de botões, sucesso, falha e recarga.
import { mostrarErro } from "./erro.js";

export async function salvarEdicaoTarefa(ev, o) {
  ev.preventDefault();
  const form = ev.target, atual = o.lerValores(form);
  // envia só o que mudou, para não sobrescrever mudanças feitas em outro aparelho
  const mudou = Object.fromEntries(Object.entries(atual).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(o.inicial[k])));
  if (!Object.keys(mudou).length) { o.semAlteracoes(); return; }
  const botoes = form.querySelectorAll("button");
  botoes.forEach((b) => (b.disabled = true));
  o.inicioGravacao();
  try {
    const r = await o.enviar({ id: o.id, ...mudou });
    o.aposSalvamento(r.tarefa);
    o.anunciar(`Salva: ${atual.nome}`);
  } catch (e) {
    botoes.forEach((b) => (b.disabled = false));
    if (!e.login) { o.recarregarDepois(); mostrarErro(e); }
  } finally {
    o.fimGravacao();
  }
}
