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

export function vencimentoStatus(data: string): 'Vigente' | 'Atenção' | 'Vencido' {
  const match = data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (!match) return 'Atenção';

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const ano = Number(match[3]);

  const vencimento = new Date(ano, mes - 1, dia);

  // Verifica se a data realmente existe.
  if (
    vencimento.getFullYear() !== ano ||
    vencimento.getMonth() !== mes - 1 ||
    vencimento.getDate() !== dia
  ) {
    return 'Atenção';
  }

  vencimento.setHours(23, 59, 59, 999);

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const dias = Math.ceil(
    (vencimento.getTime() - hoje.getTime()) / 86400000
  );

  if (dias < 0) return 'Vencido';
  if (dias <= 30) return 'Atenção';

  return 'Vigente';
}
