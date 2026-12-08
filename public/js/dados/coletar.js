// Busca os dados nas mesmas rotas que as páginas já usam (todas exigem login). Não grava nada.
// chamar = função criada por criaApi(); um erro com .login = true (sessão expirada) é repassado a quem chamou.
export async function coletar(chamar, areas) {
  const avisos = [];
  // uma de cada vez e sem cache do servidor: gentil com o limite de chamadas do Notion e sempre com o dado mais novo
  const pedir = async (nome, caminho) => {
    try { return await chamar(caminho); }
    catch (e) {
      if (e.login) throw e;
      avisos.push(`${nome} não foi incluído: ${e.message}`);
      return null;
    }
  };
  const tudo = areas.tempo || areas.leitura ? await pedir("Tempo/Leitura", "/api/tudo?fresco=1") : null;
  const estudo = areas.estudo ? await pedir("Estudo", "/api/estudo?fresco=1") : null;
  const tarefas = areas.tarefas ? await pedir("Tarefas e Casa", "/api/tarefas/dados?fresco=1") : null;
  const pedal = areas.pedal ? await pedir("Pedal", "/api/pedal?fresco=1") : null;
  return { dados: { tudo, estudo, tarefas, pedal }, avisos };
}
