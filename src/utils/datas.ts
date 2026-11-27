export function dataApiParaTela(valor: unknown): string {
  if (!valor) return '';
  const texto = String(valor).slice(0, 10);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : String(valor);
}

export function dataTelaParaApi(valor: string): string | null {
  const texto = valor.trim();
  if (!texto) return null;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return iso ? texto : null;
}

/** Converte data/hora ISO (ou AAAA-MM-DD) em DD/MM/AAAA para exibição. */
export function dataHoraParaTela(valor: unknown): string {
  const texto = String(valor ?? '');
  if (!texto) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return dataApiParaTela(texto);
  const data = new Date(texto);
  if (Number.isNaN(data.getTime())) return dataApiParaTela(texto);
  const d = String(data.getDate()).padStart(2, '0');
  const m = String(data.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${data.getFullYear()}`;
}

/** Dias entre hoje e a data DD/MM/AAAA (negativo = já vencida). Retorna null se a data for inválida. */
export function diasAteVencimento(data: string): number | null {
  const match = data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);
  const vencimento = new Date(ano, mes - 1, dia);
  if (vencimento.getFullYear() !== ano || vencimento.getMonth() !== mes - 1 || vencimento.getDate() !== dia) return null;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((vencimento.getTime() - hoje.getTime()) / 86400000);
}

export type StatusVencimento = 'Vigente' | 'Atenção' | 'Vencido';

/** Vencido: já passou. Atenção: vence em até 90 dias. Vigente: acima disso. */
export function statusPorDias(dias: number | null): StatusVencimento {
  if (dias === null) return 'Atenção';
  if (dias < 0) return 'Vencido';
  if (dias <= 90) return 'Atenção';
  return 'Vigente';
}

export function vencimentoStatus(data: string): StatusVencimento {
  return statusPorDias(diasAteVencimento(data));
}

export function textoPrazo(dias: number | null): string {
  if (dias === null) return 'Sem data de vencimento';
  if (dias < 0) return `Venceu há ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'dia' : 'dias'}`;
  if (dias === 0) return 'Vence hoje';
  return `Vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

/** Data e hora para exibição: DD/MM/AAAA HH:mm (horário local do aparelho). */
export function dataHoraCompletaParaTela(valor: unknown): string {
  const texto = String(valor ?? '');
  if (!texto) return '';
  const data = new Date(texto);
  if (Number.isNaN(data.getTime())) return dataApiParaTela(texto);
  const hh = String(data.getHours()).padStart(2, '0');
  const mm = String(data.getMinutes()).padStart(2, '0');
  return `${dataHoraParaTela(texto)} ${hh}:${mm}`;
}

const chaveData = (texto: string) => `${texto.slice(6, 10)}${texto.slice(3, 5)}${texto.slice(0, 2)}`;

/** Valida uma data DD/MM/AAAA completa; devolve a mensagem de erro ou '' se estiver correta. */
export function validarDataTela(texto: string, minimo?: string): string {
  if (texto.length < 10) return '';
  if (diasAteVencimento(texto) === null) return 'Data inválida. Use o formato DD/MM/AAAA.';
  const ano = Number(texto.slice(6, 10));
  if (ano < 2000 || ano > 2100) return 'Informe um ano entre 2000 e 2100.';
  if (minimo && minimo.length === 10 && chaveData(texto) < chaveData(minimo)) return `A data não pode ser anterior a ${minimo}.`;
  return '';
}

/** Duração entre duas datas DD/MM/AAAA, por exemplo "12 meses (365 dias)". Vazio se alguma for inválida. */
export function duracaoEntreDatas(inicio: string, fim: string): string {
  if (inicio.length !== 10 || fim.length !== 10 || validarDataTela(inicio) || validarDataTela(fim) || chaveData(fim) < chaveData(inicio)) return '';
  const a = new Date(Number(inicio.slice(6)), Number(inicio.slice(3, 5)) - 1, Number(inicio.slice(0, 2)));
  const b = new Date(Number(fim.slice(6)), Number(fim.slice(3, 5)) - 1, Number(fim.slice(0, 2)));
  const dias = Math.round((b.getTime() - a.getTime()) / 86400000);
  let meses = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) meses -= 1;
  const textoMeses = meses > 0 ? `${meses} ${meses === 1 ? 'mês' : 'meses'} ` : '';
  return `${textoMeses}${meses > 0 ? '(' : ''}${dias} ${dias === 1 ? 'dia' : 'dias'}${meses > 0 ? ')' : ''}`;
}
