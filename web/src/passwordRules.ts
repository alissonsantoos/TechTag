export function avaliarSenha(senha: string) {
  const requisitos = [
    { id: 'tam', texto: 'Pelo menos 8 caracteres', ok: senha.length >= 8 },
    { id: 'letra', texto: 'Ao menos uma letra', ok: /[A-Za-zÀ-ÿ]/.test(senha) },
    { id: 'num', texto: 'Ao menos um número', ok: /\d/.test(senha) },
  ];
  const valida = senha.length <= 20 && requisitos.every((r) => r.ok);
  let pontos = requisitos.filter((r) => r.ok).length;
  if (senha.length >= 12) pontos += 1;
  if (/[^A-Za-z0-9]/.test(senha)) pontos += 1;
  const nivel: 'Fraca' | 'Média' | 'Forte' = !valida ? 'Fraca' : pontos >= 4 ? 'Forte' : 'Média';
  return { requisitos, valida, nivel, pontos };
}

export const MENSAGEM_SENHA_FRACA = 'Use pelo menos 8 caracteres, com ao menos uma letra e um número.';

