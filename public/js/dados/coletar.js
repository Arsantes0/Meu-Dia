// Busca os dados nas mesmas rotas que as páginas já usam (todas exigem login). Não grava nada.
// chamar = função criada por criaApi(); um erro com .login = true (sessão expirada) é repassado a quem chamou.
// onProgress (opcional) recebe uma mensagem de status antes de cada busca — só texto, sem tocar em DOM aqui.
export async function coletar(chamar, areas, onProgress) {
  const avisos = [];
  const passo = (t) => { try { if (onProgress) onProgress(t); } catch { /* falha de tela não atrapalha a coleta */ } };
  // uma de cada vez e sem cache do servidor: gentil com o limite de chamadas do Notion e sempre com o dado mais novo
  const pedir = async (nome, caminho) => {
    passo("Buscando " + nome + "…");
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
  if (tarefas) {
    const hist = await pedir("Histórico de tarefas", "/api/tarefas/historico?tudo=1");
    if (hist) {
      tarefas.historico = hist.eventos || [];
      if (hist.incompleto) avisos.push("O histórico de tarefas veio incompleto: os eventos mais antigos ficaram de fora.");
    }
  }
  const pedal = areas.pedal ? await pedir("Pedal", "/api/pedal?fresco=1") : null;
  passo("Montando os arquivos…");
  return { dados: { tudo, estudo, tarefas, pedal }, avisos };
}
