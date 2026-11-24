/** Cliente HTTP do modo central do TechTag (API REST + PostgreSQL). */
const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
let accessToken: string | null = null;

export function configurarToken(token: string | null) {
  accessToken = token;
}

export function obterUrlApi() {
  return API_URL;
}

export async function requisicaoApi<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new Error('Configure EXPO_PUBLIC_API_URL no ambiente do aplicativo.');
  const headers = new Headers(opcoes.headers || {});
  headers.set('Accept', 'application/json');
  if (opcoes.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho.startsWith('/') ? caminho : `/${caminho}`}`, { ...opcoes, headers });
  } catch {
    throw new Error('Não foi possível conectar ao servidor. Verifique a internet e o endereço da API.');
  }
  if (resposta.status === 204) return undefined as T;
  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(typeof dados?.erro === 'string' ? dados.erro : `Falha na API (${resposta.status}).`);
  return dados as T;
}
