/** Cliente HTTP do modo central do TechTag (API REST + PostgreSQL). */
const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
let accessToken: string | null = null;
let prazoSessao = 0;
let versaoSessao = 0;

/** Tempo limite padrão e o usado quando o servidor gratuito pode estar "dormindo" (primeira chamada leva até ~1 min). */
export const TEMPO_PADRAO_MS = 20000;
export const TEMPO_LONGO_MS = 70000;

const MENSAGEM_CONEXAO = 'Não foi possível conectar ao servidor. Verifique a internet e o endereço da API.';

/** Falha de rede/tempo esgotado (a API não respondeu). Só neste caso o app trabalha offline. */
export class ErroConexao extends Error {
  constructor(mensagem = MENSAGEM_CONEXAO) {
    super(mensagem);
    this.name = 'ErroConexao';
  }
}

export class ErroApi extends Error {
  constructor(public readonly status: number, mensagem: string) { super(mensagem); this.name = 'ErroApi'; }
}

export function ehErroDeConexao(erro: unknown): boolean {
  return erro instanceof ErroConexao || (erro instanceof Error && erro.message.includes('Não foi possível conectar'));
}

export function configurarToken(token: string | null, prazo = 0) {
  if (accessToken !== token || prazoSessao !== prazo) versaoSessao++;
  accessToken = token;
  prazoSessao = prazo;
}

export function obterUrlApi() {
  return API_URL;
}

async function buscarComTempo(url: string, opcoes: RequestInit, tempoMs: number): Promise<Response> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), tempoMs);
  try {
    return await fetch(url, { ...opcoes, signal: controlador.signal });
  } catch {
    throw new ErroConexao();
  } finally {
    clearTimeout(temporizador);
  }
}

export async function requisicaoApi<T>(caminho: string, opcoes: RequestInit = {}, tempoMs: number = TEMPO_PADRAO_MS): Promise<T> {
  if (!API_URL) throw new Error('Configure EXPO_PUBLIC_API_URL no ambiente do aplicativo.');
  const publica = /^\/api\/auth\/(login|register|forgot-password|verify-reset-code|reset-password)$/.test(caminho);
  const versao = versaoSessao;
  if (!publica && prazoSessao && Date.now() >= prazoSessao) throw new ErroApi(401, 'Sua sessão expirou. Entre novamente.');
  const headers = new Headers(opcoes.headers || {});
  headers.set('Accept', 'application/json');
  if (opcoes.body) headers.set('Content-Type', 'application/json');
  if (accessToken && !publica) headers.set('Authorization', `Bearer ${accessToken}`);
  function verificarSessao() {
    if (!publica && (versao !== versaoSessao || (prazoSessao && Date.now() >= prazoSessao))) throw new ErroApi(401, 'Sua sessão foi encerrada. Entre novamente.');
  }
  let resposta: Response;
  try {
    resposta = await buscarComTempo(`${API_URL}${caminho.startsWith('/') ? caminho : `/${caminho}`}`, { ...opcoes, headers }, tempoMs);
  } catch (erro) { verificarSessao(); throw erro; }
  verificarSessao();
  if (resposta.status === 204) return undefined as T;
  const dados = await resposta.json().catch(() => ({}));
  verificarSessao();
  if (!resposta.ok) throw new ErroApi(resposta.status, typeof dados?.erro === 'string' ? dados.erro : `Falha na API (${resposta.status}).`);
  return dados as T;
}

/** Confere se a API responde (e a "acorda" quando está em repouso). */
export async function servidorAtivo(tempoMs: number = 8000): Promise<boolean> {
  if (!API_URL) return false;
  try {
    const resposta = await buscarComTempo(`${API_URL}/health`, { method: 'GET' }, tempoMs);
    return resposta.ok;
  } catch {
    return false;
  }
}
