// Absolute deadline: activity, synchronization and background authentication never renew a session.
export const LIMITE_SESSAO_MS = 30 * 60_000;

// Decode only the expiration claim. Signature and account authorization are checked by the API.
export function tokenExpiraEm(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    // Use a JS-only decoder, independent of the native runtime's browser globals.
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let bits = 0, count = 0;
    const bytes: number[] = [];
    for (const c of part.replace(/=+$/, '')) {
      const value = alphabet.indexOf(c);
      if (value < 0) return null;
      bits = (bits << 6) | value; count += 6;
      if (count >= 8) { count -= 8; bytes.push((bits >>> count) & 255); }
    }
    const data = JSON.parse(decodeURIComponent(bytes.map(b => '%' + b.toString(16).padStart(2, '0')).join('')));
    return Number.isFinite(data.exp) ? data.exp * 1000 : null;
  } catch { return null; }
}
export function iniciarPrazoSessao(agora = Date.now(), token?: string): number {
  return Math.min(agora + LIMITE_SESSAO_MS, token ? tokenExpiraEm(token) ?? agora : Infinity);
}
export function sessaoVigente(prazo: number, agora = Date.now()): boolean {
  return Number.isFinite(prazo) && prazo > agora;
}
export function limitarPrazoSessao(prazo: number, token: string): number {
  return Math.min(prazo, tokenExpiraEm(token) ?? Date.now());
}
