export type Equipamento = {
  id: string;
  hostname: string;
  numeroSerieDesktop: string;
  responsavel: string;
  tipo: 'Proprio' | 'Locado';
  status: 'em_uso' | 'estoque' | 'manutencao';
  vencimento: string;
  localizacao: string;
  empresaLocadora: string;
  monitores: string[];
};

export type EquipamentoBanco = {
  id: string;
  hostname: string;
  numero_serie_desktop: string;
  responsavel: string;
  tipo: 'Proprio' | 'Locado';
  status: 'em_uso' | 'estoque' | 'manutencao';
  vencimento: string;
  monitores: string;
  localizacao: string;
  empresa_locadora: string;
};

export type Tela = 'inicio' | 'lista' | 'cadastro' | 'login' | 'registro' | 'recuperarSenha' | 'leitor' | 'detalhes' | 'contratos' | 'responsaveis' | 'historico' | 'perfil' | 'equipe' | 'relatorios';
export type Contrato = { id: string; fornecedor: string; numero: string; data_inicio: string; data_vencimento: string; observacoes: string };

export type MembroEquipe = { id: string; nome: string; email: string; papel: 'admin' | 'membro'; };
export type Evento = { id: string; equipamento_id: string; hostname: string; tipo: string; titulo: string; descricao: string; autor: string; criado_em: string };
export type SessaoApi = { token: string; usuario: { id: string; nome: string; email: string; papel: 'admin' | 'membro' }; instituicao: { id: string; nome: string; tipo: 'individual' | 'profissional'; limite_usuarios: number; codigo_convite: string | null } };
export type EstilosApp = typeof import('../styles/app.styles').estilosClaros;
