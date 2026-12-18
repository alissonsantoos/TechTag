import type {TipoContrato} from '../shared/contracts';
export type Equipamento = {
  id: string;
  hostname: string;
  patrimonio: string;
  marca: string;
  modelo: string;
  tipoEquipamento: string;
  numeroSerieDesktop: string;
  responsavel: string;
  responsavelId: string;
  contratoId: string;
  tipo: 'Proprio' | 'Locado';
  status: 'em_uso' | 'estoque' | 'manutencao' | 'baixado';
  vencimento: string;
  localizacao: string;
  empresaLocadora: string;
  monitores: string[];
};

export type Tela =
  | 'inicio' | 'lista' | 'cadastro' | 'login' | 'registro' | 'recuperarSenha' | 'leitor' | 'detalhes'
  | 'contratos' | 'contratoDetalhe' | 'contratoForm'
  | 'responsaveis' | 'responsavelDetalhe' | 'editarResponsavel'
  | 'historico' | 'ocorrencia'
  | 'perfil' | 'editarPerfil' | 'notificacoes' | 'sobre'
  | 'equipe' | 'entrarEquipe' | 'relatorios' | 'lixeira';

export type Contrato = { id: string; tipo_contrato?: TipoContrato; fornecedor: string; numero: string; data_inicio: string; data_vencimento: string; observacoes: string };
export type Responsavel = { id: string; nome: string; email: string; telefone: string; setor: string; unidade: string };
export type MembroEquipe = { id: string; nome: string; email: string; papel: 'admin' | 'membro' };
export type Evento = { id: string; equipamento_id: string; hostname: string; tipo: string; titulo: string; descricao: string; autor: string; criado_em: string };
export type SessaoApi = { token: string; usuario: { id: string; nome: string; email: string; papel: 'admin' | 'membro' }; instituicao: { id: string; nome: string; tipo: 'individual' | 'profissional'; limite_usuarios: number; codigo_convite: string | null } };
