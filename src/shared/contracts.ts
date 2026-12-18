export const contractTypes = {
  "locacao": "Locação",
  "prestacao_servicos": "Prestação de serviços",
  "manutencao": "Manutenção",
  "licenciamento": "Licenciamento",
  "comodato": "Comodato",
  "compra": "Compra e fornecimento",
  "suporte": "Suporte técnico",
  "outros": "Outros"
} as const;
export type TipoContrato = keyof typeof contractTypes;
export const contractTypeKeys = Object.keys(contractTypes) as TipoContrato[];
export function tipoContrato(value:unknown):TipoContrato { return typeof value==='string'&&Object.prototype.hasOwnProperty.call(contractTypes,value)?value as TipoContrato:'locacao'; }
export function contractTypeLabel(value:unknown){return contractTypes[tipoContrato(value)];}
