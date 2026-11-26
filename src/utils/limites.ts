/** Limites de caracteres dos campos (os mesmos valores são conferidos na API). */
export const LIMITES = {
  hostname: 30,
  patrimonio: 20,
  serie: 20,
  marca: 30,
  modelo: 40,
  contratoNumero: 20,
  fornecedor: 60,
  observacoes: 300,
  nome: 80,
  email: 100,
  telefone: 15,
  setor: 40,
  unidade: 40,
  titulo: 60,
  descricao: 300,
  instituicao: 80,
  senha: 64,
} as const;

/** Máscara de telefone brasileiro: (11) 98765-4321 ou (11) 3456-7890. */
export function mascararTelefone(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
