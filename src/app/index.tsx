import {contractTypeKeys,contractTypes,tipoContrato,contractTypeLabel,type TipoContrato} from '../shared/contracts';
import {PlatformAdminMobile} from '../components/PlatformAdminMobile';
import {OperationsMobile} from '../components/OperationsMobile';
import {LixeiraMobile} from '../components/LixeiraMobile';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type * as SQLite from 'expo-sqlite';
import Preferencias from 'expo-sqlite/kv-store';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Image,
  LayoutAnimation,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  RefreshControl,
  Share,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as XLSX from 'xlsx';
import { Icone, type NomeIcone } from '../components/Icone';
import {
  Avatar, AvisoConfirmacao, BarraInferior, Botao, BotaoIcone, Cabecalho, CampoSenha, CampoTexto,
  CampoData, LinhaInfo, Pilula, Radio, RequisitosSenha, Rotulo, Seletor, dataParaTexto, somarMeses, type ItemBarra, type TomPilula,
} from '../components/ui';
import { abrirBancoUmaVez } from '../database/banco';
import { ErroApi, TEMPO_LONGO_MS, configurarToken, ehErroDeConexao, obterUrlApi, requisicaoApi, servidorAtivo } from '../services/api';
import { iniciarPrazoSessao, limitarPrazoSessao, sessaoVigente, tokenExpiraEm } from '../services/session';
import { ProvedorTema, useTema, type ModoTema } from '../styles/TemaContext';
import { dataApiParaTela, dataHoraCompletaParaTela, dataHoraParaTela, duracaoEntreDatas, dataTelaParaApi, diasAteVencimento, statusPorDias, textoPrazo } from '../utils/datas';
import { LIMITES, mascararTelefone } from '../utils/limites';
import { MENSAGEM_SENHA_FRACA, avaliarSenha } from '../utils/senha';
import type { Contrato, Equipamento, Evento, MembroEquipe, Responsavel, SessaoApi, Tela } from '../types';

const API_CENTRAL_ATIVA = Boolean(obterUrlApi());
const MARCAS = ['Dell', 'HP', 'Lenovo', 'Acer', 'Asus', 'Apple', 'Samsung', 'LG', 'Positivo', 'Cisco', 'Ubiquiti', 'TP-Link', 'Intelbras', 'MikroTik', 'Aruba', 'Epson', 'Brother', 'Canon', 'Outra'];
const MODELOS_POR_MARCA: Record<string, string[]> = {
  Dell: ['OptiPlex 3000', 'OptiPlex 5000', 'OptiPlex 7010', 'OptiPlex 7090', 'Latitude 3420', 'Latitude 5420', 'Latitude 7420', 'Vostro 3510', 'Inspiron 15 3000', 'PowerEdge R240', 'PowerEdge R340', 'PowerEdge R740'],
  HP: ['ProDesk 400 G7', 'ProDesk 600 G6', 'EliteDesk 800 G6', 'ProBook 440 G8', 'EliteBook 840 G8', '250 G8', 'ProLiant DL360', 'ProLiant ML350', 'LaserJet Pro M404'],
  Lenovo: ['ThinkCentre M70s', 'ThinkCentre M720s', 'ThinkCentre M920q', 'ThinkPad E14', 'ThinkPad L14', 'ThinkPad T14', 'IdeaPad 3', 'ThinkSystem SR250'],
  Acer: ['Veriton X2690G', 'Aspire 5', 'TravelMate P2'],
  Asus: ['VivoBook 15', 'ExpertBook B1', 'ExpertCenter D5'],
  Apple: ['MacBook Air', 'MacBook Pro 14"', 'iMac 24"', 'Mac mini'],
  Samsung: ['Galaxy Book3', 'Galaxy Tab A8'],
  LG: ['gram 14', 'gram 15'],
  Positivo: ['Master N', 'Motion Q', 'Union'],
  Cisco: ['Catalyst 2960', 'Catalyst 9200', 'Meraki MR36', 'Meraki MR46', 'ISR 1100'],
  Ubiquiti: ['UniFi U6-Lite', 'UniFi U6-Pro', 'UniFi AC Lite', 'UniFi Switch 24', 'UniFi Switch 48', 'UniFi Dream Machine'],
  'TP-Link': ['EAP225', 'EAP610', 'TL-SG1024', 'TL-SG108', 'Archer C6'],
  Intelbras: ['AP 360', 'AP 1250 AC', 'SF 800 Q+', 'SG 2404 MR', 'Twibi Force'],
  MikroTik: ['hAP ac2', 'RB4011', 'CRS326', 'cAP ac'],
  Aruba: ['AP-515', 'AP-505', 'Instant On 1930', '2930F'],
  Epson: ['EcoTank L3250', 'EcoTank L5290', 'WorkForce Pro WF-C5790'],
  Brother: ['DCP-L5652DN', 'HL-L2360DW', 'MFC-L8900CDW'],
  Canon: ['PIXMA G3110', 'imageRUNNER 1643i', 'MF445dw'],
  Outra: [],
};
const TIPOS_EQUIPAMENTO = ['Desktop', 'Notebook', 'Servidor', 'Access Point (AP)', 'Switch', 'Roteador', 'Firewall', 'Impressora', 'Tablet', 'Smartphone', 'Outro'];
/** Só estes tipos têm monitor gerenciado junto (campo de série do monitor). */
const TIPOS_COM_MONITOR = ['Desktop', 'Servidor'];
const OPCOES_STATUS: Array<[Equipamento['status'], string]> = [['em_uso', 'Em uso'], ['estoque', 'Disponível (estoque)'], ['manutencao', 'Em manutenção'], ['baixado', 'Baixado']];
const SEM_RESPONSAVEL = 'Sem responsável';
const NOVO_RESPONSAVEL = '+ Novo responsável';
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Converte uma linha da API ou do SQLite no formato usado pelas telas. */
function paraEquipamento(item: any): Equipamento {
  let monitores: string[] = [];
  if (Array.isArray(item.monitores)) monitores = item.monitores;
  else {
    try { const lido = JSON.parse(item.monitores || '[]'); if (Array.isArray(lido)) monitores = lido; } catch { monitores = []; }
  }
  return {
    id: String(item.id),
    hostname: item.hostname || '',
    patrimonio: item.patrimonio || '',
    marca: item.marca || '',
    modelo: item.modelo || '',
    tipoEquipamento: item.tipo_equipamento || item.tipoEquipamento || 'Desktop',
    numeroSerieDesktop: item.numero_serie_desktop || item.serie || '',
    responsavel: item.responsavel || '',
    responsavelId: item.responsavel_id ? String(item.responsavel_id) : '',
    contratoId: item.contrato_id ? String(item.contrato_id) : '',
    tipo: item.tipo === 'Locado' ? 'Locado' : 'Proprio',
    status: item.status || 'em_uso',
    vencimento: dataApiParaTela(item.vencimento),
    localizacao: item.localizacao || '',
    empresaLocadora: item.empresa_locadora || item.empresaLocadora || '',
    monitores,
  };
}

/** Corpo enviado à API (e guardado no cache offline) para um equipamento. */
function paraLinhaApi(eq: Equipamento) {
  return {
    hostname: eq.hostname,
    patrimonio: eq.patrimonio,
    marca: eq.marca,
    modelo: eq.modelo,
    tipo_equipamento: eq.tipoEquipamento,
    numero_serie_desktop: eq.numeroSerieDesktop,
    serie: eq.numeroSerieDesktop,
    responsavel: eq.responsavel,
    responsavel_id: eq.responsavelId || null,
    contrato_id: eq.contratoId || null,
    tipo: eq.tipo,
    status: eq.status,
    vencimento: dataTelaParaApi(eq.vencimento),
    localizacao: eq.localizacao,
    empresa_locadora: eq.empresaLocadora,
    monitores: eq.monitores,
  };
}

function tomDoVencimento(dias: number | null): TomPilula {
  const status = statusPorDias(dias);
  return status === 'Vencido' ? 'vermelha' : status === 'Atenção' ? 'laranja' : 'verde';
}

function rotuloStatus(status: Equipamento['status']) {
  return OPCOES_STATUS.find(([valor]) => valor === status)?.[1].replace(' (estoque)', '') ?? 'Em uso';
}

function tomStatus(status: Equipamento['status']): TomPilula {
  return status === 'manutencao' ? 'laranja' : status === 'estoque' ? 'azul' : status === 'baixado' ? 'vermelha' : 'verde';
}

function iconeDoEvento(tipo: string): NomeIcone {
  if (tipo === 'transferencia') return 'transferir';
  if (tipo === 'manutencao') return 'ferramenta';
  if (tipo === 'contrato') return 'arquivo';
  if (tipo === 'ocorrencia') return 'alerta';
  if (tipo === 'atualizacao') return 'editar';
  return 'monitor';
}

export default function Raiz() {
  return (
    <ProvedorTema>
      <TelaInicial />
    </ProvedorTema>
  );
}

function TelaInicial() {
  const { e, cores, escuro, modo, definirModo } = useTema();
  const [tela, setTela] = useState<Tela>('login');
  const insets = useSafeAreaInsets();

  // Histórico das telas visitadas.
  const historicoTelasRef = useRef<Tela[]>([]);
  const telaAtualRef = useRef<Tela>('login');
  const voltarRef = useRef<() => boolean>(() => false);

  function navegarPara(novaTela: Tela) {
    if (!['login','registro','recuperarSenha'].includes(novaTela) && !verificarPrazo()) return;
    if (novaTela === telaAtualRef.current) return;

    // Login e início de uma nova sessão limpam o histórico anterior.
    if (novaTela === 'login') {
      historicoTelasRef.current = [];
    } else if (novaTela === 'inicio' && telaAtualRef.current === 'login') {
      historicoTelasRef.current = [];
    } else {
      historicoTelasRef.current.push(telaAtualRef.current);
    }

    telaAtualRef.current = novaTela;
    setTela(novaTela);
  }

  /** Troca de aba principal: zera o histórico. */
  function navegarRaiz(novaTela: Tela) {
    if (!['login','registro','recuperarSenha'].includes(novaTela) && !verificarPrazo()) return;
    historicoTelasRef.current = [];
    telaAtualRef.current = novaTela;
    setTela(novaTela);
  }

  /** Volta para uma tela já visitada, descartando as que vieram depois dela. */
  function retornarPara(destino: Tela) {
    if (!['login','registro','recuperarSenha'].includes(destino) && !verificarPrazo()) return;
    const historico = historicoTelasRef.current;
    const indice = historico.lastIndexOf(destino);
    if (indice >= 0) historico.length = indice;
    telaAtualRef.current = destino;
    setTela(destino);
  }

  function voltarTela(): boolean {
    if (menuAberto) {
      setMenuAberto(false);
      return true;
    }
    if (tela === 'recuperarSenha' && codigoEnviado) {
      if (codigoVerificado) { setCodigoVerificado(false); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); }
      else usarOutroEmailRecuperacao();
      return true;
    }
    if (tela === 'registro' || (tela === 'recuperarSenha' && !trocaSenhaLogado)) {
      navegarPara('login');
      return true;
    }
    if (tela === 'recuperarSenha' && trocaSenhaLogado) setTrocaSenhaLogado(false);
    if (tela === 'login' || tela === 'inicio') return false;

    const historico = historicoTelasRef.current;
    while (historico.length > 0) {
      const anterior = historico.pop()!;
      // Evita voltar para login depois que o usuário já está autenticado.
      if (anterior !== 'login') {
        telaAtualRef.current = anterior;
        setTela(anterior);
        return true;
      }
    }
    // Sem histórico disponível, retorna ao início.
    telaAtualRef.current = 'inicio';
    setTela('inicio');
    return true;
  }

  useEffect(() => { voltarRef.current = voltarTela; });
  useEffect(() => {
    const assinatura = BackHandler.addEventListener('hardwareBackPress', () => voltarRef.current());
    return () => assinatura.remove();
  }, []);

  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [banco, setBanco] = useState<SQLite.SQLiteDatabase | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [permissaoCamera, solicitarPermissaoCamera] = useCameraPermissions();
  const [qrLido, setQrLido] = useState(false);
  const [lanterna, setLanterna] = useState(false);
  const [erroLeituraQr, setErroLeituraQr] = useState('');
  const bloqueioLeituraQr = useRef(false);
  const [busca, setBusca] = useState('');
  const [filtroEquipamentos, setFiltroEquipamentos] = useState<'Todos' | 'Próprios' | 'Locados'>('Todos');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | Equipamento['status']>('todos');
  const [mostrarFiltro, setMostrarFiltro] = useState(false);
  const [equipamentoSelecionado, setEquipamentoSelecionado] = useState<Equipamento | null>(null);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [tituloEvento, setTituloEvento] = useState('');
  const [descricaoEvento, setDescricaoEvento] = useState('');
  const [tipoOcorrencia, setTipoOcorrencia] = useState<'manutencao' | 'ocorrencia'>('manutencao');

  // Formulário de equipamento
  const [hostname, setHostname] = useState('');
  const [patrimonio, setPatrimonio] = useState('');
  const [marca, setMarca] = useState('');
  const [marcaOutra, setMarcaOutra] = useState('');
  const [modeloOutro, setModeloOutro] = useState('');
  const [responsavelEscolhido, setResponsavelEscolhido] = useState(SEM_RESPONSAVEL);
  const [responsavelNovo, setResponsavelNovo] = useState('');
  const [modelo, setModelo] = useState('');
  const [numeroSerieDesktop, setNumeroSerieDesktop] = useState('');
  const [tipoEquipamento, setTipoEquipamento] = useState('Desktop');
  const [tipo, setTipo] = useState<'Proprio' | 'Locado'>('Proprio');
  const [statusEquipamento, setStatusEquipamento] = useState<Equipamento['status']>('em_uso');
  const [contratoVinculadoId, setContratoVinculadoId] = useState('');
  const [monitores, setMonitores] = useState<string[]>(['']);
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [exportandoRelatorio, setExportandoRelatorio] = useState(false);
  const [servidorOnline, setServidorOnline] = useState<boolean | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const atualizacaoEmCurso = useRef(false);
  const [pendenciasSync, setPendenciasSync] = useState(0);
  const sincronizacaoEmCurso = useRef(false);
  const versaoLocal = useRef(0);
  const sessaoAtiva = useRef('');
  const prazoSessaoRef = useRef(0);
  const [prazoSessao, setPrazoSessao] = useState(0);
  const [avisoSessao, setAvisoSessao] = useState('');
  const sairRef = useRef<() => void>(() => undefined);
  function definirPrazo(prazo: number) { prazoSessaoRef.current = prazo; setPrazoSessao(prazo); }
  function iniciarSessao(token?: string) { definirPrazo(iniciarPrazoSessao(Date.now(), token)); setAvisoSessao(''); versaoLocal.current++; }
  function verificarPrazo() {
    if (prazoSessaoRef.current && !sessaoVigente(prazoSessaoRef.current)) {
      sairRef.current();
      setAvisoSessao('Sua sessão expirou. Entre novamente.');
      return false;
    }
    return sessaoVigente(prazoSessaoRef.current);
  }
  const [entrando, setEntrando] = useState(false);
  const [dicaPrimeiroAcesso, setDicaPrimeiroAcesso] = useState(false);
  const credenciaisSegundoPlano = useRef<{ email: string; senha: string } | null>(null);
  const reautenticando = useRef(false);
  const reautenticarRef = useRef<() => Promise<void>>(async () => undefined);
  
  const [emailLogado, setEmailLogado] = useState('');
  const [nomePerfil, setNomePerfil] = useState('');
  const [emailPerfil, setEmailPerfil] = useState('');
  const [fotoPerfil, setFotoPerfil] = useState('');
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [codigoRecuperacao, setCodigoRecuperacao] = useState('');
  const [novaSenhaRecuperacao, setNovaSenhaRecuperacao] = useState('');
  const [confirmarSenhaRecuperacao, setConfirmarSenhaRecuperacao] = useState('');
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [codigoVerificado, setCodigoVerificado] = useState(false);
  const [verificandoCodigo, setVerificandoCodigo] = useState(false);
  const [trocaSenhaLogado, setTrocaSenhaLogado] = useState(false);
  const [alertasVencimento, setAlertasVencimento] = useState(() => Preferencias.getItemSync('alerta_vencimento') !== 'nao');
  const [alertasSemResponsavel, setAlertasSemResponsavel] = useState(() => Preferencias.getItemSync('alerta_sem_responsavel') !== 'nao');
  const [segundosReenvio, setSegundosReenvio] = useState(0);
  const [enviandoCodigo, setEnviandoCodigo] = useState(false);
  const [redefinindoSenha, setRedefinindoSenha] = useState(false);

  // Contratos
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [filtroContratos, setFiltroContratos] = useState<'todos' | 'vigentes' | 'vencendo' | 'vencidos'>('todos');
  const [contratoDetalheId, setContratoDetalheId] = useState<string | null>(null);
  const [contratoSintetico, setContratoSintetico] = useState<Contrato | null>(null);
  const [contratoEditandoId, setContratoEditandoId] = useState<string | null>(null);
  const [contratoFornecedor, setContratoFornecedor] = useState('');
  const [contratoTipo,setContratoTipo]=useState<TipoContrato>('locacao');
  const [filtroTipoContrato,setFiltroTipoContrato]=useState<TipoContrato|'todos'>('todos');
  const [contratoNumero, setContratoNumero] = useState('');
  const [contratoInicio, setContratoInicio] = useState('');
  const [contratoVencimento, setContratoVencimento] = useState('');
  const [contratoObservacoes, setContratoObservacoes] = useState('');

  // Responsáveis
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [responsavelAlvo, setResponsavelAlvo] = useState('');
  const [contextoEquipamento, setContextoEquipamento] = useState(false);
  const [respNome, setRespNome] = useState('');
  const [respEmail, setRespEmail] = useState('');
  const [respTelefone, setRespTelefone] = useState('');
  const [respSetor, setRespSetor] = useState('');
  const [respUnidade, setRespUnidade] = useState('');

  // Conta e equipe
  const [tipoContaCadastro, setTipoContaCadastro] = useState<'individual' | 'profissional'>('individual');
  const [modoEquipeCadastro, setModoEquipeCadastro] = useState<'criar' | 'convite'>('criar');
  const [nomeInstituicaoCadastro, setNomeInstituicaoCadastro] = useState('');
  const [codigoConviteCadastro, setCodigoConviteCadastro] = useState('');
  const [codigoEntrarEquipe, setCodigoEntrarEquipe] = useState('');
  const [entrandoEquipe, setEntrandoEquipe] = useState(false);
  const [instituicaoId, setInstituicaoId] = useState('');
  const [nomeInstituicaoAtual, setNomeInstituicaoAtual] = useState('');
  const [tipoInstituicaoAtual, setTipoInstituicaoAtual] = useState<'individual' | 'profissional'>('individual');
  const [papelUsuario, setPapelUsuario] = useState<'admin' | 'membro'>('admin');
  const [membrosEquipe, setMembrosEquipe] = useState<MembroEquipe[]>([]);
  const [codigoConviteAtual, setCodigoConviteAtual] = useState('');
  const isAdmin = papelUsuario === 'admin';
  const qrRef = useRef<any>(null);
  const vincularContratoNovo = useRef(false);

  useEffect(() => {
    if (segundosReenvio <= 0) return;
    const t = setTimeout(() => setSegundosReenvio((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [segundosReenvio]);

  const [nomeUsuario, setNomeUsuario] = useState('');
  const [emailUsuario, setEmailUsuario] = useState('');
  useEffect(() => { try { Preferencias.removeItemSync('login_email'); } catch { /* preferência antiga opcional */ } }, []);
  const [senhaUsuario, setSenhaUsuario] = useState('');
  const [usuarioLogado, setUsuarioLogado] = useState<string | null>(null);
  useEffect(() => { sairRef.current = sairUsuario; });
  useEffect(() => {
    if (!prazoSessao) return;
    verificarPrazo();
    const timer = setTimeout(verificarPrazo, Math.max(0, prazoSessao - Date.now()));
    const appState = AppState.addEventListener('change', estado => { if (estado === 'active') verificarPrazo(); });
    return () => { clearTimeout(timer); appState.remove(); };
  }, [prazoSessao]);
  const [planoMobile, setPlanoMobile] = useState<{ identidade:string; ativa:boolean; assinatura:{nome:string; codigo:string; expira_em:string|null; limite_equipamentos:number|null; limite_usuarios:number|null; contratos:boolean; equipe:boolean}|null; uso:{equipamentos:number; usuarios:number} }|null>(null);
  const [ownerIdentity,setOwnerIdentity]=useState('');
  const [erroPlanoMobile,setErroPlanoMobile]=useState('');
  const [mostrarPlanoMobile,setMostrarPlanoMobile]=useState(false);
  const [operacoesIdentidade,setOperacoesIdentidade]=useState('');
  const identidadePlano = `${emailLogado}:${instituicaoId}`;
  const consultaPlanoRef = useRef(0);
  async function consultarPlanoMobile(identidade = identidadePlano){
    if (!verificarPrazo()) return;
    const consulta=++consultaPlanoRef.current;
    const prazo=prazoSessaoRef.current;
    try { const p=await requisicaoApi<{allowed:boolean}>('/api/platform/access',{},TEMPO_LONGO_MS);
      if(consultaPlanoRef.current!==consulta||sessaoAtiva.current!==identidade||prazoSessaoRef.current!==prazo||!sessaoVigente(prazo))return;
      setOwnerIdentity(p.allowed?identidade:'');
      if(p.allowed){setPlanoMobile(null);setErroPlanoMobile('');return;}
      const r=await requisicaoApi<Omit<NonNullable<typeof planoMobile>,'identidade'>>('/api/saas/assinatura');
      if(consultaPlanoRef.current===consulta&&sessaoAtiva.current===identidade&&prazoSessaoRef.current===prazo&&sessaoVigente(prazo)){setPlanoMobile({...r,identidade});setErroPlanoMobile('');}
    } catch(e){if(consultaPlanoRef.current===consulta&&sessaoAtiva.current===identidade&&prazoSessaoRef.current===prazo&&sessaoVigente(prazo)){setOwnerIdentity('');setPlanoMobile(null);setErroPlanoMobile(e instanceof Error?e.message:'Não foi possível validar a assinatura.');}}
  }
  useEffect(()=>{if(!API_CENTRAL_ATIVA||!usuarioLogado||!instituicaoId)return;void consultarPlanoMobile();const t=setInterval(()=>void consultarPlanoMobile(),30000);return()=>clearInterval(t);},[identidadePlano,usuarioLogado]);


  // Equipamento exibido sempre atualizado em relação à lista.
  const equipamentoAtual = equipamentoSelecionado
    ? (equipamentos.find((item) => item.id === equipamentoSelecionado.id) ?? equipamentoSelecionado)
    : null;

  async function guardarCache(chave: string, valor: unknown) {
    if (!banco) return;
    await banco.runAsync('INSERT INTO cache_offline (chave, valor, atualizado_em) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor, atualizado_em=excluded.atualizado_em;', chave, JSON.stringify(valor), new Date().toISOString());
  }

  async function lerCache<T>(chave: string): Promise<T | null> {
    if (!banco) return null;
    const row = await banco.getFirstAsync<{ valor: string }>('SELECT valor FROM cache_offline WHERE chave = ?;', chave);
    if (!row) return null;
    try { return JSON.parse(row.valor) as T; } catch { return null; }
  }

  async function enfileirarOperacao(metodo: string, caminho: string, corpo: unknown = {}) {
    if (!banco) throw new Error('Armazenamento offline indisponível.');
    if (!instituicaoId) throw new Error('Instituição não identificada.');
    versaoLocal.current++;
    await banco.runAsync('INSERT INTO fila_sincronizacao (id, metodo, caminho, corpo, criado_em, instituicao_id) VALUES (?, ?, ?, ?, ?, ?);', Crypto.randomUUID(), metodo, caminho, JSON.stringify(corpo), new Date().toISOString(), instituicaoId);
    setPendenciasSync(n => n + 1);
  }

  async function sincronizarFila() {
    if (!API_CENTRAL_ATIVA || !banco || !usuarioLogado || !instituicaoId || sincronizacaoEmCurso.current || credenciaisSegundoPlano.current || !verificarPrazo()) return;
    const identidade = sessaoAtiva.current;
    const aindaAtiva = () => identidade === sessaoAtiva.current && sessaoVigente(prazoSessaoRef.current);
    sincronizacaoEmCurso.current = true;
    try {
      const pendentes = await banco.getAllAsync<{ id: string; metodo: string; caminho: string; corpo: string }>('SELECT id, metodo, caminho, corpo FROM fila_sincronizacao WHERE instituicao_id = ? ORDER BY rowid LIMIT 50;', instituicaoId);
      if (pendentes.length) {
        const atual = await requisicaoApi<Pick<SessaoApi, 'usuario' | 'instituicao'>>('/api/auth/me');
        if (!aindaAtiva() || atual.instituicao.id !== instituicaoId) return;
      }
      for (const op of pendentes) {
        if (!aindaAtiva()) return;
        try {
          await requisicaoApi(op.caminho, { method: op.metodo, ...(op.metodo === 'DELETE' ? {} : { body: op.corpo }) });
          await banco.runAsync('DELETE FROM fila_sincronizacao WHERE id = ?;', op.id);
        } catch (e) {
          if (op.metodo === 'DELETE' && e instanceof ErroApi && e.status === 404 && e.message === 'Registro não encontrado.') {
            await banco.runAsync('DELETE FROM fila_sincronizacao WHERE id = ?;', op.id);
            continue;
          }
          await banco.runAsync('UPDATE fila_sincronizacao SET tentativas = tentativas + 1, ultimo_erro = ? WHERE id = ?;', e instanceof Error ? e.message : 'Falha de conexão', op.id);
          break; // preserva a ordem das operações dependentes
        }
      }
      if (!aindaAtiva()) return;
      const restante = await contarPendencias();
      if (!aindaAtiva()) return;
      setPendenciasSync(restante);
      // Não sobrescreve alterações locais ainda não confirmadas.
      if (restante === 0) await carregarDadosInstituicaoInterno(instituicaoId, true);
    } catch (erro) { console.warn('Sincronização:', erro instanceof Error ? erro.message : 'Falha'); }
    finally { sincronizacaoEmCurso.current = false; }
  }

  async function contarPendencias() {
    if (!banco) return 0;
    const row = await banco.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM fila_sincronizacao WHERE instituicao_id = ?;", instituicaoId);
    return row?.total || 0;
  }

  async function mostrarPendencias() {
    if (!banco) return;
    const linhas = await banco.getAllAsync<{ metodo: string; caminho: string; ultimo_erro: string; instituicao_id: string }>("SELECT metodo,caminho,ultimo_erro,instituicao_id FROM fila_sincronizacao WHERE instituicao_id = ? OR instituicao_id = '' ORDER BY CASE WHEN instituicao_id = '' THEN 1 ELSE 0 END, rowid LIMIT 10;", instituicaoId);
    Alert.alert('Sincronização', linhas.length ? linhas.map(l => l.instituicao_id ? `${l.metodo} ${l.caminho}: ${l.ultimo_erro || 'Aguardando envio'}` : `Operação antiga isolada: ${l.metodo} ${l.caminho} — ${l.ultimo_erro || 'Sem erro registrado'} (instituição não identificada)`).join('\n\n') : 'Nenhuma operação pendente.', [{ text: 'Fechar' }, { text: 'Tentar sincronizar', onPress: () => void sincronizarFila() }, ...(linhas.some(l => !l.instituicao_id) ? [{ text: 'Revisar antigas', onPress: () => void revisarPendenciasAntigas() }] : [])]);
  }

  async function revisarPendenciasAntigas() {
    Alert.alert('Operações antigas isoladas', 'Essas operações não têm instituição identificada. Foram preservadas para revisão e não impedem a sincronização das operações atuais. Não serão atribuídas automaticamente a nenhuma conta.');
  }

  useEffect(() => { if (API_CENTRAL_ATIVA) void servidorAtivo(TEMPO_LONGO_MS).then(setServidorOnline); }, []);

  useEffect(() => {
    let ativo = true;

    async function prepararBanco() {
      try {
        const conexao = await abrirBancoUmaVez();
        if (ativo) setBanco(conexao);
      } catch (erro) {
        console.error('Erro ao preparar o banco do TechTag:', erro);
        if (!API_CENTRAL_ATIVA) Alert.alert('Erro no banco de dados', 'Não foi possível carregar o inventário. Feche e abra o aplicativo novamente.');
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    void prepararBanco();

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    if (!API_CENTRAL_ATIVA || !banco || !usuarioLogado) return;
    void contarPendencias().then(setPendenciasSync).catch(console.warn);
    const timer = setInterval(() => {
      if (!verificarPrazo()) return;
      void servidorAtivo().then(setServidorOnline);
      if (credenciaisSegundoPlano.current) void reautenticarRef.current();
      void sincronizarFila();
    }, 12000);

    void sincronizarFila();
    return () => clearInterval(timer);
  }, [banco, usuarioLogado, instituicaoId]);

  useEffect(() => {
    let ativo = true;
    if (!banco || !emailLogado) { setFotoPerfil(''); return; }
    banco.getFirstAsync<{ valor: string }>('SELECT valor FROM cache_offline WHERE chave = ?;', `fotoPerfil:${emailLogado.toLowerCase()}`)
      .then((row) => { if (ativo && row?.valor) { try { setFotoPerfil(JSON.parse(row.valor)); } catch { setFotoPerfil(row.valor); } } })
      .catch(() => { if (ativo) setFotoPerfil(''); });
    return () => { ativo = false; };
  }, [banco, emailLogado]);

  // LEITURA DE QR CODE: bloqueia leituras repetidas enquanto a câmera permanece no mesmo código.
  function prepararLeitorQr() {
    bloqueioLeituraQr.current = false;
    setQrLido(false);
    setErroLeituraQr('');
  }

  function processarQrCode(valorLido: string) {
    if (bloqueioLeituraQr.current) return;
    bloqueioLeituraQr.current = true;
    setQrLido(true);
    setErroLeituraQr('');

    const valor = valorLido.trim();
    const id = valor.startsWith('TECHTAG:') ? valor.slice('TECHTAG:'.length).trim() : valor;
    const encontrado = equipamentos.find(
      (item) => item.id === id || item.hostname.toLocaleLowerCase() === valor.toLocaleLowerCase(),
    );

    if (encontrado) {
      setEquipamentoSelecionado(encontrado);
      navegarPara('detalhes');
      return;
    }

    setErroLeituraQr('Não encontramos esse equipamento. Confira se a etiqueta pertence ao TechTag ou tente novamente.');
    // Mantém a leitura pausada até a pessoa escolher explicitamente tentar de novo.
  }

  async function carregarDadosInstituicao(idInstituicao: string) {
    try {
      await carregarDadosInstituicaoInterno(idInstituicao);
    } catch (erro) {
      console.error('Erro ao ler dados locais:', erro);
      Alert.alert('Não foi possível ler os dados do dispositivo', `${erro instanceof Error ? erro.message : String(erro)}\n\nFeche totalmente o aplicativo e abra de novo. Se persistir, procure suporte. Não limpe os dados enquanto houver operações pendentes.`);
    }
  }

  async function carregarDadosInstituicaoInterno(idInstituicao: string, usarRede = true) {
    const versao = versaoLocal.current;
    const identidade = sessaoAtiva.current;
    const aindaValido = () => versao === versaoLocal.current && identidade === sessaoAtiva.current && sessaoVigente(prazoSessaoRef.current);
    if (!aindaValido()) return;
    if (API_CENTRAL_ATIVA) {
      let registros: any[]; let historico: Evento[]; let contratosRemotos: Contrato[]; let responsaveisRemotos: Responsavel[];
      let sessao: Pick<SessaoApi, 'usuario' | 'instituicao'>;
      try {
        if (!usarRede) throw new Error('somente cache');
        [registros, historico, contratosRemotos, responsaveisRemotos, sessao] = await Promise.all([
          requisicaoApi<any[]>('/api/equipamentos'), requisicaoApi<Evento[]>('/api/historico'),
          requisicaoApi<Contrato[]>('/api/contratos').catch(e=>{if(e instanceof ErroApi && e.status===403)return [];throw e;}), requisicaoApi<Responsavel[]>('/api/responsaveis'),
          requisicaoApi<Pick<SessaoApi, 'usuario' | 'instituicao'>>('/api/auth/me'),
        ]);
        if (!aindaValido()) return;
        const pendentes = await banco?.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM fila_sincronizacao WHERE instituicao_id = ?;", idInstituicao);
        if (!aindaValido() || sessao.instituicao.id !== idInstituicao || pendentes?.total) return;
        await guardarCache(`equipamentos:${idInstituicao}`, registros);
        await guardarCache(`historico:${idInstituicao}`, historico);
        await guardarCache(`contratos:${idInstituicao}`, contratosRemotos);
        await guardarCache(`responsaveis:${idInstituicao}`, responsaveisRemotos);
        await guardarCache(`sessao:${idInstituicao}`, sessao);
      } catch (erro) {
        if(usarRede && !ehErroDeConexao(erro)) throw erro;
        const [equipamentosCache, historicoCache, contratosCache, responsaveisCache, sessaoCache] = await Promise.all([
          lerCache<any[]>(`equipamentos:${idInstituicao}`), lerCache<Evento[]>(`historico:${idInstituicao}`),
          lerCache<Contrato[]>(`contratos:${idInstituicao}`), lerCache<Responsavel[]>(`responsaveis:${idInstituicao}`),
          lerCache<any>(`sessao:${idInstituicao}`),
        ]);
        if (!equipamentosCache || !sessaoCache) throw new Error('Sem conexão e sem dados locais sincronizados. Conecte-se à internet uma vez para preparar o modo offline.');
        registros = equipamentosCache; historico = historicoCache || []; contratosRemotos = contratosCache || [];
        responsaveisRemotos = responsaveisCache || []; sessao = sessaoCache;
      }
      let membros: MembroEquipe[] = [];
      if (usarRede && sessao.instituicao.tipo === 'profissional') {
        try { membros = await requisicaoApi<MembroEquipe[]>('/api/equipe'); } catch { membros = []; }
      }
      if (!aindaValido()) return;
      setEquipamentos(registros.map(paraEquipamento));
      setEventos(historico.map((h: any) => ({ ...h, criado_em: String(h.criado_em || '') })));
      setContratos(contratosRemotos || []);
      setResponsaveis(responsaveisRemotos || []);
      if (!usarRede) return;
      sessaoAtiva.current = `${sessao.usuario.email}:${sessao.instituicao.id}`;
      setInstituicaoId(sessao.instituicao.id);
      setNomeInstituicaoAtual(sessao.instituicao.nome);
      setTipoInstituicaoAtual(sessao.instituicao.tipo);
      setPapelUsuario(sessao.usuario.papel);
      setUsuarioLogado(sessao.usuario.nome);
      setEmailLogado(sessao.usuario.email);
      setNomePerfil(sessao.usuario.nome);
      setEmailPerfil(sessao.usuario.email);
      setMembrosEquipe(membros);
      setCodigoConviteAtual(sessao.instituicao.codigo_convite || '');
      return;
    }
    if (!banco) return;
    const registros = await banco.getAllAsync<any>(
      'SELECT * FROM equipamentos WHERE instituicao_id = ? ORDER BY rowid DESC;', idInstituicao,
    );
    const historico = await banco.getAllAsync<Evento>(
      'SELECT * FROM historico WHERE instituicao_id = ? ORDER BY criado_em DESC;', idInstituicao,
    );
    const contratosLocais = await banco.getAllAsync<Contrato>(
      'SELECT id, fornecedor, numero, data_inicio, data_vencimento, observacoes, tipo_contrato FROM contratos WHERE instituicao_id = ? ORDER BY data_vencimento ASC;', idInstituicao,
    );
    const responsaveisLocais = await banco.getAllAsync<Responsavel>(
      'SELECT id, nome, email, telefone, setor, unidade FROM responsaveis WHERE instituicao_id = ? ORDER BY nome COLLATE NOCASE;', idInstituicao,
    );
    const inst = await banco.getFirstAsync<{ id: string; nome: string; tipo: 'individual' | 'profissional'; codigo_convite: string | null }>(
      'SELECT id, nome, tipo, codigo_convite FROM instituicoes WHERE id = ?;', idInstituicao,
    );
    const membros = await banco.getAllAsync<MembroEquipe>(
      "SELECT id, nome, email, papel FROM usuarios WHERE instituicao_id = ? ORDER BY CASE papel WHEN 'admin' THEN 0 ELSE 1 END, nome;", idInstituicao,
    );
    if (!aindaValido()) return;
    setEquipamentos(registros.map(paraEquipamento));
    setEventos(historico);
    setContratos(contratosLocais);
    setResponsaveis(responsaveisLocais);
    setInstituicaoId(idInstituicao);
    setNomeInstituicaoAtual(inst?.nome || 'Minha instituição');
    setTipoInstituicaoAtual(inst?.tipo || 'individual');
    setMembrosEquipe(membros);
    setCodigoConviteAtual(inst?.codigo_convite || '');
  }

  async function obterCodigoConvite(id: string) {
    const row = await banco?.getFirstAsync<{ codigo_convite: string | null }>('SELECT codigo_convite FROM instituicoes WHERE id = ?;', id);
    return row?.codigo_convite || 'não disponível';
  }

  function gerarCodigoConvite() {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let codigo = '';
    for (let i = 0; i < 6; i++) codigo += caracteres[Math.floor(Math.random() * caracteres.length)];
    return codigo;
  }

  // AUTENTICAÇÃO

  async function gerarSalt(): Promise<string> {
    const bytes = await Crypto.getRandomBytesAsync(16);

    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  async function calcularHash(
    salt: string,
    senha: string,
  ): Promise<string> {
    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${salt}:${senha}`,
    );
  }

  async function cadastrarUsuario() {
    if (entrando) return;
    if (!banco) {
      Alert.alert('Aguarde', 'O banco de dados ainda está carregando.');
      return;
    }

    const nome = nomeUsuario.trim();
    const email = emailUsuario.trim().toLowerCase();

    if (!nome || !email || !senhaUsuario) {
      Alert.alert('Campos obrigatórios', 'Preencha nome, e-mail e senha.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('E-mail inválido', 'Informe um e-mail válido.');
      return;
    }

    if (!avaliarSenha(senhaUsuario).valida) {
      Alert.alert('Senha fraca', MENSAGEM_SENHA_FRACA);
      return;
    }


    if (API_CENTRAL_ATIVA) {
      try {
        const codigoConvite = tipoContaCadastro === 'profissional' && modoEquipeCadastro === 'convite' ? codigoConviteCadastro.trim().toUpperCase() : undefined;
        if (tipoContaCadastro === 'profissional' && modoEquipeCadastro === 'criar' && !nomeInstituicaoCadastro.trim()) { Alert.alert('Instituição obrigatória', 'Informe o nome da empresa, escola ou órgão.'); return; }
        if (modoEquipeCadastro === 'convite' && !codigoConvite) { Alert.alert('Código obrigatório', 'Informe o código de convite da instituição.'); return; }
        const sessao = await requisicaoApi<SessaoApi>('/api/auth/register', { method: 'POST', body: JSON.stringify({ nome, email, senha: senhaUsuario, tipo: tipoContaCadastro, nomeInstituicao: nomeInstituicaoCadastro.trim(), ...(codigoConvite ? { codigoConvite } : {}) }) }, TEMPO_LONGO_MS);
        await guardarCache(`sessao:${sessao.instituicao.id}`, sessao);
        const saltOffline = await gerarSalt();
        const hashOffline = await calcularHash(saltOffline, senhaUsuario);
        await banco?.runAsync('INSERT INTO autenticacao_offline (email, salt, senha_hash, sessao, atualizado_em) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, senha_hash=excluded.senha_hash, sessao=excluded.sessao, atualizado_em=excluded.atualizado_em;', sessao.usuario.email, saltOffline, hashOffline, JSON.stringify(sessao), new Date().toISOString());
        iniciarSessao(sessao.token);
        aplicarSessaoLocal(sessao);
        try { await carregarDadosInstituicaoInterno(sessao.instituicao.id, false); } catch { /* cache ainda não preparado */ }
        if (!verificarPrazo()) return;
        void carregarDadosInstituicao(sessao.instituicao.id);
        setNomeUsuario(''); setEmailUsuario(''); setSenhaUsuario(''); setNomeInstituicaoCadastro(''); setCodigoConviteCadastro(''); navegarPara('inicio');
        Alert.alert('Cadastro concluído', sessao.instituicao.codigo_convite ? `Instituição ${sessao.instituicao.nome} criada e salva no banco central.\nCódigo de convite: ${sessao.instituicao.codigo_convite}` : `Conta criada para ${sessao.instituicao.nome} e salva no banco central.`);
      } catch (erro) { Alert.alert('Não foi possível cadastrar', erro instanceof Error ? erro.message : 'Verifique os dados e tente novamente.'); }
      return;
    }

    try {
      const jaExiste = await banco!.getFirstAsync<{ id: string }>('SELECT id FROM usuarios WHERE email = ? COLLATE NOCASE;', email);
      if (jaExiste) { Alert.alert('E-mail já cadastrado', 'Entre com sua conta existente ou use outro e-mail.'); return; }
      const salt = await gerarSalt();
      const hash = await calcularHash(salt, senhaUsuario);

      const agora = new Date().toISOString();
      const usuarioId = Crypto.randomUUID();
      let idInstituicao = '';
      let nomeInstituicao = '';
      let papel: 'admin' | 'membro' = 'admin';
      if (tipoContaCadastro === 'profissional' && modoEquipeCadastro === 'convite') {
        const codigo = codigoConviteCadastro.trim().toUpperCase();
        if (!codigo) { Alert.alert('Código obrigatório', 'Informe o código de convite da instituição.'); return; }
        const instituicao = await banco!.getFirstAsync<{ id: string; nome: string; tipo: string; limite: number }>(
          'SELECT id, nome, tipo, limite FROM instituicoes WHERE codigo_convite = ? COLLATE NOCASE;', codigo,
        );
        if (!instituicao || instituicao.tipo !== 'profissional') { Alert.alert('Convite inválido', 'Não encontramos uma instituição profissional com esse código.'); return; }
        const total = await banco!.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM usuarios WHERE instituicao_id = ?;', instituicao.id);
        if ((total?.total || 0) >= 4) { Alert.alert('Equipe completa', 'Esta instituição já atingiu o limite de 4 membros.'); return; }
        idInstituicao = instituicao.id; nomeInstituicao = instituicao.nome; papel = 'membro';
      } else {
        if (tipoContaCadastro === 'profissional' && !nomeInstituicaoCadastro.trim()) {
          Alert.alert('Instituição obrigatória', 'Informe o nome da empresa, escola ou órgão.'); return;
        }
        idInstituicao = Crypto.randomUUID();
        nomeInstituicao = tipoContaCadastro === 'profissional' ? nomeInstituicaoCadastro.trim() : `${nome} (individual)`;
        const codigo = tipoContaCadastro === 'profissional' ? gerarCodigoConvite() : null;
        await banco!.runAsync(
          'INSERT INTO instituicoes (id, nome, tipo, limite, codigo_convite, criado_em) VALUES (?, ?, ?, ?, ?, ?);',
          idInstituicao, nomeInstituicao, tipoContaCadastro, tipoContaCadastro === 'profissional' ? 4 : 1, codigo, agora,
        );
      }
      await banco!.runAsync(
        `INSERT INTO usuarios (id, nome, email, salt, senha_hash, criado_em, instituicao_id, papel)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        usuarioId, nome, email, salt, hash, agora, idInstituicao, papel,
      );
      iniciarSessao();
      setUsuarioLogado(nome); setEmailLogado(email); setNomePerfil(nome); setEmailPerfil(email);
      setPapelUsuario(papel);
      await carregarDadosInstituicao(idInstituicao);
      if (!verificarPrazo()) return;
      setNomeUsuario(''); setEmailUsuario(''); setSenhaUsuario('');
      setNomeInstituicaoCadastro(''); setCodigoConviteCadastro(''); navegarPara('inicio');
      Alert.alert('Cadastro concluído', (papel === 'admin'
        ? (tipoContaCadastro === 'profissional' ? `Instituição ${nomeInstituicao} criada. Código de convite: ${await obterCodigoConvite(idInstituicao)}` : 'Sua conta individual foi criada.')
        : `Você entrou na instituição ${nomeInstituicao} como membro.`));
    } catch (erro) {
      console.error('Erro ao cadastrar usuário:', erro);

      Alert.alert(
        'Não foi possível cadastrar',
        'Este e-mail pode já estar cadastrado. Confira os dados e tente novamente.',
      );
    }
  }

  function aplicarSessaoLocal(sessao: SessaoApi) {
    if (!verificarPrazo()) return;
    sessaoAtiva.current = `${sessao.usuario.email}:${sessao.instituicao.id}`;
    const expiracaoToken = tokenExpiraEm(sessao.token);
    configurarToken(expiracaoToken && expiracaoToken > Date.now() ? sessao.token : null, prazoSessaoRef.current);
    setUsuarioLogado(sessao.usuario.nome); setEmailLogado(sessao.usuario.email); setNomePerfil(sessao.usuario.nome); setEmailPerfil(sessao.usuario.email);
    setPapelUsuario(sessao.usuario.papel); setInstituicaoId(sessao.instituicao.id); setNomeInstituicaoAtual(sessao.instituicao.nome);
    setTipoInstituicaoAtual(sessao.instituicao.tipo); setCodigoConviteAtual(sessao.instituicao.codigo_convite || '');
  }

  /** Guarda a credencial (só o hash) e a sessão para o login imediato nos próximos acessos. */
  async function salvarCredencialOffline(sessao: SessaoApi, senha: string) {
    const salt = await gerarSalt();
    const hash = await calcularHash(salt, senha);
    await banco?.runAsync('INSERT INTO autenticacao_offline (email, salt, senha_hash, sessao, atualizado_em) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, senha_hash=excluded.senha_hash, sessao=excluded.sessao, atualizado_em=excluded.atualizado_em;', sessao.usuario.email, salt, hash, JSON.stringify(sessao), new Date().toISOString());
  }

  /** Depois do login imediato, confirma a conta no servidor (token novo, papel e instituição atuais) e sincroniza. */
  async function reautenticarEmSegundoPlano() {
    const credencial = credenciaisSegundoPlano.current;
    if (!credencial || reautenticando.current || !banco || !verificarPrazo()) return;
    reautenticando.current = true;
    try {
      const sessao = await requisicaoApi<SessaoApi>('/api/auth/login', { method: 'POST', body: JSON.stringify(credencial) }, TEMPO_LONGO_MS);
      if (credenciaisSegundoPlano.current !== credencial || !verificarPrazo()) return;
      await guardarCache(`sessao:${sessao.instituicao.id}`, sessao);
      await salvarCredencialOffline(sessao, credencial.senha);
      if (credenciaisSegundoPlano.current !== credencial || !verificarPrazo()) return;
      credenciaisSegundoPlano.current = null;
      // A confirmation can shorten the original deadline, but never extend it.
      definirPrazo(limitarPrazoSessao(prazoSessaoRef.current, sessao.token));
      if (!verificarPrazo()) return;
      aplicarSessaoLocal(sessao);
      void consultarPlanoMobile(sessaoAtiva.current);

      // Só atualiza a tela com os dados do servidor se não houver alterações offline esperando envio (para não sobrescrevê-las).
      // O próximo ciclo usa a instituição e a sessão atualizadas.
    } catch (erro) {
      if (credenciaisSegundoPlano.current !== credencial || !(erro instanceof ErroApi) || ![401, 403].includes(erro.status)) return;
      credenciaisSegundoPlano.current = null;
      const prazo = prazoSessaoRef.current;
      await banco.runAsync('DELETE FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', credencial.email);
      if (prazoSessaoRef.current !== prazo || !verificarPrazo()) return;
      Alert.alert('Entre novamente', `${erro instanceof Error ? erro.message : 'O servidor não reconheceu esta conta.'}\n\nSua sessão neste aparelho foi encerrada. Se a conta foi criada só neste aparelho (modo local), ela não existe no banco central.`);
      sairUsuario();
    } finally {
      reautenticando.current = false;
    }
  }

  useEffect(() => { reautenticarRef.current = reautenticarEmSegundoPlano; });

  async function entrarUsuario() {
    if (entrando) return;
    setAvisoSessao('');
    if (!banco) {
      Alert.alert('Aguarde', 'O banco de dados ainda está carregando.');
      return;
    }

    const email = emailUsuario.trim().toLowerCase();

    if (!email || !senhaUsuario) {
      Alert.alert('Campos obrigatórios', 'Informe o e-mail e a senha.');
      return;
    }

    if (API_CENTRAL_ATIVA) {
      setEntrando(true);
      try {
        // Login imediato: se este aparelho já conhece a conta, entra na hora com a sessão salva e confirma com o servidor em segundo plano.
        const local = await banco.getFirstAsync<{ salt: string; senha_hash: string; sessao: string }>('SELECT salt, senha_hash, sessao FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', email);
        if (local && (await calcularHash(local.salt, senhaUsuario)) === local.senha_hash) {
          const sessaoSalva = JSON.parse(local.sessao) as SessaoApi;
          iniciarSessao();
          credenciaisSegundoPlano.current = { email, senha: senhaUsuario };
          aplicarSessaoLocal(sessaoSalva);
          try { await carregarDadosInstituicaoInterno(sessaoSalva.instituicao.id, false); } catch { /* ainda sem cache: os dados chegam na sincronização */ }
          if (!verificarPrazo()) return;
          setEmailUsuario(''); setSenhaUsuario(''); navegarPara('inicio');
          void reautenticarRef.current();
          return;
        }
        // Primeiro acesso neste aparelho (ou senha diferente da salva): precisa confirmar com o servidor.
        setDicaPrimeiroAcesso(true);
        const sessao = await requisicaoApi<SessaoApi>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, senha: senhaUsuario }) }, TEMPO_LONGO_MS);
        await guardarCache(`sessao:${sessao.instituicao.id}`, sessao);
        await salvarCredencialOffline(sessao, senhaUsuario);
        iniciarSessao(sessao.token);
        aplicarSessaoLocal(sessao);
        void carregarDadosInstituicao(sessao.instituicao.id);
  
        setEmailUsuario(''); setSenhaUsuario(''); navegarPara('inicio');
      } catch (erro) {
        const mensagem = erro instanceof Error ? erro.message : 'E-mail ou senha inválidos.';
        Alert.alert('Login não realizado', ehErroDeConexao(erro)
          ? 'Primeiro acesso neste aparelho: é preciso conexão com o servidor. Verifique a internet e tente de novo (se o servidor estava em repouso, aguarde 1 minuto).'
          : mensagem);
      } finally {
        setEntrando(false);
        setDicaPrimeiroAcesso(false);
      }
      return;
    }

    try {
      const usuario = await banco!.getFirstAsync<{
        id: string;
        nome: string;
        email: string;
        salt: string;
        senha_hash: string;
        instituicao_id: string | null;
        papel: 'admin' | 'membro';
      }>(
        `SELECT id, nome, email, salt, senha_hash, instituicao_id, papel
         FROM usuarios
         WHERE email = ?;`,
        email,
      );

      const hash = usuario
        ? await calcularHash(usuario.salt, senhaUsuario)
        : '';

      if (!usuario || hash !== usuario.senha_hash) {
        Alert.alert(
          'Login não realizado',
          'E-mail ou senha incorretos.',
        );
        return;
      }

      let idInstituicao = usuario.instituicao_id || '';
      // Compatibilidade: converte inventário legado sem instituição para um espaço individual do primeiro usuário autenticado.
      if (!idInstituicao) {
        // Cada conta sem instituição recebe um espaço novo; não reutiliza instituições pelo nome.
        idInstituicao = Crypto.randomUUID();
        await banco!.runAsync("INSERT INTO instituicoes (id, nome, tipo, limite, codigo_convite, criado_em) VALUES (?, ?, 'individual', 1, NULL, ?);", idInstituicao, `${usuario.nome} (individual)`, new Date().toISOString());
        await banco!.runAsync("UPDATE usuarios SET instituicao_id = ?, papel = 'admin' WHERE id = ?;", idInstituicao, usuario.id);
        await banco!.runAsync("UPDATE equipamentos SET instituicao_id = ? WHERE instituicao_id IS NULL OR instituicao_id = '';", idInstituicao);
        await banco!.runAsync("UPDATE historico SET instituicao_id = ? WHERE instituicao_id IS NULL OR instituicao_id = '';", idInstituicao);
      }
      iniciarSessao();
      setPapelUsuario(usuario.instituicao_id ? (usuario.papel || 'admin') : 'admin');
      await carregarDadosInstituicao(idInstituicao);
      if (!verificarPrazo()) return;
      setUsuarioLogado(usuario.nome);
      setEmailLogado(usuario.email);
      setNomePerfil(usuario.nome);
      setEmailPerfil(usuario.email);
      setEmailUsuario('');
      setSenhaUsuario('');
      navegarPara('inicio');
    } catch (erro) {
      console.error('Erro ao entrar:', erro);

      Alert.alert(
        'Erro',
        'Não foi possível realizar o login. Tente novamente.',
      );
    }
  }

  function sairUsuario() {
    definirPrazo(0); versaoLocal.current++; consultaPlanoRef.current++;
    setAvisoSessao(''); setMostrarSenha(false); setTemaAberto(false); setTrocaSenhaLogado(false);
    setCodigoEnviado(false); setCodigoVerificado(false); setCodigoRecuperacao(''); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao('');
    sessaoAtiva.current = '';
    credenciaisSegundoPlano.current = null;
    configurarToken(null);
    setOwnerIdentity(''); setPlanoMobile(null); setMostrarPlanoMobile(false); setErroPlanoMobile(''); setOperacoesIdentidade('');
    setUsuarioLogado(null);
    setEmailLogado('');
    setNomePerfil('');
    setEmailPerfil('');
    setFotoPerfil('');
    setInstituicaoId(''); setNomeInstituicaoAtual(''); setMembrosEquipe([]); setPapelUsuario('admin');
    setEquipamentos([]); setEventos([]); setContratos([]); setResponsaveis([]); setEquipamentoSelecionado(null);
    setMenuAberto(false);
    setPendenciasSync(0);
    setEmailUsuario('');
    setSenhaUsuario('');
    navegarPara('login');
  }

  async function salvarPerfil() {
    if ((!banco) || !emailLogado || !verificarPrazo()) return;
    const prazo = prazoSessaoRef.current;
    const nome = nomePerfil.trim();
    const email = emailPerfil.trim().toLowerCase();
    if (nome.length < 3 || nome.length > LIMITES.nome) {
      Alert.alert('Nome inválido', `Informe um nome com 3 a ${LIMITES.nome} caracteres.`);
      return;
    }
    if (!EMAIL_VALIDO.test(email) || email.length > LIMITES.email) {
      Alert.alert('E-mail inválido', 'Informe um e-mail válido, por exemplo nome@empresa.com.');
      return;
    }
    if (nome === (usuarioLogado ?? '') && email === emailLogado.toLowerCase()) {
      Alert.alert('Nada para salvar', 'Os dados do perfil não foram alterados.');
      return;
    }
    try {
      if (API_CENTRAL_ATIVA) {
        await requisicaoApi('/api/auth/me', { method: 'PATCH', body: JSON.stringify({ nome, email }) });
      } else {
        await banco!.runAsync('UPDATE usuarios SET nome = ?, email = ? WHERE email = ?;', nome, email, emailLogado);
      }
      const cacheAuth = await banco!.getFirstAsync<{ salt: string; senha_hash: string; sessao: string }>(
        'SELECT salt, senha_hash, sessao FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', emailLogado,
      );
      if (cacheAuth && email !== emailLogado.toLowerCase()) {
        let sessaoCache: any = {};
        try { sessaoCache = JSON.parse(cacheAuth.sessao); } catch { sessaoCache = {}; }
        if (sessaoCache.usuario) { sessaoCache.usuario.nome = nome; sessaoCache.usuario.email = email; }
        await banco!.runAsync(
          'INSERT INTO autenticacao_offline (email,salt,senha_hash,sessao,atualizado_em) VALUES (?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET salt=excluded.salt,senha_hash=excluded.senha_hash,sessao=excluded.sessao,atualizado_em=excluded.atualizado_em;',
          email, cacheAuth.salt, cacheAuth.senha_hash, JSON.stringify(sessaoCache), new Date().toISOString(),
        );
        await banco!.runAsync('DELETE FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', emailLogado);
        await banco!.runAsync('UPDATE cache_offline SET chave = ? WHERE chave = ?;', `fotoPerfil:${email}`, `fotoPerfil:${emailLogado.toLowerCase()}`);
      } else if (cacheAuth) {
        let sessaoCache: any = {};
        try { sessaoCache = JSON.parse(cacheAuth.sessao); } catch { sessaoCache = {}; }
        if (sessaoCache.usuario) { sessaoCache.usuario.nome = nome; sessaoCache.usuario.email = email; }
        await banco!.runAsync('UPDATE autenticacao_offline SET sessao=?, atualizado_em=? WHERE email=? COLLATE NOCASE;', JSON.stringify(sessaoCache), new Date().toISOString(), emailLogado);
      }
      if (prazoSessaoRef.current !== prazo || !verificarPrazo()) return;
      setUsuarioLogado(nome);
      setEmailLogado(email);
      setNomePerfil(nome);
      setEmailPerfil(email);
      Alert.alert('Perfil atualizado', API_CENTRAL_ATIVA ? 'Seus dados foram salvos no servidor.' : 'Seus dados foram salvos neste dispositivo.');
    } catch (e) {
      Alert.alert('Não foi possível salvar', 'Este e-mail pode já estar em uso. Confira e tente novamente.');
    }
  }


  async function selecionarFotoPerfil() {
    try {
      const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissao.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso às fotos para escolher uma imagem de perfil.');
        return;
      }
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });
      if (resultado.canceled || !resultado.assets?.[0]?.uri) return;
      let uri = resultado.assets[0].uri;
      if (FileSystem.documentDirectory) {
        const destino = `${FileSystem.documentDirectory}perfil-${(emailLogado || 'usuario').replace(/[^a-z0-9]/gi, '_')}.jpg`;
        try { await FileSystem.copyAsync({ from: uri, to: destino }); uri = destino; } catch { /* mantém URI selecionada se a cópia não for suportada */ }
      }
      setFotoPerfil(uri);
      if (banco && emailLogado) await guardarCache(`fotoPerfil:${emailLogado.toLowerCase()}`, uri);
      Alert.alert('Foto atualizada', 'A foto de perfil foi salva neste dispositivo.');
    } catch {
      Alert.alert('Não foi possível escolher a foto', 'Tente novamente e confira as permissões de fotos do aplicativo.');
    }
  }

  async function removerFotoPerfil() {
    setFotoPerfil('');
    if (banco && emailLogado) await banco.runAsync('DELETE FROM cache_offline WHERE chave = ?;', `fotoPerfil:${emailLogado.toLowerCase()}`);
  }

  async function solicitarRecuperacaoSenha() {
    if (enviandoCodigo || segundosReenvio > 0) return;
    const email = emailRecuperacao.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(email)) {
      Alert.alert('E-mail inválido', 'Informe o e-mail usado no cadastro.');
      return;
    }
    setEnviandoCodigo(true);
    try {
      if (API_CENTRAL_ATIVA) await requisicaoApi('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }, TEMPO_LONGO_MS);
      else await enviarCodigoLocal(email);
      setEmailRecuperacao(email);
      setCodigoRecuperacao('');
      setCodigoVerificado(false);
      setCodigoEnviado(true);
      setSegundosReenvio(60);
    } catch (erro) {
      Alert.alert('Não foi possível enviar o código', erro instanceof Error ? erro.message : 'Tente novamente.');
    } finally {
      setEnviandoCodigo(false);
    }
  }

  /** Troca de senha de quem já está logado: exige confirmar um código enviado ao e-mail da conta. */
  function iniciarTrocaSenha() {
    setEmailRecuperacao(emailLogado);
    setCodigoEnviado(false); setCodigoVerificado(false); setCodigoRecuperacao('');
    setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); setSegundosReenvio(0);
    setTrocaSenhaLogado(true);
    navegarPara('recuperarSenha');
  }

  function usarOutroEmailRecuperacao() {
    setCodigoEnviado(false); setCodigoVerificado(false); setCodigoRecuperacao(''); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); setSegundosReenvio(0);
  }

  async function redefinirSenhaRecuperada() {
    if (!API_CENTRAL_ATIVA || redefinindoSenha) return;
    const email = emailRecuperacao.trim().toLowerCase();
    if (!/^\d{6}$/.test(codigoRecuperacao.trim())) {
      Alert.alert('Código incompleto', 'Digite o código de 6 dígitos que enviamos por e-mail.');
      return;
    }
    if (!avaliarSenha(novaSenhaRecuperacao).valida) {
      Alert.alert('Nova senha fraca', MENSAGEM_SENHA_FRACA);
      return;
    }
    if (novaSenhaRecuperacao !== confirmarSenhaRecuperacao) {
      Alert.alert('Senhas diferentes', 'A confirmação precisa ser igual à nova senha.');
      return;
    }
    setRedefinindoSenha(true);
    try {
      await requisicaoApi('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, codigo: codigoRecuperacao.trim(), novaSenha: novaSenhaRecuperacao }) });
      // A senha antiga não pode mais abrir o app offline neste dispositivo.
      try { await banco?.runAsync('DELETE FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', email); } catch { /* cache local é opcional */ }
      setEmailUsuario(email);
      setSenhaUsuario('');
      setEmailRecuperacao(''); setCodigoRecuperacao(''); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); setCodigoEnviado(false); setCodigoVerificado(false); setSegundosReenvio(0);
      if (trocaSenhaLogado) { setTrocaSenhaLogado(false); sairUsuario(); }
      navegarPara('login');
      Alert.alert('Senha redefinida', 'Sua senha foi alterada. Entre com a nova senha.');
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : 'O código pode ter expirado ou estar incorreto.';
      if (/c[óo]digo/i.test(mensagem)) setCodigoVerificado(false);
      Alert.alert('Não foi possível redefinir a senha', mensagem);
    } finally {
      setRedefinindoSenha(false);
    }
  }

  // ---------- recuperação de senha local (e-mail enviado pelo EmailJS, sem API própria) ----------

  async function limparCodigoRecuperacao(usuarioId: string) {
    await banco!.runAsync("UPDATE usuarios SET recuperacao_salt = '', recuperacao_hash = '', recuperacao_expira = 0, recuperacao_tentativas = 0 WHERE id = ?;", usuarioId);
  }

  /** Gera um código de 6 dígitos (guardado só como hash, validade de 15 min) e o envia por e-mail via EmailJS. */
  async function enviarCodigoLocal(email: string) {
    const serviceId = process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID;
    const templateId = process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID;
    const chavePublica = process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY;
    if (!serviceId || !templateId || !chavePublica) {
      throw new Error('O envio de e-mail ainda não está configurado. Defina EXPO_PUBLIC_EMAILJS_SERVICE_ID, EXPO_PUBLIC_EMAILJS_TEMPLATE_ID e EXPO_PUBLIC_EMAILJS_PUBLIC_KEY no arquivo .env e reinicie com "npx expo start -c" (veja docs/RECUPERACAO-EMAIL.md).');
    }
    if (!banco) throw new Error('O banco de dados ainda está sendo preparado.');
    const usuario = await banco.getFirstAsync<{ id: string; nome: string }>('SELECT id, nome FROM usuarios WHERE email = ? COLLATE NOCASE;', email);
    if (!usuario) return; // não revela se o e-mail existe
    const bytes = await Crypto.getRandomBytesAsync(4);
    const numero = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
    const codigo = String(numero % 1000000).padStart(6, '0');
    const salt = await gerarSalt();
    const hash = await calcularHash(salt, codigo);
    await banco.runAsync('UPDATE usuarios SET recuperacao_salt = ?, recuperacao_hash = ?, recuperacao_expira = ?, recuperacao_tentativas = 0 WHERE id = ?;', salt, hash, Date.now() + 15 * 60000, usuario.id);
    const controlador = new AbortController();
    const timer = setTimeout(() => controlador.abort(), 20000);
    try {
    const resposta = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      signal: controlador.signal,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId, template_id: templateId, user_id: chavePublica,
        template_params: { to_email: email, to_name: usuario.nome, codigo, validade: '15 minutos', app_name: 'TechTag' },
      }),
    });
    if (!resposta.ok) {
      const detalhe = (await resposta.text()).slice(0, 140);
      throw new Error(`Não foi possível enviar o e-mail (${detalhe || resposta.status}). Confira as chaves do EmailJS.`);
    }
    } catch (erro) {
      await limparCodigoRecuperacao(usuario.id);
      throw erro;
    } finally { clearTimeout(timer); }
  }

  /** Confere o código local: validade, no máximo 5 tentativas e hash. */
  async function conferirCodigoLocal(email: string, codigo: string): Promise<{ ok: boolean; id?: string; mensagem?: string }> {
    if (!banco) return { ok: false, mensagem: 'O banco de dados ainda está sendo preparado.' };
    const u = await banco.getFirstAsync<{ id: string; recuperacao_salt: string; recuperacao_hash: string; recuperacao_expira: number; recuperacao_tentativas: number }>(
      'SELECT id, recuperacao_salt, recuperacao_hash, recuperacao_expira, recuperacao_tentativas FROM usuarios WHERE email = ? COLLATE NOCASE;', email,
    );
    if (!u || !u.recuperacao_hash) return { ok: false, mensagem: 'Código inválido ou já utilizado. Solicite um novo código.' };
    if (Date.now() > u.recuperacao_expira) { await limparCodigoRecuperacao(u.id); return { ok: false, mensagem: 'O código expirou. Solicite um novo código.' }; }
    if (u.recuperacao_tentativas >= 5) { await limparCodigoRecuperacao(u.id); return { ok: false, mensagem: 'Muitas tentativas incorretas. Solicite um novo código.' }; }
    if ((await calcularHash(u.recuperacao_salt, codigo.trim())) !== u.recuperacao_hash) {
      await banco.runAsync('UPDATE usuarios SET recuperacao_tentativas = recuperacao_tentativas + 1 WHERE id = ?;', u.id);
      return { ok: false, mensagem: `Código incorreto. Restam ${Math.max(0, 4 - u.recuperacao_tentativas)} tentativa(s).` };
    }
    return { ok: true, id: u.id };
  }

  /** Passo 2 da recuperação: confere o código antes de liberar a tela de nova senha. */
  async function verificarCodigoRecuperacao() {
    if (!/^\d{6}$/.test(codigoRecuperacao.trim())) { Alert.alert('Código incompleto', 'Digite o código de 6 dígitos que enviamos por e-mail.'); return; }
    if (verificandoCodigo) return;
    setVerificandoCodigo(true);
    try {
      if (API_CENTRAL_ATIVA) {
        await requisicaoApi('/api/auth/verify-reset-code', { method: 'POST', body: JSON.stringify({ email: emailRecuperacao.trim().toLowerCase(), codigo: codigoRecuperacao.trim() }) }, TEMPO_LONGO_MS);
        setCodigoVerificado(true);
        return;
      }
      const resultado = await conferirCodigoLocal(emailRecuperacao.trim().toLowerCase(), codigoRecuperacao);
      if (!resultado.ok) { Alert.alert('Código incorreto', resultado.mensagem); return; }
      setCodigoVerificado(true);
    } catch (erro) {
      Alert.alert('Não foi possível verificar o código', erro instanceof Error ? erro.message : 'Tente novamente.');
    } finally { setVerificandoCodigo(false); }
  }

  async function redefinirSenhaLocal() {
    if (!banco || redefinindoSenha) return;
    const email = emailRecuperacao.trim().toLowerCase();
    if (!avaliarSenha(novaSenhaRecuperacao).valida) { Alert.alert('Nova senha fraca', MENSAGEM_SENHA_FRACA); return; }
    if (novaSenhaRecuperacao !== confirmarSenhaRecuperacao) { Alert.alert('Senhas diferentes', 'A confirmação precisa ser igual à nova senha.'); return; }
    setRedefinindoSenha(true);
    try {
      const resultado = await conferirCodigoLocal(email, codigoRecuperacao);
      if (!resultado.ok) { setCodigoVerificado(false); Alert.alert('Não foi possível redefinir', resultado.mensagem); return; }
      const salt = await gerarSalt();
      const hash = await calcularHash(salt, novaSenhaRecuperacao);
      await banco.runAsync('UPDATE usuarios SET salt = ?, senha_hash = ? WHERE id = ?;', salt, hash, resultado.id!);
      await limparCodigoRecuperacao(resultado.id!); // uso único
      setEmailUsuario(email); setSenhaUsuario('');
      setEmailRecuperacao(''); setCodigoRecuperacao(''); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); setCodigoEnviado(false); setCodigoVerificado(false); setSegundosReenvio(0);
      if (trocaSenhaLogado) { setTrocaSenhaLogado(false); sairUsuario(); }
      navegarPara('login');
      Alert.alert('Senha redefinida', 'Sua senha foi alterada. Entre com a nova senha.');
    } catch (erro) {
      Alert.alert('Não foi possível redefinir', erro instanceof Error ? erro.message : 'Tente novamente.');
    } finally {
      setRedefinindoSenha(false);
    }
  }

  const [temaAberto, setTemaAberto] = useState(false);

  function limparFormularioContrato() {
    setContratoTipo('locacao'); setContratoFornecedor(''); setContratoNumero(''); setContratoInicio(''); setContratoVencimento('');
    setContratoObservacoes(''); setContratoEditandoId(null);
  }

  function iniciarEdicaoContrato(item: Contrato) {
    if (!isAdmin) { Alert.alert('Acesso restrito', 'Somente o administrador pode criar, editar ou excluir contratos.'); return; }
    setContratoTipo(tipoContrato(item.tipo_contrato)); setContratoEditandoId(item.id); setContratoFornecedor(item.fornecedor || ''); setContratoNumero(item.numero || '');
    setContratoInicio(dataApiParaTela(item.data_inicio)); setContratoVencimento(dataApiParaTela(item.data_vencimento));
    setContratoObservacoes(item.observacoes || '');
  }

  async function salvarContrato() {
    if(API_CENTRAL_ATIVA && !planoMobile?.assinatura?.contratos){Alert.alert('Recurso indisponível','Seu plano não inclui contratos.');return;}
    if (!isAdmin) { Alert.alert('Acesso restrito', 'Somente o administrador pode criar, editar ou excluir contratos.'); return; }
    if (!banco || !instituicaoId) return;
    const fornecedor = contratoFornecedor.trim(), numero = contratoNumero.trim();
    const inicio = dataTelaParaApi(contratoInicio), vencimentoContrato = dataTelaParaApi(contratoVencimento);
    if (!fornecedor || !numero || !inicio || !vencimentoContrato) {
      Alert.alert('Campos obrigatórios', 'Informe fornecedor, número, data de início e data de vencimento. Use DD/MM/AAAA nas datas.');
      return;
    }
    if (vencimentoContrato < inicio) {
      Alert.alert('Datas inválidas', 'A data de vencimento não pode ser anterior à data de início.');
      return;
    }
    const id = contratoEditandoId || Crypto.randomUUID();
    const idFinal = id;
    const tipoFinal = vincularContratoNovo.current ? 'locacao' : contratoTipo;
    if(contratoEditandoId&&tipoFinal!=='locacao'&&equipamentos.some(e=>e.tipo==='Locado'&&e.contratoId===contratoEditandoId)){Alert.alert('Contrato vinculado','Este contrato deve continuar como locação enquanto houver equipamentos locados vinculados.');return;}
    const dados = { fornecedor, numero, tipo_contrato:tipoFinal, data_inicio: inicio, data_vencimento: vencimentoContrato, observacoes: contratoObservacoes.trim() };
    try {
      if (API_CENTRAL_ATIVA) {
        const salvo: Contrato = { id, ...dados };
        await enfileirarOperacao(contratoEditandoId ? 'PATCH' : 'POST', contratoEditandoId ? `/api/contratos/${id}` : '/api/contratos', { id, ...dados });
        setContratos((atual) => contratoEditandoId ? atual.map((c) => c.id === id ? salvo : c) : [salvo, ...atual]);
      } else if (contratoEditandoId) {
        await banco.runAsync('UPDATE contratos SET fornecedor=?, numero=?, tipo_contrato=?, data_inicio=?, data_vencimento=?, observacoes=? WHERE id=? AND instituicao_id=?;', fornecedor, numero, tipoFinal, inicio, vencimentoContrato, contratoObservacoes.trim(), id, instituicaoId);
        setContratos((atual) => atual.map((c) => c.id === id ? { id, ...dados } : c));
      } else {
        await banco.runAsync('INSERT INTO contratos (id,instituicao_id,fornecedor,numero,tipo_contrato,data_inicio,data_vencimento,observacoes) VALUES (?,?,?,?,?,?,?,?);', id, instituicaoId, fornecedor, numero, tipoFinal, inicio, vencimentoContrato, contratoObservacoes.trim());
        setContratos((atual) => [{ id, ...dados }, ...atual]);
      }
      if (API_CENTRAL_ATIVA) await guardarCache(`contratos:${instituicaoId}`, contratoEditandoId ? contratos.map((c) => c.id === id ? { id, ...dados } : c) : [{ id, ...dados }, ...contratos]);
      if (vincularContratoNovo.current && !contratoEditandoId) {
        setContratoVinculadoId(idFinal);
      }
      vincularContratoNovo.current = false;
      limparFormularioContrato();
      voltarTela();
    } catch (erro) {
      Alert.alert('Não foi possível salvar o contrato', erro instanceof Error ? erro.message : 'Confira o número e as datas.');
    }
  }

  function excluirContrato(item: Contrato) {
    if (!isAdmin) { Alert.alert('Acesso restrito', 'Somente o administrador pode criar, editar ou excluir contratos.'); return; }
    if (!isAdmin) return;
    Alert.alert('Excluir contrato?', `O contrato ${item.numero} de ${item.fornecedor} será excluído.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir', style: 'destructive', onPress: async () => {
          try {
            if (API_CENTRAL_ATIVA) {
              if (equipamentos.some(eq => eq.contratoId === item.id)) { Alert.alert('Contrato vinculado', 'Desvincule os equipamentos antes de excluir o contrato.'); return; }
              await enfileirarOperacao('DELETE', `/api/contratos/${item.id}`);
              await atualizarCacheLista(`contratos:${instituicaoId}`, atual => atual.filter(c => c.id !== item.id));
            }
            else await banco?.runAsync('DELETE FROM contratos WHERE id=? AND instituicao_id=?;', item.id, instituicaoId);
            setContratos((atual) => atual.filter((c) => c.id !== item.id));
            limparFormularioContrato();
            retornarPara('contratos');
          } catch (erro) { Alert.alert('Não foi possível excluir', erro instanceof Error ? erro.message : 'O contrato pode estar vinculado a equipamentos.'); }
        }
      },
    ]);
  }

  async function compartilharConvite() {
    if (!codigoConviteAtual) { Alert.alert('Convite indisponível', 'Não há código de convite configurado para esta instituição.'); return; }
    try { await Share.share({ title: `Convite para ${nomeInstituicaoAtual}`, message: `Você foi convidado(a) para a equipe ${nomeInstituicaoAtual} no TechTag. Crie sua conta profissional e informe este código: ${codigoConviteAtual}. O inventário ficará sincronizado pelo servidor para os membros autorizados.` }); }
    catch { Alert.alert('Código de convite', codigoConviteAtual); }
  }

  function removerMembro(membro: MembroEquipe) {
    if ((!banco) || !isAdmin || membro.papel === 'admin') return;
    Alert.alert('Remover membro', `Remover ${membro.nome} da instituição?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover', style: 'destructive', onPress: async () => {
          try {
            if (API_CENTRAL_ATIVA) await requisicaoApi(`/api/equipe/${membro.id}`, { method: 'DELETE' });
            else await banco!.runAsync("UPDATE usuarios SET instituicao_id = NULL, papel = 'admin' WHERE id = ? AND instituicao_id = ?;", membro.id, instituicaoId);
            await carregarDadosInstituicao(instituicaoId);
            Alert.alert('Membro removido', 'O acesso deste usuário ao inventário da instituição foi removido.');
          } catch { Alert.alert('Erro', 'Não foi possível remover o membro.'); }
        }
      },
    ]);
  }

  function entrarEmEquipe() {
    const codigo = codigoEntrarEquipe.trim().toUpperCase();
    if (tipoInstituicaoAtual !== 'individual') { Alert.alert('Você já está em uma equipe', 'Saia da equipe atual antes de entrar em outra.'); return; }
    if (codigo.length < 6) { Alert.alert('Código incompleto', 'Digite o código de convite enviado pelo administrador da equipe.'); return; }
    Alert.alert(
      'Entrar na equipe?',
      'Você passará a usar o inventário compartilhado da equipe, como membro. Os dados da sua conta individual continuam salvos, mas não aparecem enquanto você estiver na equipe.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Entrar na equipe', onPress: () => void confirmarEntradaEquipe(codigo) },
      ],
    );
  }

  async function confirmarEntradaEquipe(codigo: string) {
    if (entrandoEquipe || !banco) return;
    if (API_CENTRAL_ATIVA && (await contarPendencias()) > 0) { Alert.alert('Sincronização pendente', 'Conclua a sincronização antes de trocar de instituição.'); return; }
    setEntrandoEquipe(true);
    try {
      let idNovaInstituicao = '';
      if (API_CENTRAL_ATIVA) {
        const resposta = await requisicaoApi<Pick<SessaoApi, 'usuario' | 'instituicao'>>('/api/equipe/entrar', { method: 'POST', body: JSON.stringify({ codigo }) });
        idNovaInstituicao = resposta.instituicao.id;
        // mantém o login offline coerente com a nova instituição
        const offline = await banco.getFirstAsync<{ sessao: string }>('SELECT sessao FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', emailLogado);
        if (offline) {
          const anterior = JSON.parse(offline.sessao);
          await banco.runAsync('UPDATE autenticacao_offline SET sessao = ? WHERE email = ? COLLATE NOCASE;', JSON.stringify({ ...anterior, usuario: resposta.usuario, instituicao: resposta.instituicao }), emailLogado);
        }
      } else {
        const instituicao = await banco.getFirstAsync<{ id: string; nome: string; tipo: string }>('SELECT id, nome, tipo FROM instituicoes WHERE codigo_convite = ? COLLATE NOCASE;', codigo);
        if (!instituicao || instituicao.tipo !== 'profissional') { Alert.alert('Convite inválido', 'Não encontramos uma equipe com esse código.'); return; }
        const total = await banco.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM usuarios WHERE instituicao_id = ?;', instituicao.id);
        if ((total?.total || 0) >= 4) { Alert.alert('Equipe completa', 'Esta equipe já atingiu o limite de 4 membros.'); return; }
        await banco.runAsync("UPDATE usuarios SET instituicao_id = ?, papel = 'membro' WHERE email = ? COLLATE NOCASE;", instituicao.id, emailLogado);
        idNovaInstituicao = instituicao.id;
        setPapelUsuario('membro');
      }
      setEquipamentoSelecionado(null);
      setCodigoEntrarEquipe('');
      await carregarDadosInstituicao(idNovaInstituicao);
      navegarRaiz('inicio');
      Alert.alert('Bem-vindo à equipe', 'Agora você usa o inventário compartilhado como membro.');
    } catch (erro) {
      Alert.alert('Não foi possível entrar na equipe', erro instanceof Error ? erro.message : 'Tente novamente.');
    } finally {
      setEntrandoEquipe(false);
    }
  }

  function sairDaEquipe() {
    if ((!banco) || isAdmin) return;
    Alert.alert('Sair da equipe', 'Você deixará de acessar o inventário compartilhado. Ao entrar novamente, poderá criar uma conta individual.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair', style: 'destructive', onPress: async () => {
          try {
            if (API_CENTRAL_ATIVA && (await contarPendencias()) > 0) { Alert.alert('Sincronização pendente', 'Conclua a sincronização antes de sair da equipe.'); return; }
            if (API_CENTRAL_ATIVA) await requisicaoApi('/api/equipe/sair', { method: 'POST' });
            else await banco!.runAsync("UPDATE usuarios SET instituicao_id = NULL, papel = 'admin' WHERE email = ?;", emailLogado);
            sairUsuario();
            Alert.alert('Você saiu da equipe', 'Entre novamente para continuar usando o TechTag.');
          } catch { Alert.alert('Erro', 'Não foi possível sair da equipe.'); }
        }
      },
    ]);
  }

  async function exportarEtiqueta() {
    if (!equipamentoSelecionado) return;
    try {
      const qrDataUrl = await new Promise<string>((resolve, reject) => {
        if (!qrRef.current?.toDataURL) { reject(new Error('QR indisponível')); return; }
        qrRef.current.toDataURL((data: string) => data ? resolve(`data:image/png;base64,${data}`) : reject(new Error('QR vazio')));
      });
      const item = equipamentoSelecionado;
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        @page { size: 90mm 55mm; margin: 0; }
        * { box-sizing: border-box; } body { margin: 0; font-family: Arial, sans-serif; color: #173A60; }
        .label { width: 90mm; height: 55mm; padding: 4mm; border: 1px solid #D7E4F2; display: flex; align-items: center; gap: 4mm; }
        .qr { width: 35mm; height: 35mm; object-fit: contain; } .content { flex: 1; min-width: 0; }
        .brand { color: #075BB5; font-size: 9pt; font-weight: bold; letter-spacing: 1px; margin-bottom: 2mm; }
        h1 { font-size: 15pt; margin: 0 0 2mm; overflow-wrap: anywhere; } p { font-size: 8pt; margin: 1.5mm 0; overflow-wrap: anywhere; }
        .id { font-size: 6.5pt; color: #5D7188; margin-top: 3mm; } .footer { border-top: 1px solid #D7E4F2; padding-top: 2mm; margin-top: 2mm; font-size: 6.5pt; color: #075BB5; font-weight: bold; }
      </style></head><body><div class="label"><img class="qr" src="${qrDataUrl}"/><div class="content"><div class="brand">TECHTAG · ATIVO DE TI</div><h1>${escapeHtml(item.hostname)}</h1><p><b>Série:</b> ${escapeHtml(item.numeroSerieDesktop || 'Não informada')}</p><p><b>Responsável:</b> ${escapeHtml(item.responsavel || 'Não definido')}</p><p><b>Tipo:</b> ${item.tipo === 'Locado' ? 'Locado' : 'Próprio'}</p><div class="id">ID: ${escapeHtml(item.id)}</div><div class="footer">Escaneie o QR Code para consultar o ativo</div></div></div></body></html>`;
      const arquivo = await Print.printToFileAsync({ html, width: 255, height: 156, base64: false });
      const podeCompartilhar = await Sharing.isAvailableAsync();
      if (podeCompartilhar) {
        await Sharing.shareAsync(arquivo.uri, { mimeType: 'application/pdf', dialogTitle: `Etiqueta ${item.hostname}`, UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('Etiqueta pronta', `O PDF foi gerado em: ${arquivo.uri}`);
      }
    } catch (e) {
      console.error('Falha ao exportar etiqueta', e);
      Alert.alert('Não foi possível exportar', 'Tente novamente. Se o QR Code ainda estiver carregando, aguarde um instante e repita.');
    }
  }

  type LinhaRelatorio = Record<string, string | number | boolean | null | undefined>;

  async function obterDadosRelatorios() {
    if (!instituicaoId) throw new Error('Entre em uma conta para gerar relatórios.');
    // Exporta o mesmo inventário exibido na tela, incluindo alterações locais pendentes.
    // Não consulta nem sobrescreve o cache durante a exportação.
    const ativos = equipamentos.map(eq => ({ id: eq.id, ...paraLinhaApi(eq) }));
    const historico = eventos.slice();
    const statusLabel = (status: string) => status === 'baixado' ? 'Baixado' : status === 'manutencao' ? 'Em manutenção' : status === 'estoque' ? 'Em estoque' : status === 'em_uso' ? 'Em uso' : 'Não informado';
    const equipamentosPlanilha: LinhaRelatorio[] = ativos.map((a: any) => ({
      'Hostname': a.hostname || '', 'Patrimônio': a.patrimonio || '', 'Marca': a.marca || '', 'Modelo': a.modelo || '',
      'Número de série': a.serie || a.numero_serie_desktop || '', 'Tipo de equipamento': a.tipo_equipamento || '', 'Propriedade': a.tipo === 'Locado' ? 'Locado' : 'Próprio',
      'Status': statusLabel(a.status || 'em_uso'), 'Responsável': a.responsavel || '', 'Vencimento': dataApiParaTela(a.vencimento), 'Localização': a.localizacao || '', 'Locadora': a.empresa_locadora || '', 'Contrato': contratos.find(c => c.id === a.contrato_id)?.numero || '',
      'Monitores': (() => { if (Array.isArray(a.monitores)) return a.monitores.filter(Boolean).join(' | '); try { const m = JSON.parse(a.monitores || '[]'); return Array.isArray(m) ? m.filter(Boolean).join(' | ') : ''; } catch { return String(a.monitores || ''); } })(),
    }));
    const contratosPlanilha: LinhaRelatorio[] = contratos.map((c: any) => ({ 'Fornecedor': c.fornecedor || '', 'Número do contrato': c.numero || '', 'Tipo de contrato':contractTypeLabel(c.tipo_contrato), 'Data de início': dataApiParaTela(c.data_inicio), 'Data de vencimento': dataApiParaTela(c.data_vencimento), 'Observações': c.observacoes || '' }));
    const responsaveisPlanilha: LinhaRelatorio[] = responsaveis.map((r: any) => ({ 'Nome': r.nome || '', 'E-mail': r.email || '', 'Telefone': r.telefone || '', 'Setor': r.setor || '', 'Unidade': r.unidade || '' }));
    const historicoPlanilha: LinhaRelatorio[] = historico.map((h: any) => ({ 'Data': dataHoraCompletaParaTela(h.criado_em), 'Equipamento': h.hostname || '', 'Tipo de evento': h.tipo || '', 'Título': h.titulo || '', 'Descrição': h.descricao || '', 'Autor': h.autor || '' }));
    const resumo: LinhaRelatorio[] = [
      { 'Indicador': 'Total de equipamentos', 'Quantidade': ativos.length },
      { 'Indicador': 'Equipamentos próprios', 'Quantidade': ativos.filter((a: any) => a.tipo === 'Proprio').length },
      { 'Indicador': 'Equipamentos locados', 'Quantidade': ativos.filter((a: any) => a.tipo === 'Locado').length },
      { 'Indicador': 'Em uso', 'Quantidade': ativos.filter((a: any) => (a.status || 'em_uso') === 'em_uso').length },
      { 'Indicador': 'Em estoque', 'Quantidade': ativos.filter((a: any) => a.status === 'estoque').length },
      { 'Indicador': 'Em manutenção', 'Quantidade': ativos.filter((a: any) => a.status === 'manutencao').length },
      { 'Indicador': 'Baixados', 'Quantidade': ativos.filter(a => a.status === 'baixado').length },
      { 'Indicador': 'Sem responsável', 'Quantidade': ativos.filter((a: any) => !String(a.responsavel || '').trim()).length },
      { 'Indicador': 'Contratos cadastrados', 'Quantidade': contratos.length },
      { 'Indicador': 'Responsáveis cadastrados', 'Quantidade': responsaveis.length },
      { 'Indicador': 'Eventos no histórico', 'Quantidade': historico.length },
    ];
    return { 'Resumo': resumo, 'Inventário': equipamentosPlanilha, 'Contratos': contratosPlanilha, 'Responsáveis': responsaveisPlanilha, 'Histórico': historicoPlanilha };
  }

  function paraCsv(linhas: LinhaRelatorio[]) {
    if (!linhas.length) return '\uFEFFNenhum registro encontrado\r\n';
    const colunas = Object.keys(linhas[0]);
    const valorCsv = (valor: unknown) => {
      let texto = String(valor ?? '').replace(/\r?\n/g, ' ');
      if (typeof valor === 'string' && /^[\s\uFEFF]*[=+@-]/.test(texto)) texto = "'" + texto;
      return `"${texto.replace(/"/g, '""')}"`;
    };
    return '\uFEFF' + [colunas.map(valorCsv).join(';'), ...linhas.map((linha) => colunas.map((coluna) => valorCsv(linha[coluna])).join(';'))].join('\r\n');
  }

  async function exportarRelatorio(formato: 'xlsx' | 'csv', relatorio = 'Inventário') {
    if (exportandoRelatorio) return;
    setExportandoRelatorio(true);
    try {
      const dados = await obterDadosRelatorios();
      const agora = dataHoraCompletaParaTela(new Date().toISOString()).replace(/[^0-9]/g, '_');
      const nomeBase = `TechTag_${(formato === 'xlsx' ? 'completo' : relatorio).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/gi, '_')}_${agora}`;
      if (!FileSystem.cacheDirectory) throw new Error('Armazenamento temporário indisponível.');
      let uri: string;
      let mimeType: string;
      if (formato === 'xlsx') {
        const workbook = XLSX.utils.book_new();
        for (const [nome, linhas] of Object.entries(dados)) {
          const worksheet = XLSX.utils.json_to_sheet(linhas.length ? linhas : [{ Informação: 'Nenhum registro encontrado' }]);
          worksheet['!cols'] = Object.keys(linhas[0] || { Informação: '' }).map((chave) => ({ wch: Math.min(36, Math.max(14, chave.length + 3)) }));
          XLSX.utils.book_append_sheet(workbook, worksheet, nome);
        }
        const base64 = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
        uri = `${FileSystem.cacheDirectory}${nomeBase}.xlsx`;
        await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      } else {
        const linhas = dados[relatorio as keyof typeof dados] || dados['Inventário'];
        uri = `${FileSystem.cacheDirectory}${nomeBase}.csv`;
        await FileSystem.writeAsStringAsync(uri, paraCsv(linhas), { encoding: FileSystem.EncodingType.UTF8 });
        mimeType = 'text/csv';
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType, dialogTitle: `Exportar relatório TechTag — ${relatorio}`, UTI: formato === 'xlsx' ? 'org.openxmlformats.spreadsheetml.sheet' : 'public.comma-separated-values-text' });
      } else {
        Alert.alert('Arquivo gerado', `O arquivo foi salvo temporariamente em ${uri}`);
      }
    } catch (erro) {
      console.error('Erro ao exportar relatório', erro);
      Alert.alert('Não foi possível exportar', erro instanceof Error ? erro.message : 'Verifique se o banco está disponível e tente novamente.');
    } finally {
      setExportandoRelatorio(false);
    }
  }

  function escapeHtml(value: string) {
    const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return value.replace(/[&<>"']/g, (char) => entities[char] || char);
  }

  // INVENTÁRIO

  function adicionarMonitor() {
    setMonitores((listaAtual) => [...listaAtual, '']);
  }

  function atualizarMonitor(indice: number, numeroSerie: string) {
    setMonitores((listaAtual) =>
      listaAtual.map((item, i) => (i === indice ? numeroSerie : item)),
    );
  }

  function removerMonitor(indice: number) {
    setMonitores((listaAtual) => {
      const novaLista = listaAtual.filter((_, i) => i !== indice);
      return novaLista.length > 0 ? novaLista : [''];
    });
  }


  function excluirEquipamento(item: Equipamento) {
    if (!isAdmin) { Alert.alert('Permissão necessária', 'Somente o administrador pode excluir registros.'); return; }
    Alert.alert(
      'Excluir equipamento',
      `Deseja excluir ${item.hostname} do inventário? Esta ação não pode ser desfeita.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            if (!banco) return;

            try {
              if (API_CENTRAL_ATIVA) {
                await enfileirarOperacao('DELETE', `/api/equipamentos/${encodeURIComponent(item.id)}`);
                await atualizarCacheLista(`historico:${instituicaoId}`, atual => atual.filter(x => x.equipamento_id !== item.id));
                const cacheAtual = (await lerCache<any[]>(`equipamentos:${instituicaoId}`)) || [];
                await guardarCache(`equipamentos:${instituicaoId}`, cacheAtual.filter((x: any) => String(x.id) !== item.id));
              } else {
                await banco!.runAsync('DELETE FROM historico WHERE equipamento_id = ?;', item.id);
                await banco!.runAsync('DELETE FROM equipamentos WHERE id = ?;', item.id);
              }
              setEventos((listaAtual) => listaAtual.filter((evento) => evento.equipamento_id !== item.id));

              setEquipamentos((listaAtual) =>
                listaAtual.filter((outro) => outro.id !== item.id),
              );
              limparFormulario();
              setEquipamentoSelecionado(null);
              retornarPara('lista');
            } catch (erro) {
              console.error('Erro ao excluir equipamento:', erro);

              Alert.alert(
                'Não foi possível excluir',
                'Tente novamente.',
              );
            }
          },
        },
      ],
    );
  }

  function animar() {
    try { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); } catch { /* animação é opcional */ }
  }

  function limparFormulario() {
    setHostname('');
    setPatrimonio('');
    setMarca('');
    setMarcaOutra('');
    setModelo('');
    setModeloOutro('');
    setNumeroSerieDesktop('');
    setTipoEquipamento('Desktop');
    setTipo('Proprio');
    setStatusEquipamento('em_uso');
    setContratoVinculadoId('');
    setMonitores(['']);
    setResponsavelEscolhido(SEM_RESPONSAVEL);
    setResponsavelNovo('');
    setEditandoId(null);
  }

  function iniciarNovoEquipamento(tipoInicial: 'Proprio' | 'Locado' = 'Proprio') {
    limparFormulario();
    setTipo(tipoInicial);
    navegarPara('cadastro');
  }

  function iniciarEdicao(item: Equipamento) {
    limparFormulario();
    setHostname(item.hostname);
    setPatrimonio(item.patrimonio);
    const marcaConhecida = MARCAS.includes(item.marca);
    if (item.marca && !marcaConhecida) { setMarca('Outra'); setMarcaOutra(item.marca); } else setMarca(item.marca);
    const modelosDaMarca = marcaConhecida ? MODELOS_POR_MARCA[item.marca] ?? [] : [];
    if (item.modelo && modelosDaMarca.includes(item.modelo)) setModelo(item.modelo);
    else if (item.modelo || !marcaConhecida) { setModelo('Outro'); setModeloOutro(item.modelo); }
    setNumeroSerieDesktop(item.numeroSerieDesktop);
    setTipoEquipamento(item.tipoEquipamento || 'Desktop');
    setTipo(item.tipo);
    setStatusEquipamento(item.status || 'em_uso');
    const contratoLegado = item.tipo === 'Locado' && !item.contratoId
      ? contratos.find((c) => tipoContrato(c.tipo_contrato)==='locacao'&&c.fornecedor.trim().toLowerCase() === item.empresaLocadora.trim().toLowerCase())
      : undefined;
    setContratoVinculadoId(item.contratoId || contratoLegado?.id || '');
    setMonitores(item.monitores.length > 0 ? item.monitores : ['']);
    setResponsavelEscolhido(item.responsavel || SEM_RESPONSAVEL);
    setEditandoId(item.id);
    navegarPara('cadastro');
  }

  function escolherMarca(valor: string) {
    animar();
    setMarca(valor);
    setModelo(valor === 'Outra' ? 'Outro' : '');
    setModeloOutro('');
    if (valor !== 'Outra') setMarcaOutra('');
  }

  function escolherTipoEquipamento(valor: string) {
    animar();
    setTipoEquipamento(valor);
    if (!TIPOS_COM_MONITOR.includes(valor)) setMonitores(['']);
  }

  function escolherPropriedade(valor: 'Proprio' | 'Locado') {
    animar();
    setTipo(valor);
  }

  function escolherStatus(rotulo: string) {
    const novo = OPCOES_STATUS.find(([, r]) => r === rotulo)?.[0];
    if (!novo) return;
    animar();
    setStatusEquipamento(novo);
    if (novo === 'estoque' || novo === 'baixado') { setResponsavelEscolhido(SEM_RESPONSAVEL); setResponsavelNovo(''); }
  }

  function escolherResponsavelForm(valor: string) {
    animar();
    setResponsavelEscolhido(valor);
    if (valor !== NOVO_RESPONSAVEL) setResponsavelNovo('');
  }

  /** Cria (ou reaproveita, pelo nome) um responsável só com o nome, para vincular já no cadastro do equipamento. */
  async function garantirResponsavel(nome: string): Promise<Responsavel> {
    const existente = responsaveis.find((r) => r.nome.trim().toLowerCase() === nome.trim().toLowerCase());
    if (existente) return existente;
    if (!isAdmin) throw new Error("Selecione um responsável existente. Somente o administrador pode cadastrar responsáveis.");
    const novo: Responsavel = { id: Crypto.randomUUID(), nome: nome.trim(), email: '', telefone: '', setor: '', unidade: '' };
    if (API_CENTRAL_ATIVA) {
      const resposta = await chamarApiComFila<Responsavel>('POST', '/api/responsaveis', { id: novo.id, nome: novo.nome });
      if (resposta?.id) novo.id = String(resposta.id);
      await atualizarCacheLista(`responsaveis:${instituicaoId}`, (atual) => [...atual, novo]);
    } else {
      await banco!.runAsync('INSERT INTO responsaveis (id, instituicao_id, nome, email, telefone, setor, unidade) VALUES (?,?,?,?,?,?,?);', novo.id, instituicaoId, novo.nome, '', '', '', '');
    }
    setResponsaveis((lista) => [...lista, novo]);
    return novo;
  }

  function cancelarCadastro() {
    limparFormulario();
    voltarTela();
  }

  /** Persiste a operação antes de retornar; o ciclo de sincronização envia depois. */
  async function chamarApiComFila<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T | null> {
    await enfileirarOperacao(metodo, caminho, corpo ?? {});
    return null;
  }

  async function atualizarCacheLista(chave: string, alterar: (linhas: any[]) => any[]) {
    const atual = (await lerCache<any[]>(chave)) || [];
    await guardarCache(chave, alterar(atual));
  }

  async function registrarEvento(item: Equipamento, tipoEvento: string, titulo: string, descricao = '') {
    if (API_CENTRAL_ATIVA && !isAdmin) return; // API registra automaticamente as alterações de equipamentos feitas por membros.
    const eventoBase = { equipamento_id: item.id, hostname: item.hostname, tipo: tipoEvento, titulo, descricao, autor: usuarioLogado ?? 'Usuário', criado_em: new Date().toISOString() };
    let evento: Evento;
    if (API_CENTRAL_ATIVA) {
      const id = Crypto.randomUUID();
      const resposta = await chamarApiComFila<Evento>('POST', '/api/historico', { id, ...eventoBase });
      evento = resposta ? { ...resposta, criado_em: String(resposta.criado_em || eventoBase.criado_em) } : { id, ...eventoBase };
      await atualizarCacheLista(`historico:${instituicaoId}`, (atual) => [evento, ...atual]);
    } else {
      if (!banco) return;
      evento = { id: Crypto.randomUUID(), ...eventoBase };
      await banco.runAsync('INSERT INTO historico (id, equipamento_id, hostname, tipo, titulo, descricao, autor, criado_em, instituicao_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', evento.id, evento.equipamento_id, evento.hostname, evento.tipo, evento.titulo, evento.descricao, evento.autor, evento.criado_em, instituicaoId);
    }
    setEventos((atuais) => [evento, ...atuais]);
  }

  async function salvarOcorrencia() {
    if (!isAdmin) { Alert.alert("Acesso restrito", "Somente o administrador pode registrar ocorrências."); return; }
    if (!equipamentoAtual || !tituloEvento.trim()) {
      Alert.alert('Informe o título', 'Digite um título para a ocorrência ou manutenção.');
      return;
    }
    try {
      await registrarEvento(equipamentoAtual, tipoOcorrencia, tituloEvento.trim(), descricaoEvento.trim());
      setTituloEvento(''); setDescricaoEvento(''); setTipoOcorrencia('manutencao');
      retornarPara('historico');
    } catch (erro) {
      console.error(erro);
      Alert.alert('Erro', 'Não foi possível salvar o registro.');
    }
  }

  function escolherContratoVinculado(opcao: string) {
    animar();
    if (opcao === 'Nenhum') { setContratoVinculadoId(''); return; }
    const contrato = contratos.find((c) => tipoContrato(c.tipo_contrato)==='locacao'&&`${c.fornecedor} • ${c.numero}` === opcao);
    if (!contrato) return;
    setContratoVinculadoId(contrato.id);
  }

  async function cadastrarEquipamento() {
    if(API_CENTRAL_ATIVA && !editandoId && planoMobile?.assinatura?.limite_equipamentos != null && Math.max(equipamentos.length,planoMobile.uso.equipamentos)>=planoMobile.assinatura.limite_equipamentos){Alert.alert('Limite do plano','Consulte sua assinatura na Web.');return;}
    if (!banco) {
      Alert.alert('Aguarde', 'O banco de dados ainda está sendo preparado.');
      return;
    }
    const marcaFinal = (marca === 'Outra' ? marcaOutra : marca).trim();
    const modeloFinal = (modelo === 'Outro' ? modeloOutro : modelo).trim();
    if (!hostname.trim() || !marcaFinal || !modeloFinal || !numeroSerieDesktop.trim() || !tipoEquipamento) {
      Alert.alert('Campos obrigatórios', 'Informe hostname, marca, modelo, número de série e tipo do equipamento.');
      return;
    }
    if (tipo === 'Proprio' && !patrimonio.trim()) {
      Alert.alert('Patrimônio obrigatório', 'O número de patrimônio é obrigatório para equipamentos próprios.');
      return;
    }
    const contratoSel = tipo === 'Locado' ? contratos.find((c) => tipoContrato(c.tipo_contrato)==='locacao'&&c.id === contratoVinculadoId) : undefined;
    if (tipo === 'Locado' && !contratoSel) {
      Alert.alert('Contrato obrigatório', 'Selecione o contrato de locação deste equipamento. Se ele ainda não existe, cadastre o contrato primeiro.');
      return;
    }
    const semResponsavelPorStatus = statusEquipamento === 'estoque' || statusEquipamento === 'baixado';
    if (!semResponsavelPorStatus && responsavelEscolhido === NOVO_RESPONSAVEL && !responsavelNovo.trim()) {
      Alert.alert('Nome do responsável', 'Digite o nome do novo responsável ou escolha "Sem responsável".');
      return;
    }
    const hostnameFinal = hostname.trim();
    if (equipamentos.some((item) => item.id !== editandoId && item.hostname.toLowerCase() === hostnameFinal.toLowerCase())) {
      Alert.alert('Hostname já cadastrado', 'Já existe um equipamento com esse hostname no inventário.');
      return;
    }
    const anterior = editandoId ? equipamentos.find((item) => item.id === editandoId) : undefined;
    const monitoresFinal = TIPOS_COM_MONITOR.includes(tipoEquipamento)
      ? monitores.map((numeroSerie) => numeroSerie.trim()).filter((numeroSerie) => numeroSerie !== '')
      : [];

    try {
      let nomeResponsavel = '';
      let idResponsavel = '';
      if (!semResponsavelPorStatus && responsavelEscolhido !== SEM_RESPONSAVEL) {
        const nomeAlvo = responsavelEscolhido === NOVO_RESPONSAVEL ? responsavelNovo : responsavelEscolhido;
        const registro = await garantirResponsavel(nomeAlvo);
        nomeResponsavel = registro.nome;
        idResponsavel = registro.id;
      }

      const novoEquipamento: Equipamento = {
        id: editandoId ?? Crypto.randomUUID(),
        hostname: hostnameFinal,
        patrimonio: patrimonio.trim(),
        marca: marcaFinal,
        modelo: modeloFinal,
        tipoEquipamento,
        numeroSerieDesktop: numeroSerieDesktop.trim(),
        responsavel: nomeResponsavel,
        responsavelId: idResponsavel,
        contratoId: contratoSel ? contratoSel.id : '',
        tipo,
        status: statusEquipamento,
        vencimento: contratoSel ? dataApiParaTela(contratoSel.data_vencimento) : '',
        localizacao: anterior?.localizacao ?? '',
        empresaLocadora: contratoSel ? contratoSel.fornecedor : '',
        monitores: monitoresFinal,
      };

      const editando = editandoId !== null;
      let equipamentoSalvo = novoEquipamento;
      if (API_CENTRAL_ATIVA) {
        const payload = paraLinhaApi(novoEquipamento);
        const caminho = editando ? `/api/equipamentos/${encodeURIComponent(novoEquipamento.id)}` : '/api/equipamentos';
        const resposta = await chamarApiComFila<any>(editando ? 'PATCH' : 'POST', caminho, { id: novoEquipamento.id, ...payload });
        if (resposta) equipamentoSalvo = { ...novoEquipamento, ...paraEquipamento({ ...resposta, tipo_equipamento: resposta.tipo_equipamento ?? novoEquipamento.tipoEquipamento }) };
        const linhaCache = { id: equipamentoSalvo.id, ...paraLinhaApi(equipamentoSalvo) };
        await atualizarCacheLista(`equipamentos:${instituicaoId}`, (atual) => editando
          ? atual.map((x: any) => String(x.id) === equipamentoSalvo.id ? { ...x, ...linhaCache } : x)
          : [linhaCache, ...atual]);
      } else if (editando) {
        await banco.runAsync(
          `UPDATE equipamentos SET hostname = ?, patrimonio = ?, marca = ?, modelo = ?, tipo_equipamento = ?, numero_serie_desktop = ?, serie = ?,
             tipo = ?, status = ?, vencimento = ?, empresa_locadora = ?, contrato_id = ?, monitores = ?, responsavel = ?, responsavel_id = ?, atualizado_em = ? WHERE id = ?;`,
          novoEquipamento.hostname, novoEquipamento.patrimonio, novoEquipamento.marca, novoEquipamento.modelo, novoEquipamento.tipoEquipamento,
          novoEquipamento.numeroSerieDesktop, novoEquipamento.numeroSerieDesktop, novoEquipamento.tipo, novoEquipamento.status, novoEquipamento.vencimento,
          novoEquipamento.empresaLocadora, novoEquipamento.contratoId || null, JSON.stringify(novoEquipamento.monitores), novoEquipamento.responsavel, novoEquipamento.responsavelId || null,
          new Date().toISOString(), novoEquipamento.id,
        );
      } else {
        await banco.runAsync(
          `INSERT INTO equipamentos (id, hostname, patrimonio, marca, modelo, tipo_equipamento, numero_serie_desktop, serie, responsavel, responsavel_id, tipo, status,
             vencimento, localizacao, empresa_locadora, contrato_id, monitores, instituicao_id, criado_em, atualizado_em)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          novoEquipamento.id, novoEquipamento.hostname, novoEquipamento.patrimonio, novoEquipamento.marca, novoEquipamento.modelo, novoEquipamento.tipoEquipamento,
          novoEquipamento.numeroSerieDesktop, novoEquipamento.numeroSerieDesktop, novoEquipamento.responsavel, novoEquipamento.responsavelId || null, novoEquipamento.tipo, novoEquipamento.status, novoEquipamento.vencimento,
          '', novoEquipamento.empresaLocadora, novoEquipamento.contratoId || null, JSON.stringify(novoEquipamento.monitores), instituicaoId,
          new Date().toISOString(), new Date().toISOString(),
        );
      }
      if (editando) setEquipamentos((lista) => lista.map((item) => item.id === equipamentoSalvo.id ? equipamentoSalvo : item));
      else setEquipamentos((lista) => [equipamentoSalvo, ...lista]);
      setEquipamentoSelecionado(equipamentoSalvo);
      await registrarEvento(equipamentoSalvo, editando ? 'atualizacao' : 'cadastro', editando ? 'Atualização de cadastro' : 'Cadastro no sistema', editando ? 'Dados do equipamento atualizados' : 'Equipamento criado');
      if (editando && anterior && anterior.responsavel.trim() !== equipamentoSalvo.responsavel.trim()) {
        await registrarEvento(equipamentoSalvo, 'transferencia', 'Transferência de usuário', `${anterior.responsavel.trim() || 'Sem responsável'} → ${equipamentoSalvo.responsavel.trim() || 'Sem responsável'}`);
      }
      if (editando && equipamentoSalvo.tipo === 'Locado' && anterior && anterior.vencimento !== equipamentoSalvo.vencimento) {
        await registrarEvento(equipamentoSalvo, 'contrato', 'Atualização de contrato', `Novo vencimento: ${equipamentoSalvo.vencimento}`);
      }
      limparFormulario();
      if (editando) retornarPara('detalhes');
      else { navegarRaiz('lista'); navegarPara('detalhes'); }
    } catch (erro) {
      console.error('Erro ao salvar equipamento:', erro);
      Alert.alert('Não foi possível salvar', erro instanceof Error ? erro.message : 'Confira se o hostname já existe e tente novamente.');
    }
  }

  // RESPONSÁVEIS

  function buscarResponsavel(item: Equipamento | null, nome = ''): Responsavel | undefined {
    if (item?.responsavelId) {
      const porId = responsaveis.find((r) => r.id === item.responsavelId);
      if (porId) return porId;
    }
    const alvo = (nome || item?.responsavel || '').trim().toLowerCase();
    return alvo ? responsaveis.find((r) => r.nome.trim().toLowerCase() === alvo) : undefined;
  }

  function abrirResponsavel(nome: string, comEquipamento: boolean) {
    setResponsavelAlvo(nome);
    setContextoEquipamento(comEquipamento);
    navegarPara('responsavelDetalhe');
  }

  function iniciarEdicaoResponsavel() {
    if (!isAdmin) return;
    const existente = buscarResponsavel(contextoEquipamento ? equipamentoAtual : null, responsavelAlvo);
    setRespNome(existente?.nome ?? responsavelAlvo);
    setRespEmail(existente?.email ?? '');
    setRespTelefone(existente?.telefone ?? '');
    setRespSetor(existente?.setor ?? '');
    setRespUnidade(existente?.unidade ?? '');
    navegarPara('editarResponsavel');
  }

  async function salvarResponsavel() {
    if (!isAdmin) return;
    if (!banco || !instituicaoId) return;
    const nome = respNome.trim();
    const email = respEmail.trim().toLowerCase();
    if (!nome) { Alert.alert('Nome obrigatório', 'Informe o nome do responsável.'); return; }
    if (email && !EMAIL_VALIDO.test(email)) { Alert.alert('E-mail inválido', 'Confira o e-mail do responsável.'); return; }
    const digitosTelefone = respTelefone.replace(/\D/g, '');
    if (respTelefone.trim() && (digitosTelefone.length < 10 || digitosTelefone.length > 11)) { Alert.alert('Telefone inválido', 'Informe o DDD e o número, por exemplo (11) 98765-4321.'); return; }
    const equipamento = contextoEquipamento ? equipamentoAtual : null;
    if (equipamento?.status === 'baixado') { Alert.alert('Equipamento baixado', 'Equipamentos baixados não podem ter responsável. Altere o status antes.'); return; }
    const existente = responsaveis.find((r) => r.nome.trim().toLowerCase() === nome.toLowerCase());
    const dados = { nome, email, telefone: respTelefone.trim(), setor: respSetor.trim(), unidade: respUnidade.trim() };
    try {
      let salvo: Responsavel = { id: existente?.id ?? Crypto.randomUUID(), ...dados };
      if (API_CENTRAL_ATIVA) {
        const caminho = existente ? `/api/responsaveis/${existente.id}` : '/api/responsaveis';
        const resposta = await chamarApiComFila<Responsavel>(existente ? 'PATCH' : 'POST', caminho, existente ? dados : { id: salvo.id, ...dados });
        if (resposta) salvo = { id: String(resposta.id), nome: resposta.nome || nome, email: resposta.email || '', telefone: resposta.telefone || '', setor: resposta.setor || '', unidade: resposta.unidade || '' };
      } else if (existente) {
        await banco.runAsync('UPDATE responsaveis SET nome=?, email=?, telefone=?, setor=?, unidade=? WHERE id=? AND instituicao_id=?;', nome, dados.email, dados.telefone, dados.setor, dados.unidade, salvo.id, instituicaoId);
      } else {
        await banco.runAsync('INSERT INTO responsaveis (id, instituicao_id, nome, email, telefone, setor, unidade) VALUES (?,?,?,?,?,?,?);', salvo.id, instituicaoId, nome, dados.email, dados.telefone, dados.setor, dados.unidade);
      }
      const novaLista = existente ? responsaveis.map((r) => r.id === salvo.id ? salvo : r) : [...responsaveis, salvo];
      setResponsaveis(novaLista);
      if (API_CENTRAL_ATIVA) await guardarCache(`responsaveis:${instituicaoId}`, novaLista);

      if (equipamento && (equipamento.responsavel.trim().toLowerCase() !== nome.toLowerCase() || equipamento.responsavelId !== salvo.id)) {
        const anterior = equipamento.responsavel.trim();
        const atualizado: Equipamento = { ...equipamento, responsavel: nome, responsavelId: salvo.id, status: equipamento.status === 'estoque' ? 'em_uso' : equipamento.status };
        if (API_CENTRAL_ATIVA) {
          await chamarApiComFila('PATCH', `/api/equipamentos/${encodeURIComponent(equipamento.id)}`, { responsavel: nome, responsavel_id: salvo.id, status: atualizado.status });
          await atualizarCacheLista(`equipamentos:${instituicaoId}`, (linhas) => linhas.map((x: any) => String(x.id) === equipamento.id ? { ...x, responsavel: nome, responsavel_id: salvo.id, status: atualizado.status } : x));
        } else {
          await banco.runAsync('UPDATE equipamentos SET responsavel = ?, responsavel_id = ?, status = ?, atualizado_em = ? WHERE id = ?;', nome, salvo.id, atualizado.status, new Date().toISOString(), equipamento.id);
        }
        setEquipamentos((lista) => lista.map((item) => item.id === equipamento.id ? atualizado : item));
        setEquipamentoSelecionado(atualizado);
        await registrarEvento(atualizado, 'transferencia', 'Transferência de usuário', `${anterior || 'Sem responsável'} → ${nome}`);
      }
      setResponsavelAlvo(nome);
      retornarPara('responsavelDetalhe');
    } catch (erro) {
      Alert.alert('Não foi possível salvar o responsável', erro instanceof Error ? erro.message : 'Tente novamente.');
    }
  }

  /** Linha do tempo de responsáveis de um equipamento, montada a partir das transferências registradas. */
  function historicoDeResponsaveis(item: Equipamento): Array<{ nome: string; inicio: string; fim: string }> {
    const doEquipamento = eventos.filter((ev) => ev.equipamento_id === item.id);
    const cadastro = [...doEquipamento].filter((ev) => ev.tipo === 'cadastro').sort((a, b) => a.criado_em.localeCompare(b.criado_em))[0];
    const transferencias = doEquipamento.filter((ev) => ev.tipo === 'transferencia').sort((a, b) => a.criado_em.localeCompare(b.criado_em));
    const separar = (texto: string) => {
      const partes = texto.split('→').map((p) => p.trim());
      const limpar = (p: string) => (p === 'Sem responsável' ? '' : p);
      return { de: limpar(partes[0] || ''), para: limpar(partes[1] || '') };
    };
    const periodos: Array<{ nome: string; inicio: string; fim: string }> = [];
    let atual: { nome: string; inicio: string } | null = null;
    if (transferencias.length === 0) {
      return item.responsavel ? [{ nome: item.responsavel, inicio: cadastro ? dataHoraParaTela(cadastro.criado_em) : '', fim: '' }] : [];
    }
    const primeira = separar(transferencias[0].descricao);
    atual = { nome: primeira.de, inicio: cadastro ? dataHoraParaTela(cadastro.criado_em) : '' };
    for (const transferencia of transferencias) {
      const { para } = separar(transferencia.descricao);
      const dataTroca = dataHoraParaTela(transferencia.criado_em);
      if (atual.nome) periodos.push({ nome: atual.nome, inicio: atual.inicio, fim: dataTroca });
      atual = { nome: para, inicio: dataTroca };
    }
    if (atual.nome) periodos.push({ nome: atual.nome, inicio: atual.inicio, fim: '' });
    return periodos.reverse();
  }

  const equipamentosFiltrados = equipamentos.filter((item) => {
    const texto = `${item.hostname} ${item.patrimonio} ${item.numeroSerieDesktop} ${item.responsavel} ${item.marca} ${item.modelo}`.toLowerCase();
    const correspondeBusca = texto.includes(busca.trim().toLowerCase());
    const correspondeFiltro = filtroEquipamentos === 'Todos' || (filtroEquipamentos === 'Próprios' ? item.tipo === 'Proprio' : item.tipo === 'Locado');
    const correspondeStatus = filtroStatus === 'todos' || item.status === filtroStatus;
    return correspondeBusca && correspondeFiltro && correspondeStatus;
  });

  function irParaRegistro() {
    setTipoContaCadastro('individual'); setModoEquipeCadastro('criar'); setNomeInstituicaoCadastro(''); setCodigoConviteCadastro('');
    setNomeUsuario('');
    setEmailUsuario('');
    setSenhaUsuario('');
    navegarPara('registro');
  }

  // ---------- navegação auxiliar ----------

  function irPara(item: Exclude<ItemBarra, null>) {
    setMenuAberto(false);
    if(item==='contratos' && API_CENTRAL_ATIVA && !planoMobile?.assinatura?.contratos){Alert.alert('Recurso indisponível','Seu plano não inclui contratos.');return;}
    if (item === 'leitor') { prepararLeitorQr(); navegarPara('leitor'); return; }
    navegarRaiz(item);
  }

  function abrirEquipamento(item: Equipamento) {
    setEquipamentoSelecionado(item);
    navegarPara('detalhes');
  }

  function abrirContratoDoEquipamento(item: Equipamento) {
    if (item.tipo !== 'Locado') {
      Alert.alert('Equipamento próprio', 'Este equipamento não possui contrato de locação.');
      return;
    }
    const contrato = contratos.find((c) => c.id === item.contratoId)
      || contratos.find((c) => tipoContrato(c.tipo_contrato)==='locacao'&&c.fornecedor.trim().toLowerCase() === item.empresaLocadora.trim().toLowerCase());
    if (contrato) {
      setContratoDetalheId(contrato.id);
      setContratoSintetico(null);
    } else {
      setContratoDetalheId(null);
      setContratoSintetico({ id: '', fornecedor: item.empresaLocadora || 'Locadora não informada', numero: '—', data_inicio: '', data_vencimento: dataTelaParaApi(item.vencimento) ?? '', observacoes: '' });
    }
    navegarPara('contratoDetalhe');
  }

  function abrirNovoContrato(base?: Partial<Contrato>) {
    if (!isAdmin) { Alert.alert('Acesso restrito', 'Somente o administrador pode criar, editar ou excluir contratos.'); return; }
    limparFormularioContrato();
    if (base?.fornecedor) setContratoFornecedor(base.fornecedor);
    if (base?.data_vencimento) setContratoVencimento(dataApiParaTela(base.data_vencimento));
    navegarPara('contratoForm');
  }

  function abrirContrato(item: Contrato) {
    setContratoDetalheId(item.id);
    setContratoSintetico(null);
    navegarPara('contratoDetalhe');
  }

  function confirmarSaida() {
    Alert.alert('Sair da conta?', 'Você poderá entrar novamente com seu e-mail e senha.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => { setMenuAberto(false); sairUsuario(); } },
    ]);
  }

  async function copiarTexto(texto: string, descricao: string) {
    try {
      await Clipboard.setStringAsync(texto);
      Alert.alert('Copiado', `${descricao} copiado para a área de transferência.`);
    } catch {
      Alert.alert('Não foi possível copiar', 'Tente novamente.');
    }
  }

  const primeiroNome = (usuarioLogado || '').trim().split(/\s+/)[0] || 'usuário';
  const locados = equipamentos.filter((item) => item.tipo === 'Locado');
  const vencimentoEfetivo = (item: Equipamento) => {
    const contrato = item.contratoId ? contratos.find((c) => c.id === item.contratoId) : undefined;
    return contrato ? dataApiParaTela(contrato.data_vencimento) : item.vencimento;
  };
  const equipamentosComPrazo = locados
    .map((item) => ({ item, dias: diasAteVencimento(vencimentoEfetivo(item)) }))
    .filter((x) => x.dias !== null && x.dias <= 90)
    .sort((a, b) => (a.dias as number) - (b.dias as number));
  const contratosComPrazo = contratos
    .map((c) => ({ c, dias: diasAteVencimento(dataApiParaTela(c.data_vencimento)) }))
    .filter((x) => x.dias !== null && x.dias <= 90)
    .sort((a, b) => (a.dias as number) - (b.dias as number));
  const semResponsavel = equipamentos.filter((item) => !item.responsavel.trim());
  const totalAlertas = (alertasVencimento ? equipamentosComPrazo.length + contratosComPrazo.length : 0) + (alertasSemResponsavel && semResponsavel.length ? 1 : 0);

  function definirAlerta(chave: 'alerta_vencimento' | 'alerta_sem_responsavel', ativo: boolean) {
    Preferencias.setItemSync(chave, ativo ? 'sim' : 'nao');
    if (chave === 'alerta_vencimento') setAlertasVencimento(ativo); else setAlertasSemResponsavel(ativo);
  }

  async function atualizarManual() {
    if (atualizacaoEmCurso.current || !usuarioLogado || !instituicaoId || !verificarPrazo()) return;
    atualizacaoEmCurso.current = true;
    setAtualizando(true);
    try {
      if (!API_CENTRAL_ATIVA) { await carregarDadosInstituicaoInterno(instituicaoId, false); return; }
      const online = await servidorAtivo();
      setServidorOnline(online);
      if (!online) return; // preserva cache e fila
      if (credenciaisSegundoPlano.current) await reautenticarRef.current();
      await sincronizarFila();
    } catch (erro) { console.warn('Atualização manual:', erro); }
    finally { atualizacaoEmCurso.current = false; setAtualizando(false); }
  }

  // ---------- molduras comuns ----------

  function moldura(cabecalho: React.ReactNode, corpo: React.ReactNode, opcoes: { rodape?: React.ReactNode; rolar?: boolean; semPadding?: boolean; semPainel?: boolean } = {}) {
    const itemAtivo: ItemBarra =
      tela === 'inicio' ? 'inicio'
        : ['lista', 'cadastro', 'detalhes', 'historico', 'ocorrencia', 'responsaveis', 'responsavelDetalhe', 'editarResponsavel'].includes(tela) ? 'lista'
          : ['contratos', 'contratoDetalhe', 'contratoForm'].includes(tela) ? 'contratos'
            : 'perfil';
    const semBarra = ['ocorrencia', 'contratoForm', 'editarResponsavel', 'editarPerfil', 'recuperarSenha'].includes(tela) || !usuarioLogado;
    return (
      <View style={e.raiz}>
        <StatusBar style="light" />
        {usuarioLogado && React.isValidElement<React.ComponentProps<typeof Cabecalho>>(cabecalho) && cabecalho.type === Cabecalho
          ? React.cloneElement(cabecalho, { direita: <><Pressable disabled={!API_CENTRAL_ATIVA} onPress={() => void mostrarPendencias()} accessibilityRole="button" accessibilityLabel={`Conexão: ${servidorOnline ? 'online' : servidorOnline === null ? 'verificando' : 'offline'}. ${pendenciasSync} pendências. Ver detalhes.`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 6, minHeight: 44 }}><View style={{ width: 7, height: 7, borderRadius: 4, marginRight: 4, backgroundColor: servidorOnline ? '#86EFAC' : '#D1D5DB' }} /><Text style={{ color: '#FFFFFF', fontSize: 10 }}>{!API_CENTRAL_ATIVA ? 'Local' : servidorOnline === null ? 'Verificando' : servidorOnline ? 'Online' : 'Offline'}{pendenciasSync > 0 ? ` · ${pendenciasSync}` : ''}</Text></Pressable>{cabecalho.props.direita}</> })
          : cabecalho}
        {opcoes.rolar === false
          ? <View style={e.corpo}>{corpo}</View>
          : <ScrollView style={opcoes.semPainel ? e.corpoAzul : e.corpo} contentContainerStyle={opcoes.semPadding ? undefined : e.conteudo} keyboardShouldPersistTaps="handled" refreshControl={usuarioLogado && ['inicio', 'lista', 'contratos', 'responsaveis', 'historico'].includes(tela) ? <RefreshControl refreshing={atualizando} onRefresh={() => void atualizarManual()} colors={['#1056B5']} tintColor="#1056B5" /> : undefined}>{corpo}</ScrollView>}
        {opcoes.rodape}
        {!semBarra && <BarraInferior ativo={itemAtivo} azul aoIr={irPara} />}
        {gaveta}
        {seletorTema}
      </View>
    );
  }

  type ItemGaveta = { icone: NomeIcone; texto: string; acao: () => void; ativo: boolean };
  const gruposGaveta: Array<{ titulo: string; itens: ItemGaveta[] }> = [
    {
      titulo: 'PRINCIPAL',
      itens: [
        { icone: 'home', texto: 'Início', acao: () => irPara('inicio'), ativo: tela === 'inicio' },
        ...(!API_CENTRAL_ATIVA ? [
        { icone: 'monitor' as NomeIcone, texto: 'Equipamentos', acao: () => irPara('lista'), ativo: ['lista', 'cadastro', 'detalhes'].includes(tela) },
        { icone: 'arquivo' as NomeIcone, texto: 'Contratos', acao: () => irPara('contratos'), ativo: ['contratos', 'contratoDetalhe', 'contratoForm'].includes(tela) },
        { icone: 'usuario' as NomeIcone, texto: 'Responsáveis', acao: () => { setMenuAberto(false); navegarPara('responsaveis'); }, ativo: ['responsaveis', 'responsavelDetalhe', 'editarResponsavel'].includes(tela) },
        ] : []),
      ],
    },
    {
      titulo: 'GESTÃO',
      itens: [
        ...(API_CENTRAL_ATIVA ? [{icone:'arquivo' as NomeIcone,texto:'Gestão operacional',acao:()=>{setMenuAberto(false);setOperacoesIdentidade(identidadePlano)},ativo:operacoesIdentidade===identidadePlano}] : []),
        ...(!API_CENTRAL_ATIVA?[{ icone: 'relogio' as NomeIcone, texto: 'Histórico de ocorrências', acao: () => { setMenuAberto(false); setEquipamentoSelecionado(null); navegarPara('historico'); }, ativo: ['historico', 'ocorrencia'].includes(tela) }]:[]),
        { icone: 'baixar', texto: 'Relatórios e exportações', acao: () => { setMenuAberto(false); navegarPara('relatorios'); }, ativo: tela === 'relatorios' },
        ...(tipoInstituicaoAtual === 'profissional' ? [{ icone: 'usuarios' as NomeIcone, texto: 'Minha equipe', acao: () => { setMenuAberto(false); navegarPara('equipe'); }, ativo: tela === 'equipe' }] : []),
      ],
    },
    {
      titulo: 'CONTA',
      itens: [
        ...(API_CENTRAL_ATIVA ? [{icone:'arquivo' as NomeIcone,texto:'Minha assinatura',acao:()=>{setMenuAberto(false);setMostrarPlanoMobile(true);void consultarPlanoMobile();},ativo:mostrarPlanoMobile}] : []),
        { icone: 'engrenagem', texto: 'Meu perfil', acao: () => irPara('perfil'), ativo: ['perfil', 'editarPerfil', 'notificacoes', 'sobre'].includes(tela) },
      ],
    },
  ];

  const seletorTema = (
    <Modal visible={temaAberto} transparent animationType="fade" onRequestClose={() => setTemaAberto(false)}>
      <Pressable style={e.modalFundo} onPress={() => setTemaAberto(false)} accessibilityLabel="Fechar">
        <Pressable style={[e.modalFolha, { paddingBottom: 20 + insets.bottom }]} onPress={() => undefined}>
          <Text style={e.modalTitulo}>Aparência</Text>
          {([['sistema', 'Automática (seguir o aparelho)'], ['claro', 'Clara'], ['escuro', 'Escura']] as Array<[ModoTema, string]>).map(([valor, rotulo]) => (
            <Pressable key={valor} onPress={() => { definirModo(valor); setTemaAberto(false); }} accessibilityRole="radio" accessibilityState={{ selected: modo === valor }} style={e.modalOpcao}>
              <Text style={[e.modalOpcaoTexto, modo === valor && e.modalOpcaoAtivaTexto]}>{rotulo}</Text>
              {modo === valor && <Icone nome="check" cor={cores.azul} tamanho={18} />}
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );

  const gaveta = (
    <Modal visible={menuAberto} transparent animationType="fade" onRequestClose={() => setMenuAberto(false)} statusBarTranslucent>
      <View style={e.gavetaOverlay}>
        <View style={e.gavetaPainel}>
          <View style={[e.gavetaTopo, { paddingTop: insets.top + 18 }]}>
            <View style={e.gavetaTopoLinha}>
              {fotoPerfil
                ? <Image source={{ uri: fotoPerfil }} style={e.gavetaAvatarImagem} />
                : <View style={e.gavetaAvatar}><Text style={e.gavetaAvatarTexto}>{(usuarioLogado || 'U').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</Text></View>}
              <View style={{ flex: 1 }}>
                <Text style={e.gavetaNome} numberOfLines={1}>{usuarioLogado || 'Usuário'}</Text>
                <Text style={e.gavetaEmail} numberOfLines={1}>{emailLogado || 'Conta local'}</Text>
              </View>
            </View>
            <View style={e.gavetaSelo}>
              <Text style={e.gavetaSeloTexto} numberOfLines={1}>
                {nomeInstituicaoAtual || 'TechTag'} · {tipoInstituicaoAtual === 'profissional' ? (isAdmin ? 'Administrador' : 'Membro') : 'Individual'}
              </Text>
            </View>
          </View>
          <ScrollView>
            {gruposGaveta.map((grupo) => (
              <View key={grupo.titulo}>
                <Text style={e.gavetaGrupo}>{grupo.titulo}</Text>
                {grupo.itens.map((item) => (
                  <Pressable key={item.texto} onPress={item.acao} accessibilityRole="button" accessibilityState={{ selected: item.ativo }} style={[e.gavetaItem, item.ativo && e.gavetaItemAtivo]}>
                    <View style={[e.gavetaIcone, item.ativo && e.gavetaIconeAtivo]}>
                      <Icone nome={item.icone} cor={item.ativo ? '#FFFFFF' : cores.azul} tamanho={20} />
                    </View>
                    <Text style={[e.gavetaItemTexto, item.ativo && e.gavetaItemTextoAtivo]}>{item.texto}</Text>
                    <Icone nome="direita" cor={item.ativo ? cores.azul : '#9AA9BF'} tamanho={16} />
                  </Pressable>
                ))}
              </View>
            ))}
          </ScrollView>
          <View style={[e.gavetaRodape, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Pressable onPress={confirmarSaida} accessibilityRole="button" style={e.gavetaSair}>
              <View style={[e.gavetaIcone, { backgroundColor: '#FFFFFF' }]}><Icone nome="sair" cor="#D32F2F" tamanho={20} /></View>
              <Text style={e.gavetaSairTexto}>Sair da conta</Text>
            </Pressable>
            <Text style={e.gavetaVersao}>TechTag · Inventário e Gestão de Ativos de TI</Text>
          </View>
        </View>
        <Pressable style={e.gavetaFundo} onPress={() => setMenuAberto(false)} accessibilityLabel="Fechar menu" />
      </View>
    </Modal>
  );

  // ---------- telas sem login ----------

  if (carregando) {
    return (
      <View style={e.centralizado}>
        <StatusBar style={escuro ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={cores.azul} />
        <Text style={e.textoCarregando}>Carregando inventário...</Text>
      </View>
    );
  }

  const acessoVigente = !!usuarioLogado && sessaoVigente(prazoSessaoRef.current);
  if (API_CENTRAL_ATIVA && acessoVigente && ownerIdentity===identidadePlano) return <PlatformAdminMobile key={identidadePlano} dark={escuro} onLogout={sairUsuario}/>;
  if (API_CENTRAL_ATIVA && acessoVigente && (mostrarPlanoMobile || !planoMobile || planoMobile.identidade!==identidadePlano || !planoMobile.ativa || (!!planoMobile.assinatura?.expira_em && Date.parse(planoMobile.assinatura.expira_em)<=Date.now()))) {
    const p=planoMobile?.identidade===identidadePlano?planoMobile:null;
    return <SafeAreaView style={e.loginArea}><ScrollView contentContainerStyle={{padding:24,gap:16}}>
      <Text style={{fontSize:26,fontWeight:'700',color:cores.azul}}>Minha assinatura</Text>
      <Text style={{color:cores.azul,fontSize:20}}>{p?.assinatura?.nome || 'Validação necessária'}</Text>
      <Text style={{color:cores.azul}}>{p?.ativa?'Assinatura ativa':'Acesso restrito — consulte sua assinatura na Web.'}</Text>
      {p?.assinatura && <><Text style={{color:cores.azul}}>Equipamentos: {p.uso.equipamentos} / {p.assinatura.limite_equipamentos ?? 'Sem limite'}</Text><Text style={{color:cores.azul}}>Usuários: {p.uso.usuarios} / {p.assinatura.limite_usuarios ?? 'Sem limite'}</Text><Text style={{color:cores.azul}}>Vencimento: {p.assinatura.expira_em?new Date(p.assinatura.expira_em).toLocaleDateString('pt-BR'):'Sem vencimento'}</Text></>}
      {!!erroPlanoMobile && <Text style={{color:cores.azul}}>{erroPlanoMobile}</Text>}
      <Botao texto="Consultar novamente" aoPressionar={()=>void consultarPlanoMobile()}/>
      {p?.ativa && <Botao texto="Voltar" aoPressionar={()=>setMostrarPlanoMobile(false)}/>}
      <Botao texto="Sair" aoPressionar={sairUsuario}/>
    </ScrollView></SafeAreaView>;
  }

  if (API_CENTRAL_ATIVA && acessoVigente && operacoesIdentidade===identidadePlano) return <OperationsMobile key={identidadePlano} admin={isAdmin} dark={escuro} contractsEnabled={!!planoMobile?.assinatura?.contratos} onClose={()=>setOperacoesIdentidade('')} onNavigate={dest=>{if(dest==='contratos'&&!planoMobile?.assinatura?.contratos){Alert.alert('Recurso indisponível','Seu plano não inclui contratos.');return;}setOperacoesIdentidade('');setMenuAberto(false);if(dest==='lista'||dest==='contratos')irPara(dest);else{if(dest==='historico')setEquipamentoSelecionado(null);navegarPara(dest);}}}/>;

  if (tela === 'login' || (!acessoVigente && !['registro','recuperarSenha'].includes(tela))) {
    return (
      <SafeAreaView style={e.loginArea}>
        <StatusBar style={escuro ? 'light' : 'dark'} />
        <View pointerEvents="none" style={e.loginFormaTopo} />
        <View pointerEvents="none" style={e.loginFormaBase} />
        <ScrollView contentContainerStyle={e.loginConteudo} keyboardShouldPersistTaps="handled">
          <View style={e.loginCabecalho}>
            <Image source={require('@/assets/images/logo-techtag.png')} style={[e.loginLogo, escuro && { tintColor: '#DCEBFF' }]} resizeMode="contain" />
            <Text style={e.loginTitulo}>TechTag</Text>
            <Text style={e.loginSubtitulo}>Inventário e Gestão de Ativos de TI</Text>
          </View>

          <View style={e.campoComIcone}>
            <Icone nome="email" cor={cores.secundario} tamanho={20} />
            <TextInput
              placeholderTextColor={cores.placeholder}
              style={e.campoComIconeInput}
              placeholder="seu@email.com"
              value={emailUsuario}
              onChangeText={setEmailUsuario}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              importantForAutofill="yes"
              accessibilityLabel="E-mail"
              returnKeyType="next"
            />
          </View>
          <View style={e.campoComIcone}>
            <Icone nome="cadeado" cor={cores.secundario} tamanho={20} />
            <TextInput
              placeholderTextColor={cores.placeholder}
              style={e.campoComIconeInput}
              placeholder="Digite sua senha"
              value={senhaUsuario}
              onChangeText={setSenhaUsuario}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              importantForAutofill="yes"
              accessibilityLabel="Senha"
              returnKeyType="go"
              onSubmitEditing={() => void entrarUsuario()}
            />
            <Pressable onPress={() => setMostrarSenha((atual) => !atual)} accessibilityRole="button" accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'} hitSlop={10}>
              <Icone nome={mostrarSenha ? 'olhoFechado' : 'olho'} cor={cores.secundario} tamanho={20} />
            </Pressable>
          </View>

          {!!avisoSessao && <Text accessibilityLiveRegion="polite" style={[e.ajuda, { textAlign: 'center', marginBottom: 12 }]}>{avisoSessao}</Text>}
          <Botao texto={entrando ? 'Entrando…' : 'Entrar'} aoPressionar={() => void entrarUsuario()} desabilitado={entrando} />
          {dicaPrimeiroAcesso && <Text style={[e.ajuda, { textAlign: 'center' }]}>Primeiro acesso neste aparelho: conectando ao servidor. Pode levar até 1 minuto.</Text>}

          <Pressable
            onPress={() => { setEmailRecuperacao(emailUsuario.trim().toLowerCase()); setCodigoEnviado(false); setCodigoRecuperacao(''); navegarPara('recuperarSenha'); }}
            style={e.linkCentral}
            accessibilityRole="button"
          >
            <Text style={e.link}>Esqueceu sua senha?</Text>
          </Pressable>

          <View style={e.loginRodape}>
            <Text style={e.loginRodapeTexto}>Não tem uma conta? </Text>
            <Pressable onPress={irParaRegistro} hitSlop={8} accessibilityRole="button">
              <Text style={e.link}>Criar conta</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (tela === 'registro') {
    const equipe = tipoContaCadastro === 'profissional';
    return (
      <SafeAreaView style={e.loginArea}>
        <StatusBar style={escuro ? 'light' : 'dark'} />
        <View pointerEvents="none" style={e.loginFormaTopo} />
        <View pointerEvents="none" style={e.loginFormaBase} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 28 }} keyboardShouldPersistTaps="handled">
          <View style={e.cartaoCriarConta}>
            <View style={e.cartaoCriarContaTopo}><Text style={e.cartaoCriarContaTitulo}>Criar conta</Text></View>
            <View style={e.cartaoCriarContaCorpo}>
              <Text style={[e.rotuloSegmento, { marginTop: 4 }]}>Tipo de conta</Text>
              <View style={e.segmentos}>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: !equipe }} style={[e.segmento, !equipe && e.segmentoAtivo]} onPress={() => { setTipoContaCadastro('individual'); setModoEquipeCadastro('criar'); }}>
                  <Text style={[e.segmentoTexto, !equipe && e.segmentoTextoAtivo]}>Individual</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityState={{ selected: equipe }} style={[e.segmento, equipe && e.segmentoAtivo]} onPress={() => setTipoContaCadastro('profissional')}>
                  <Text style={[e.segmentoTexto, equipe && e.segmentoTextoAtivo]}>Profissional (equipe)</Text>
                </Pressable>
              </View>
              {equipe && (
                <View style={e.segmentos}>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: modoEquipeCadastro === 'criar' }} style={[e.segmento, modoEquipeCadastro === 'criar' && e.segmentoAtivo]} onPress={() => setModoEquipeCadastro('criar')}>
                    <Text style={[e.segmentoTexto, modoEquipeCadastro === 'criar' && e.segmentoTextoAtivo]}>Criar instituição</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: modoEquipeCadastro === 'convite' }} style={[e.segmento, modoEquipeCadastro === 'convite' && e.segmentoAtivo]} onPress={() => setModoEquipeCadastro('convite')}>
                    <Text style={[e.segmentoTexto, modoEquipeCadastro === 'convite' && e.segmentoTextoAtivo]}>Entrar com convite</Text>
                  </Pressable>
                </View>
              )}
              {equipe && modoEquipeCadastro === 'criar' && (
                <CampoTexto rotulo="Nome da instituição" maxLength={LIMITES.instituicao} obrigatorio value={nomeInstituicaoCadastro} onChangeText={setNomeInstituicaoCadastro} placeholder="Empresa, escola ou órgão" />
              )}
              {equipe && modoEquipeCadastro === 'convite' && (
                <CampoTexto rotulo="Código de convite" obrigatorio value={codigoConviteCadastro} onChangeText={(v) => setCodigoConviteCadastro(v.toUpperCase())} placeholder="Ex.: A1B2C3" autoCapitalize="characters" maxLength={8} />
              )}
              <CampoTexto rotulo="Nome" maxLength={LIMITES.nome} obrigatorio value={nomeUsuario} onChangeText={setNomeUsuario} autoCapitalize="words" placeholder="Seu nome completo" />
              <CampoTexto rotulo="E-mail" maxLength={LIMITES.email} obrigatorio value={emailUsuario} onChangeText={setEmailUsuario} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="seu@email.com" />
              <CampoSenha rotulo="Senha" obrigatorio novo valor={senhaUsuario} aoMudar={setSenhaUsuario} placeholder="Crie uma senha" aoEnviar={() => void cadastrarUsuario()} />
              <RequisitosSenha senha={senhaUsuario} />
              <Botao texto="Criar conta" aoPressionar={() => void cadastrarUsuario()} />
              <Pressable onPress={() => { setEmailUsuario(''); setSenhaUsuario(''); navegarPara('login'); }} style={e.linkCentral} accessibilityRole="button">
                <Text style={e.link}>Já tenho uma conta</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (tela === 'recuperarSenha') {
    const modoLocal = !API_CENTRAL_ATIVA;
    const passoAtual = !codigoEnviado ? 1 : !codigoVerificado ? 2 : 3;
    const passo = (n: number, texto: string) => {
      const feito = passoAtual > n;
      const ativo = passoAtual === n;
      return (
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={[e.bolaTimeline, { width: 30, height: 30, borderRadius: 15, backgroundColor: feito || ativo ? cores.azulPreench : cores.azulClaro }]}>
            {feito ? <Icone nome="check" cor="#FFFFFF" tamanho={16} /> : <Text style={{ color: ativo ? '#FFFFFF' : cores.azulPillTexto, fontWeight: '800' }}>{n}</Text>}
          </View>
          <Text style={[e.ajuda, { marginTop: 4, marginBottom: 0, color: ativo ? cores.titulo : cores.secundario, fontWeight: ativo ? '800' : '500', textAlign: 'center' }]}>{texto}</Text>
        </View>
      );
    };
    const voltarPasso = () => {
      if (passoAtual === 3) { setCodigoVerificado(false); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); return; }
      if (passoAtual === 2) { usarOutroEmailRecuperacao(); return; }
      if (trocaSenhaLogado) { voltarTela(); return; }
      navegarPara('login');
    };
    return moldura(
      <Cabecalho titulo={trocaSenhaLogado ? 'Alterar senha' : 'Recuperar senha'} aoVoltar={voltarPasso} />,
      <>
        <View style={e.cartao}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 }}>
            {passo(1, 'E-mail')}
            {passo(2, 'Código')}
            {passo(3, 'Nova senha')}
          </View>

          {passoAtual === 1 && (
            <>
              <Text style={e.secaoTitulo}>{trocaSenhaLogado ? 'Confirme sua identidade' : 'Qual é o e-mail da sua conta?'}</Text>
              <Text style={e.ajuda}>
                {trocaSenhaLogado
                  ? 'Por segurança, enviaremos um código de 6 dígitos para o e-mail da sua conta. A senha só pode ser alterada depois de confirmar esse código.'
                  : 'Informe o e-mail cadastrado. Enviaremos um código de 6 dígitos, válido por 15 minutos.'}
              </Text>
              <CampoTexto rotulo="E-mail de recuperação" maxLength={LIMITES.email} value={emailRecuperacao} onChangeText={setEmailRecuperacao} placeholder="seu@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" editable={!trocaSenhaLogado} />
              <Botao texto={enviandoCodigo ? 'Enviando…' : trocaSenhaLogado ? 'Enviar código de confirmação' : 'Enviar código'} aoPressionar={() => void solicitarRecuperacaoSenha()} desabilitado={enviandoCodigo} />
            </>
          )}

          {passoAtual === 2 && (
            <>
              <Text style={e.secaoTitulo}>Digite o código</Text>
              <Text style={e.ajuda}>Enviamos um código de 6 dígitos para {emailRecuperacao}. Se não chegar em alguns minutos, confira a caixa de spam.</Text>
              <CampoTexto rotulo="Código de 6 dígitos" style={e.campoCodigo} value={codigoRecuperacao} onChangeText={(v) => setCodigoRecuperacao(v.replace(/\D/g, '').slice(0, 6))} placeholder="000000" keyboardType="number-pad" maxLength={6} textContentType="oneTimeCode" autoComplete="sms-otp" />
              <Botao texto={verificandoCodigo ? "Verificando…" : "Verificar código"} desabilitado={verificandoCodigo || enviandoCodigo} aoPressionar={() => void verificarCodigoRecuperacao()} />
              <Botao texto={segundosReenvio > 0 ? `Reenviar código em ${segundosReenvio}s` : 'Reenviar código'} tipo="secundario" aoPressionar={() => void solicitarRecuperacaoSenha()} desabilitado={segundosReenvio > 0 || enviandoCodigo} />
              {!trocaSenhaLogado && <Pressable onPress={usarOutroEmailRecuperacao} accessibilityRole="button" style={e.linkCentral}><Text style={e.link}>Usar outro e-mail</Text></Pressable>}
            </>
          )}

          {passoAtual === 3 && (
            <>
              <Text style={e.secaoTitulo}>Crie a nova senha</Text>
              <Text style={e.ajuda}>Código confirmado. Escolha uma senha com pelo menos 8 caracteres, com letras e números.</Text>
              <CampoSenha rotulo="Nova senha" novo valor={novaSenhaRecuperacao} aoMudar={setNovaSenhaRecuperacao} placeholder="Crie uma nova senha" />
              <RequisitosSenha senha={novaSenhaRecuperacao} />
              <CampoSenha rotulo="Confirmar nova senha" novo valor={confirmarSenhaRecuperacao} aoMudar={setConfirmarSenhaRecuperacao} placeholder="Digite a nova senha novamente" aoEnviar={() => void (modoLocal ? redefinirSenhaLocal() : redefinirSenhaRecuperada())} />
              <AvisoConfirmacao senha={novaSenhaRecuperacao} confirmacao={confirmarSenhaRecuperacao} />
              <Botao texto={redefinindoSenha ? 'Redefinindo…' : 'Redefinir senha'} aoPressionar={() => void (modoLocal ? redefinirSenhaLocal() : redefinirSenhaRecuperada())} desabilitado={redefinindoSenha} />
            </>
          )}
        </View>
        <Text style={[e.ajuda, { textAlign: 'center', paddingHorizontal: 12 }]}>
          Por segurança, o código expira em 15 minutos, aceita até 5 tentativas e só pode ser usado uma vez.
        </Text>
      </>,
    );
  }

  if (!usuarioLogado) return null;

  // ---------- leitor de QR Code (tela cheia) ----------

  if (tela === 'leitor') {
    const camera = permissaoCamera?.granted;
    return (
      <View style={e.leitorTela}>
        <StatusBar style="light" />
        {camera && (
          <CameraView
            style={e.leitorCamera}
            facing="back"
            enableTorch={lanterna}
            active={!qrLido}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={qrLido ? undefined : (resultado) => processarQrCode(String(resultado.data ?? ''))}
            onMountError={() => setErroLeituraQr('Não foi possível iniciar a câmera. Feche outros aplicativos que possam estar usando-a e tente novamente.')}
            accessibilityLabel="Câmera para leitura de QR Code"
          />
        )}
        <View pointerEvents="none" style={e.leitorEscuro} />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={e.leitorTopo}>
            <Pressable onPress={() => voltarTela()} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={e.cabecalhoBotao}>
              <Icone nome="esquerda" cor="#FFFFFF" tamanho={24} />
            </Pressable>
            <Text style={e.leitorTitulo}>Escanear QR Code</Text>
            <Pressable onPress={() => setLanterna((v) => !v)} accessibilityRole="button" accessibilityLabel={lanterna ? 'Desligar lanterna' : 'Ligar lanterna'} hitSlop={8} style={e.cabecalhoBotao}>
              <Icone nome="raio" cor={lanterna ? '#FFD84D' : '#FFFFFF'} tamanho={22} />
            </Pressable>
          </View>

          {!camera ? (
            <View style={e.leitorPermissao}>
              <Text style={e.secaoTitulo}>Precisamos da sua câmera</Text>
              <Text style={e.ajuda}>A câmera é usada somente para ler as etiquetas dos equipamentos.</Text>
              <Botao texto="Permitir acesso à câmera" aoPressionar={() => void solicitarPermissaoCamera()} />
              {permissaoCamera?.canAskAgain === false && (
                <>
                  <Text style={[e.ajuda, { color: cores.vermelhoTexto }]}>A permissão foi bloqueada nas configurações do aparelho. Ative a câmera para o TechTag e tente novamente.</Text>
                  <Botao texto="Abrir configurações" tipo="secundario" aoPressionar={() => void Linking.openSettings()} />
                </>
              )}
            </View>
          ) : (
            <View style={e.leitorCentro}>
              <View pointerEvents="none" style={e.leitorMoldura}>
                <View style={[e.leitorCanto, e.leitorCantoSE]} />
                <View style={[e.leitorCanto, e.leitorCantoSD]} />
                <View style={[e.leitorCanto, e.leitorCantoIE]} />
                <View style={[e.leitorCanto, e.leitorCantoID]} />
              </View>
              {qrLido && !erroLeituraQr && <ActivityIndicator color="#FFFFFF" style={{ marginTop: 18 }} />}
            </View>
          )}

          <View style={e.leitorRodape}>
            <View style={[e.leitorAviso, !!erroLeituraQr && e.leitorAvisoErro]} accessibilityRole={erroLeituraQr ? 'alert' : undefined}>
              <Icone nome="info" cor="#FFFFFF" tamanho={22} />
              <Text style={e.leitorAvisoTexto}>{erroLeituraQr || 'Aponte a câmera para o QR Code do equipamento.'}</Text>
            </View>
            {(!!erroLeituraQr || qrLido) && (
              <Pressable onPress={prepararLeitorQr} accessibilityRole="button" style={e.leitorLink}>
                <Text style={e.leitorLinkTexto}>Escanear novamente</Text>
              </Pressable>
            )}
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // ---------- início ----------

  if (tela === 'inicio') {
    return moldura(
      <Cabecalho
        plano
        esquerda={<BotaoIcone nome="menu" aoPressionar={() => setMenuAberto(true)} rotulo="Abrir menu" />}
        centro={(
          <View style={e.cabecalhoMarca}>
            <Image source={require('@/assets/images/logo-techtag.png')} style={e.cabecalhoLogo} resizeMode="contain" />
            <Text style={e.cabecalhoMarcaTexto}>TechTag</Text>
          </View>
        )}
        direita={<BotaoIcone nome="sino" aoPressionar={() => navegarPara('notificacoes')} rotulo="Notificações" ponto={totalAlertas > 0} />}
      />,
      <>
        <View style={e.cartaoSobreposto}>
          <Text style={e.saudacao}>Olá, {primeiroNome}!</Text>
          <Text style={e.saudacaoSub}>Aqui está o resumo do seu inventário.</Text>
          <View style={e.gradeResumo}>
            <View style={e.cartaoResumo}>
              <Icone nome="monitor" tamanho={22} />
              <Text style={e.resumoNumero}>{equipamentos.length}</Text>
              <Text style={e.resumoRotulo}>Equipamentos</Text>
            </View>
            <View style={e.cartaoResumo}>
              <Icone nome="monitor" tamanho={22} />
              <Text style={e.resumoNumero}>{locados.length}</Text>
              <Text style={e.resumoRotulo}>Locados</Text>
            </View>
            <View style={[e.cartaoResumo, e.cartaoResumoAlerta]}>
              <Icone nome="alerta" cor="#E8890C" tamanho={22} />
              <Text style={[e.resumoNumero, { color: '#D62F2F' }]}>{equipamentosComPrazo.length}</Text>
              <Text style={e.resumoRotulo}>Vencimentos próximos</Text>
            </View>
            <View style={e.cartaoResumo}>
              <Icone nome="usuario" tamanho={22} />
              <Text style={e.resumoNumero}>{semResponsavel.length}</Text>
              <Text style={e.resumoRotulo}>Sem responsável</Text>
            </View>
          </View>

          <View style={e.secaoLinha}>
            <Text style={e.secaoTitulo}>Vencimentos próximos</Text>
            <Pressable onPress={() => navegarRaiz('contratos')} accessibilityRole="button"><Text style={e.link}>Ver todos</Text></Pressable>
          </View>
          {equipamentosComPrazo.length === 0 && (
            <Text style={e.ajuda}>Nenhum equipamento locado vence nos próximos 90 dias.</Text>
          )}
          {equipamentosComPrazo.slice(0, 3).map(({ item, dias }, indice) => {
            const vencido = (dias as number) < 0;
            const tom: TomPilula = vencido || (dias as number) <= 30 ? 'vermelha' : 'laranja';
            return (
              <Pressable key={item.id} onPress={() => abrirEquipamento(item)} accessibilityRole="button" accessibilityLabel={`Abrir ${item.hostname}`} style={[e.linhaVencimento, indice > 0 && e.linhaVencimentoBorda]}>
                <View style={e.iconeQuadro}><Icone nome="monitor" tamanho={20} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={e.linhaTitulo}>{item.hostname}</Text>
                  <Text style={e.linhaSub} numberOfLines={1}>{item.empresaLocadora || item.responsavel || 'Locado'} • {textoPrazo(dias).replace('Vence em ', '').replace('Venceu há ', 'há ')}</Text>
                </View>
                <Pilula texto={vencido ? 'Vencido' : `${dias} ${dias === 1 ? 'dia' : 'dias'}`} tom={tom} />
              </Pressable>
            );
          })}
        </View>
        <View style={{ height: 24 }} />
      </>,
      { semPadding: true, semPainel: true },
    );
  }

  // ---------- lista de equipamentos ----------

  if (tela === 'lista') {
    const contagem = (filtro: 'Todos' | 'Próprios' | 'Locados') => filtro === 'Todos' ? equipamentos.length : equipamentos.filter((item) => filtro === 'Próprios' ? item.tipo === 'Proprio' : item.tipo === 'Locado').length;
    return moldura(
      <Cabecalho
        titulo="Equipamentos"
        aoVoltar={() => voltarTela()}
        direita={(
          <>
            <BotaoIcone nome="mais2" aoPressionar={() => iniciarNovoEquipamento()} rotulo="Novo equipamento" />
            <BotaoIcone nome="filtro" aoPressionar={() => setMostrarFiltro((v) => !v)} rotulo="Filtrar por situação" />
          </>
        )}
        filhos={(
          <View style={e.campoBusca}>
            <Icone nome="busca" cor={cores.secundario} tamanho={18} />
            <TextInput
              placeholderTextColor={cores.placeholder}
              style={e.campoBuscaInput}
              placeholder="Buscar por hostname, patrimônio..."
              value={busca}
              onChangeText={setBusca}
              accessibilityLabel="Buscar equipamentos por hostname, patrimônio, série ou responsável"
              returnKeyType="search"
            />
          </View>
        )}
      />,
      <>
        <View style={e.segmentosContratos}>
          {(['Todos', 'Próprios', 'Locados'] as const).map((filtro) => (
            <Pressable key={filtro} onPress={() => setFiltroEquipamentos(filtro)} accessibilityRole="button" accessibilityState={{ selected: filtroEquipamentos === filtro }} style={({ pressed }) => [e.segmentoContrato, filtroEquipamentos === filtro && e.segmentoContratoAtivo, pressed && e.pressionado]}>
              <Text style={e.segmentoContratoNumero}>{contagem(filtro)}</Text>
              <Text style={e.segmentoContratoRotulo}>{filtro}</Text>
            </Pressable>
          ))}
        </View>
        {mostrarFiltro && (
          <View style={e.painelFiltro}>
            <Text style={e.rotuloSegmento}>Situação</Text>
            <View style={[e.segmentos, { flexWrap: 'wrap', marginBottom: 0 }]}>
              {([['todos', 'Todas'], ['em_uso', 'Em uso'], ['estoque', 'Disponível'], ['manutencao', 'Manutenção'], ['baixado', 'Baixado']] as const).map(([valor, rotulo]) => (
                <Pressable key={valor} onPress={() => setFiltroStatus(valor)} accessibilityRole="button" accessibilityState={{ selected: filtroStatus === valor }} style={[e.segmento, { marginBottom: 6 }, filtroStatus === valor && e.segmentoAtivo]}>
                  <Text style={[e.segmentoTexto, filtroStatus === valor && e.segmentoTextoAtivo]}>{rotulo}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <View style={{ height: 8 }} />
        {equipamentosFiltrados.length === 0 ? (
          <View style={[e.cartao, e.vazio]}>
            <Icone nome="busca" cor={cores.azul} tamanho={30} />
            <Text style={e.vazioTitulo}>{equipamentos.length ? 'Nenhum resultado encontrado' : 'Seu inventário está vazio'}</Text>
            <Text style={e.vazioTexto}>{equipamentos.length ? 'Tente outra busca ou remova os filtros para ver outros equipamentos.' : 'Cadastre o primeiro equipamento para começar a organizar seus ativos.'}</Text>
            {equipamentos.length > 0 && (!!busca || filtroEquipamentos !== 'Todos' || filtroStatus !== 'todos')
              ? <Botao texto="Limpar busca e filtros" tipo="secundario" aoPressionar={() => { setBusca(''); setFiltroEquipamentos('Todos'); setFiltroStatus('todos'); }} />
              : <Botao texto="Novo equipamento" aoPressionar={() => iniciarNovoEquipamento()} />}
          </View>
        ) : equipamentosFiltrados.map((item) => {
          const setor = buscarResponsavel(item)?.setor || item.localizacao;
          return (
            <Pressable key={item.id} onPress={() => abrirEquipamento(item)} accessibilityRole="button" accessibilityLabel={`Abrir detalhes de ${item.hostname}`} style={({ pressed }) => [e.cartaoContratoItem, pressed && e.cartaoContratoItemPress]}>
              <View style={[e.acentoContrato, { backgroundColor: item.status === "manutencao" ? cores.laranjaTexto : item.status === "baixado" ? cores.vermelhoTexto : cores.azul }]} />
              <View style={e.corpoContratoItem}>
              <View style={e.iconeQuadro}><Icone nome="monitor" tamanho={20} /></View>
              <View style={e.contratoDados}>
                <Text style={e.contratoFornecedor} numberOfLines={1}>{item.hostname}</Text>
                <Text style={e.contratoNumero} numberOfLines={1}>{setor ? `${setor} • ` : ''}{item.responsavel || 'Sem responsável'}</Text>
              </View>
              <Pilula texto={item.tipo === 'Locado' ? 'Locado' : 'Próprio'} tom={item.tipo === 'Locado' ? 'azul' : 'verde'} />
              <View style={{ marginLeft: 6 }}><Icone nome="direita" cor={cores.secundario} tamanho={18} /></View>
              </View>
            </Pressable>
          );
        })}
      </>,
    );
  }

  // ---------- cadastro / edição ----------

  if (tela === 'cadastro') {
    const contratoEscolhido = contratos.find((c) => c.id === contratoVinculadoId);
    const opcoesModelo = marca ? [...(MODELOS_POR_MARCA[marca] ?? []), 'Outro'] : [];
    const comMonitor = TIPOS_COM_MONITOR.includes(tipoEquipamento);
    const semResponsavelPorStatus = statusEquipamento === 'estoque' || statusEquipamento === 'baixado';
    const nomesResponsaveis = [...new Set(responsaveis.map((r) => r.nome.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    if (responsavelEscolhido && ![SEM_RESPONSAVEL, NOVO_RESPONSAVEL, ...nomesResponsaveis].includes(responsavelEscolhido)) nomesResponsaveis.push(responsavelEscolhido);
    const tipoLista = TIPOS_EQUIPAMENTO.includes(tipoEquipamento) ? TIPOS_EQUIPAMENTO : [...TIPOS_EQUIPAMENTO, tipoEquipamento];
    return moldura(
      <Cabecalho
        titulo={editandoId ? 'Editar equipamento' : 'Novo equipamento'}
        aoVoltar={cancelarCadastro}
        direita={editandoId && isAdmin && equipamentoAtual ? <BotaoIcone nome="lixeira" rotulo="Excluir equipamento" aoPressionar={() => excluirEquipamento(equipamentoAtual)} /> : undefined}
      />,
      <>
        <CampoTexto rotulo="Hostname" maxLength={LIMITES.hostname} obrigatorio value={hostname} onChangeText={setHostname} placeholder="Ex: PC-FIN-023" autoCapitalize="characters" autoCorrect={false} />
        <CampoTexto rotulo="Patrimônio" maxLength={LIMITES.patrimonio} obrigatorio={tipo === 'Proprio'} value={patrimonio} onChangeText={setPatrimonio} placeholder="Ex: PAT-00125" autoCapitalize="characters" autoCorrect={false} />
        <Text style={e.ajuda}>{tipo === 'Proprio' ? 'Obrigatório para equipamentos próprios.' : 'Opcional para equipamentos locados.'}</Text>

        <Seletor rotulo="Marca" obrigatorio valor={marca} opcoes={MARCAS} placeholder="Selecione a marca" aoEscolher={escolherMarca} />
        {marca === 'Outra' && <CampoTexto rotulo="Qual marca?" maxLength={LIMITES.marca} obrigatorio value={marcaOutra} onChangeText={setMarcaOutra} placeholder="Informe a marca" />}
        {marca !== 'Outra' && (
          <Seletor
            rotulo="Modelo" obrigatorio valor={modelo} opcoes={opcoesModelo} placeholder={marca ? 'Selecione o modelo' : 'Selecione a marca primeiro'}
            desabilitado={!marca} aoEscolher={(v) => { animar(); setModelo(v); if (v !== 'Outro') setModeloOutro(''); }}
          />
        )}
        {(modelo === 'Outro' || marca === 'Outra') && <CampoTexto rotulo="Informe o modelo" maxLength={LIMITES.modelo} obrigatorio value={modeloOutro} onChangeText={setModeloOutro} placeholder="Ex: OptiPlex 7010" />}

        <CampoTexto rotulo="Número de série" maxLength={LIMITES.serie} obrigatorio value={numeroSerieDesktop} onChangeText={setNumeroSerieDesktop} placeholder="Ex: SN123456789" autoCapitalize="characters" autoCorrect={false} />
        <Seletor rotulo="Tipo" obrigatorio valor={tipoEquipamento} opcoes={tipoLista} placeholder="Selecione o tipo" aoEscolher={escolherTipoEquipamento} />

        {comMonitor && (
          <>
            <Rotulo texto="Número de série do monitor (opcional)" />
            {monitores.map((numeroSerie, indice) => (
              <View key={indice} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <TextInput placeholderTextColor={cores.placeholder} style={[e.campo, { flex: 1 }]} maxLength={LIMITES.serie} placeholder={`Série do monitor ${indice + 1}`} autoCapitalize="characters" value={numeroSerie} onChangeText={(valor) => atualizarMonitor(indice, valor)} />
                {monitores.length > 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remover monitor ${indice + 1}`} onPress={() => { animar(); removerMonitor(indice); }} style={{ padding: 10 }}>
                    <Icone nome="fechar" cor={cores.vermelhoTexto} tamanho={20} />
                  </Pressable>
                )}
              </View>
            ))}
            <Pressable onPress={() => { animar(); adicionarMonitor(); }} accessibilityRole="button" style={{ paddingVertical: 4 }}><Text style={e.link}>+ Adicionar outro monitor</Text></Pressable>
          </>
        )}

        <Text style={e.rotulo}>Propriedade</Text>
        <View style={{ flexDirection: 'row' }}>
          <Radio texto="Próprio" ativo={tipo === 'Proprio'} aoPressionar={() => escolherPropriedade('Proprio')} />
          <Radio texto="Locado" ativo={tipo === 'Locado'} aoPressionar={() => escolherPropriedade('Locado')} />
        </View>

        {tipo === 'Locado' && (contratos.length === 0 ? (
          <View style={e.secaoCartao}>
            <Text style={e.secaoCartaoTitulo}>CONTRATO DE LOCAÇÃO</Text>
            <Text style={e.ajuda}>Equipamentos locados precisam estar vinculados a um contrato, e ainda não há contratos cadastrados.{isAdmin ? '' : ' Peça ao administrador da equipe para cadastrar o contrato.'}</Text>
            {isAdmin && <Botao texto="Cadastrar contrato" tipo="secundario" aoPressionar={() => { vincularContratoNovo.current = true; abrirNovoContrato(); }} />}
          </View>
        ) : (
          <>
            <Seletor
              rotulo="Contrato de locação" obrigatorio buscavel
              valor={contratoEscolhido ? `${contratoEscolhido.fornecedor} • ${contratoEscolhido.numero}` : ''}
              opcoes={contratos.filter(c=>tipoContrato(c.tipo_contrato)==='locacao').map((c) => `${c.fornecedor} • ${c.numero}`)} placeholder="Buscar e selecionar o contrato" aoEscolher={escolherContratoVinculado}
            />
            {contratoEscolhido && (
              <View style={[e.secaoCartao, { marginTop: 10 }]}>
                <Text style={e.secaoCartaoTitulo}>DADOS DO CONTRATO</Text>
                <View style={{ height: 8 }} />
                <LinhaInfo icone="predio" rotulo="Locadora" valor={contratoEscolhido.fornecedor} />
                <LinhaInfo icone="hash" rotulo="Número do contrato" valor={contratoEscolhido.numero} />
                <LinhaInfo icone="calendario" rotulo="Vencimento" valor={dataApiParaTela(contratoEscolhido.data_vencimento)} acao={<Pilula texto={statusPorDias(diasAteVencimento(dataApiParaTela(contratoEscolhido.data_vencimento)))} tom={tomDoVencimento(diasAteVencimento(dataApiParaTela(contratoEscolhido.data_vencimento)))} />} />
              </View>
            )}
            {isAdmin && <Pressable onPress={() => { vincularContratoNovo.current = true; abrirNovoContrato(); }} accessibilityRole="button" style={{ paddingVertical: 8 }}><Text style={e.link}>+ Cadastrar novo contrato</Text></Pressable>}
          </>
        ))}

        <Seletor
          rotulo="Status inicial" obrigatorio valor={OPCOES_STATUS.find(([v]) => v === statusEquipamento)?.[1] ?? ''}
          opcoes={OPCOES_STATUS.map(([, r]) => r)} placeholder="Selecione o status" aoEscolher={escolherStatus}
        />
        <Seletor
          rotulo="Responsável" valor={semResponsavelPorStatus ? SEM_RESPONSAVEL : responsavelEscolhido}
          opcoes={[SEM_RESPONSAVEL, ...nomesResponsaveis, ...(isAdmin ? [NOVO_RESPONSAVEL] : [])]} placeholder="Sem responsável"
          desabilitado={semResponsavelPorStatus} aoEscolher={escolherResponsavelForm}
          ajuda={semResponsavelPorStatus ? 'Equipamentos disponíveis em estoque ou baixados ficam sem responsável.' : undefined}
        />
        {!semResponsavelPorStatus && responsavelEscolhido === NOVO_RESPONSAVEL && (
          <CampoTexto rotulo="Nome do novo responsável" maxLength={LIMITES.nome} obrigatorio value={responsavelNovo} onChangeText={setResponsavelNovo} autoCapitalize="words" placeholder="Ex: Maria Oliveira" />
        )}

        <Botao texto="Salvar" aoPressionar={() => void cadastrarEquipamento()} />
      </>,
    );
  }

  // ---------- detalhes do equipamento ----------

  if (tela === 'detalhes' && equipamentoAtual) {
    const item = equipamentoAtual;
    const resp = buscarResponsavel(item);
    const locado = item.tipo === 'Locado';
    return moldura(
      <Cabecalho titulo="Detalhes do equipamento" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartaoEquip}>
          <View style={e.iconeEquipGrande}><Icone nome="monitor" tamanho={34} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[e.hostnameGrande, { flexShrink: 1 }]} numberOfLines={1}>{item.hostname}</Text>
              <Pressable onPress={() => iniciarEdicao(item)} accessibilityRole="button" accessibilityLabel={`Editar ${item.hostname}`} hitSlop={10} style={{ marginLeft: 8 }}>
                <Icone nome="editar" tamanho={17} />
              </Pressable>
            </View>
            <View style={e.pilulasLinha}>
              <Pilula texto={locado ? 'Locado' : 'Próprio'} tom={locado ? 'azul' : 'verde'} />
              <View style={{ width: 8 }} />
              <Pilula texto={rotuloStatus(item.status)} tom={tomStatus(item.status)} />
            </View>
          </View>
        </View>

        <View style={e.abas}>
          <View style={[e.aba, e.abaAtiva]}><Text style={[e.abaTexto, e.abaTextoAtiva]}>Informações</Text></View>
          <Pressable style={e.aba} onPress={() => abrirContratoDoEquipamento(item)} accessibilityRole="button"><Text style={e.abaTexto}>Contrato</Text></Pressable>
          <Pressable style={e.aba} onPress={() => navegarPara('historico')} accessibilityRole="button"><Text style={e.abaTexto}>Histórico</Text></Pressable>
        </View>

        <Text style={[e.tituloBloco, { marginTop: 4 }]}>Informações gerais</Text>
        <LinhaInfo
          icone="monitor" rotulo="Hostname" valor={item.hostname}
          acao={<Pressable onPress={() => void copiarTexto(item.hostname, 'Hostname')} accessibilityRole="button" accessibilityLabel="Copiar hostname" hitSlop={10}><Icone nome="copiar" cor={cores.secundario} tamanho={18} /></Pressable>}
        />
        <LinhaInfo icone="etiqueta" rotulo="Patrimônio" valor={item.patrimonio} />
        <LinhaInfo icone="hash" rotulo="Número de série" valor={item.numeroSerieDesktop} />
        <LinhaInfo icone="chip" rotulo="Marca / Modelo" valor={[item.marca, item.modelo].filter(Boolean).join(' ')} />
        <LinhaInfo icone="monitor" rotulo="Tipo" valor={item.tipoEquipamento} />
        {locado && <LinhaInfo icone="predio" rotulo="Empresa locadora" valor={item.empresaLocadora} />}
        {locado && <LinhaInfo icone="calendario" rotulo="Vencimento do contrato" valor={vencimentoEfetivo(item)} />}
        {item.monitores.length > 0 && <LinhaInfo icone="monitor" rotulo="Monitores" valor={item.monitores.join(', ')} />}

        <Text style={e.tituloBloco}>Responsável</Text>
        <Pressable onPress={() => abrirResponsavel(item.responsavel, true)} accessibilityRole="button" accessibilityLabel="Abrir responsável" style={({ pressed }) => [e.itemLista, pressed && e.pressionado]}>
          <Avatar nome={item.responsavel || 'Sem responsável'} />
          <View style={e.itemDados}>
            <Text style={e.linhaTitulo}>{item.responsavel || 'Sem responsável'}</Text>
            <Text style={e.linhaSub}>{item.responsavel ? (resp?.setor || 'Setor não informado') : 'Toque para definir o responsável'}</Text>
          </View>
          <Icone nome="direita" cor={cores.secundario} tamanho={18} />
        </Pressable>

        <View style={e.cartaoQr}>
          <QRCode value={`TECHTAG:${item.id}`} size={170} getRef={(ref: any) => { qrRef.current = ref; }} />
          <Text style={[e.ajuda, { textAlign: 'center' }]}>Etiqueta QR Code do equipamento</Text>
        </View>
        <Botao texto="Exportar etiqueta (PDF)" tipo="secundario" aoPressionar={() => void exportarEtiqueta()} />
      </>,
    );
  }

  // ---------- contratos ----------

  if (tela === 'contratos') {
    const lista = contratos
      .filter(c=>filtroTipoContrato==='todos'||tipoContrato(c.tipo_contrato)===filtroTipoContrato)
      .map((c) => ({ c, dias: diasAteVencimento(dataApiParaTela(c.data_vencimento)) }))
      .sort((x, y) => (x.dias ?? 99999) - (y.dias ?? 99999)); // mais urgentes primeiro
    const vigentes = lista.filter((x) => x.dias === null || x.dias >= 0);
    const vencendo = lista.filter((x) => x.dias !== null && x.dias >= 0 && x.dias <= 90);
    const vencidos = lista.filter((x) => x.dias !== null && x.dias < 0);
    const exibidos = filtroContratos === 'todos' ? lista : filtroContratos === 'vigentes' ? vigentes : filtroContratos === 'vencendo' ? vencendo : vencidos;
    const abas: Array<['todos' | 'vigentes' | 'vencendo' | 'vencidos', string, number]> = [['todos', 'Todos', lista.length], ['vigentes', 'Vigentes', vigentes.length], ['vencendo', 'Vencendo', vencendo.length], ['vencidos', 'Vencidos', vencidos.length]];
    const corStatus = (dias: number | null) => (statusPorDias(dias) === 'Vencido' ? cores.vermelhoTexto : statusPorDias(dias) === 'Atenção' ? '#E8890C' : '#22A559');
    const fundoStatus = (dias: number | null) => (statusPorDias(dias) === 'Vencido' ? cores.vermelhoFundo : statusPorDias(dias) === 'Atenção' ? cores.laranjaFundo : cores.verdeFundo);
    const textoStatus = (dias: number | null) => (statusPorDias(dias) === 'Vencido' ? cores.vermelhoTexto : statusPorDias(dias) === 'Atenção' ? cores.laranjaTexto : cores.verdeTexto);
    return moldura(
      <Cabecalho titulo="Contratos" aoVoltar={() => voltarTela()} direita={isAdmin ? <BotaoIcone nome="mais2" aoPressionar={() => abrirNovoContrato()} rotulo="Novo contrato" /> : undefined} />,
      <>
        <Seletor rotulo="Tipo de contrato" valor={filtroTipoContrato==='todos'?'Todos':contractTypes[filtroTipoContrato]} opcoes={['Todos',...contractTypeKeys.map(k=>contractTypes[k])]} aoEscolher={v=>setFiltroTipoContrato(contractTypeKeys.find(k=>contractTypes[k]===v)??'todos')} placeholder="Todos"/>
        <View style={e.segmentosContratos}>
          {abas.map(([id, rotulo, total]) => {
            const ativo = filtroContratos === id;
            const corNumero = id === 'vigentes' ? cores.verdeTexto : id === 'vencendo' ? cores.laranjaTexto : id === 'vencidos' ? cores.vermelhoTexto : cores.titulo;
            return (
              <Pressable key={id} onPress={() => { animar(); setFiltroContratos(id); }} accessibilityRole="button" accessibilityState={{ selected: ativo }} accessibilityLabel={`${rotulo}: ${total}`} style={({ pressed }) => [e.segmentoContrato, ativo && e.segmentoContratoAtivo, pressed && e.pressionado]}>
                <Text style={[e.segmentoContratoNumero, { color: corNumero }]}>{total}</Text>
                <Text style={[e.segmentoContratoRotulo, ativo && { color: cores.titulo }]} numberOfLines={1}>{rotulo}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ height: 6 }} />
        {exibidos.length === 0 ? (
          <View style={[e.cartao, e.vazio]}>
            <Icone nome="arquivo" cor={cores.azul} tamanho={30} />
            <Text style={e.vazioTitulo}>{contratos.length ? 'Nenhum contrato neste filtro' : 'Nenhum contrato cadastrado'}</Text>
            <Text style={e.vazioTexto}>{contratos.length ? 'Escolha outro filtro para ver os demais contratos.' : isAdmin ? 'Cadastre os contratos com fornecedor, número e vigência para acompanhar os vencimentos.' : 'Somente o administrador da equipe cadastra contratos.'}</Text>
            {contratos.length === 0 && isAdmin && <Botao texto="Novo contrato" aoPressionar={() => abrirNovoContrato()} />}
          </View>
        ) : exibidos.map(({ c, dias }) => {
          const status = statusPorDias(dias);
          return (
            <Pressable
              key={c.id}
              onPress={() => abrirContrato(c)}
              accessibilityRole="button"
              accessibilityLabel={`Contrato ${c.numero} de ${c.fornecedor}, ${status}, ${textoPrazo(dias)}`}
              style={({ pressed }) => [e.cartaoContratoItem, pressed && e.cartaoContratoItemPress]}
            >
              <View style={[e.acentoContrato, { backgroundColor: corStatus(dias) }]} />
              <View style={e.corpoContratoItem}>
                <View style={e.iconeQuadro}><Icone nome="cartaoContrato" tamanho={20} /></View>
                <View style={e.contratoDados}>
                  <Text style={e.contratoFornecedor} numberOfLines={1}>{c.fornecedor}</Text>
                  <Text style={e.contratoNumero} numberOfLines={2}>{contractTypeLabel(c.tipo_contrato)} · {c.numero}</Text><Text style={e.contratoNumero} numberOfLines={1}>Até {dataApiParaTela(c.data_vencimento) || '—'}</Text>
                  <View style={e.contratoLinhaPrazo}>
                    <Icone nome="relogio" cor={textoStatus(dias)} tamanho={14} />
                    <Text style={[e.contratoPrazo, { color: textoStatus(dias), marginTop: 0, marginLeft: 5 }]}>{textoPrazo(dias)}</Text>
                  </View>
                </View>
                <View style={e.contratoLado}>
                  <View style={[e.seloContrato, { backgroundColor: fundoStatus(dias) }]}>
                    <View style={[e.seloContratoPonto, { backgroundColor: textoStatus(dias) }]} />
                    <Text style={[e.pilulaTexto, { color: textoStatus(dias) }]}>{status}</Text>
                  </View>
                  <Icone nome="direita" cor={cores.secundario} tamanho={18} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </>,
    );
  }

  if (tela === 'contratoDetalhe') {
    const contrato = (contratoDetalheId ? contratos.find((c) => c.id === contratoDetalheId) : null) ?? contratoSintetico;
    if (!contrato) { return moldura(<Cabecalho titulo="Contrato" aoVoltar={() => voltarTela()} />, <Text style={e.ajuda}>Contrato não encontrado.</Text>); }
    const dias = diasAteVencimento(dataApiParaTela(contrato.data_vencimento));
    const vinculados = equipamentos.filter((item) => item.contratoId === contrato.id || (tipoContrato(contrato.tipo_contrato)==='locacao' && !item.contratoId && item.tipo === 'Locado' && item.empresaLocadora.trim().toLowerCase() === contrato.fornecedor.trim().toLowerCase()));
    return moldura(
      <Cabecalho titulo="Contrato" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartao}>
          <View style={e.cabecalhoContrato}>
            <View style={e.iconeContrato}><Icone nome="cartaoContrato" cor="#FFFFFF" tamanho={28} /></View>
            <View style={{ flex: 1 }}>
              <Text style={e.linhaTitulo}>{contrato.fornecedor}</Text>
              <Text style={e.linhaSub}>{contractTypeLabel(contrato.tipo_contrato)}</Text>
            </View>
            <Pilula texto={statusPorDias(dias) === 'Vencido' ? 'Vencido' : 'Ativo'} tom={statusPorDias(dias) === 'Vencido' ? 'vermelha' : 'verde'} />
          </View>
          <View style={[e.detalheContratoLinha, e.linhaVencimentoBorda]}>
            <View style={e.infoIcone}><Icone nome="hash" tamanho={19} /></View>
            <View><Text style={e.infoRotulo}>Número do contrato</Text><Text style={e.infoValor}>{contrato.numero}</Text></View>
          </View>
          <View style={e.detalheContratoLinha}>
            <View style={e.infoIcone}><Icone nome="calendario" tamanho={19} /></View>
            <View><Text style={e.infoRotulo}>Data de início</Text><Text style={e.infoValor}>{dataApiParaTela(contrato.data_inicio) || '—'}</Text></View>
          </View>
          <View style={e.detalheContratoLinha}>
            <View style={e.infoIcone}><Icone nome="calendario" tamanho={19} /></View>
            <View><Text style={e.infoRotulo}>Data de vencimento</Text><Text style={e.infoValor}>{dataApiParaTela(contrato.data_vencimento) || '—'}</Text></View>
          </View>
          <View style={e.prazoBloco}>
            <View style={[e.iconeQuadro, { backgroundColor: '#FFFFFF' }]}><Icone nome="calendario" tamanho={22} /></View>
            <View>
              <Text style={e.prazoTitulo}>{dias !== null && dias < 0 ? 'Contrato vencido' : 'Prazo restante'}</Text>
              <Text style={[e.prazoValor, dias !== null && dias < 0 && { color: cores.vermelhoTexto }]}>
                {dias === null ? '—' : dias < 0 ? `${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'dia' : 'dias'} de atraso` : `${dias} ${dias === 1 ? 'dia' : 'dias'}`}
              </Text>
            </View>
          </View>
          <Text style={e.eventoTitulo}>Observações</Text>
          <Text style={[e.eventoDescricao, { color: cores.secundario }]}>{contrato.observacoes || 'Sem observações.'}</Text>
        </View>
        {vinculados.length > 0 && (
          <>
            <Text style={e.tituloBloco}>Equipamentos deste contrato ({vinculados.length})</Text>
            {vinculados.map((item) => (
              <Pressable key={item.id} onPress={() => abrirEquipamento(item)} accessibilityRole="button" style={({ pressed }) => [e.itemLista, pressed && e.pressionado]}>
                <View style={e.iconeQuadro}><Icone nome="monitor" tamanho={20} /></View>
                <View style={e.itemDados}><Text style={e.linhaTitulo}>{item.hostname}</Text><Text style={e.linhaSub}>{item.responsavel || 'Sem responsável'}</Text></View>
                <Icone nome="direita" cor={cores.secundario} tamanho={18} />
              </Pressable>
            ))}
          </>
        )}
        {isAdmin && (contrato.id
          ? <Botao texto="Ver detalhes do contrato" aoPressionar={() => { iniciarEdicaoContrato(contrato); navegarPara('contratoForm'); }} />
          : <Botao texto="Cadastrar este contrato" aoPressionar={() => abrirNovoContrato(contrato)} />)}
      </>,
    );
  }

  if (tela === 'contratoForm') {
    return moldura(
      <Cabecalho titulo={contratoEditandoId ? 'Editar contrato' : 'Novo contrato'} aoVoltar={() => { vincularContratoNovo.current = false; limparFormularioContrato(); voltarTela(); }} />,
      <>
        {vincularContratoNovo.current?<Text style={e.ajuda}>Tipo de contrato: Locação (vínculo com equipamento)</Text>:<Seletor rotulo="Tipo de contrato" obrigatorio valor={contractTypes[contratoTipo]} opcoes={contractTypeKeys.map(k=>contractTypes[k])} aoEscolher={v=>setContratoTipo(contractTypeKeys.find(k=>contractTypes[k]===v)??'locacao')} placeholder="Selecione o tipo"/>}
        <CampoTexto rotulo="Fornecedor" maxLength={LIMITES.fornecedor} obrigatorio value={contratoFornecedor} onChangeText={setContratoFornecedor} placeholder="Nome da empresa fornecedora" />
        <CampoTexto rotulo="Número do contrato" maxLength={LIMITES.contratoNumero} obrigatorio value={contratoNumero} onChangeText={setContratoNumero} placeholder="Ex: CT-2026-001" autoCapitalize="characters" />
        <View style={e.secaoCartao}>
          <Text style={e.secaoCartaoTitulo}>VIGÊNCIA</Text>
          <CampoData rotulo="Data de início" obrigatorio valor={contratoInicio} aoMudar={setContratoInicio} atalhos={[{ rotulo: 'Hoje', valor: dataParaTexto(new Date()) }]} />
          <CampoData
            rotulo="Data de vencimento" obrigatorio valor={contratoVencimento} aoMudar={setContratoVencimento} minimo={contratoInicio}
            atalhos={[6, 12, 24, 36].map((m) => ({ rotulo: m < 12 ? `+${m} meses` : `+${m / 12} ${m === 12 ? 'ano' : 'anos'}`, valor: somarMeses(contratoInicio.length === 10 ? contratoInicio : dataParaTexto(new Date()), m) }))}
          />
          {!!duracaoEntreDatas(contratoInicio, contratoVencimento) && <Text style={[e.ajuda, { fontWeight: '700', color: cores.titulo }]}>Vigência: {duracaoEntreDatas(contratoInicio, contratoVencimento)}</Text>}
        </View>
        <CampoTexto rotulo="Observações" maxLength={LIMITES.observacoes} style={e.campoMultilinha} value={contratoObservacoes} onChangeText={setContratoObservacoes} placeholder="Serviços, equipamentos cobertos, condições..." multiline textAlignVertical="top" />
        <Botao texto={contratoEditandoId ? 'Salvar alterações' : 'Salvar contrato'} aoPressionar={() => void salvarContrato()} />
        {!!contratoEditandoId && isAdmin && (
          <Botao texto="Excluir contrato" tipo="perigo" aoPressionar={() => { const alvo = contratos.find((c) => c.id === contratoEditandoId); if (alvo) excluirContrato(alvo); }} />
        )}
      </>,
    );
  }

  // ---------- responsáveis ----------

  if (tela === 'responsaveis') {
    const nomes = [...new Set([...responsaveis.map((r) => r.nome.trim()), ...equipamentos.map((i) => i.responsavel.trim())].filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return moldura(
      <Cabecalho titulo="Responsáveis" aoVoltar={() => voltarTela()} />,
      nomes.length === 0 ? (
        <View style={[e.cartao, e.vazio]}>
          <Icone nome="usuario" cor={cores.azul} tamanho={30} />
          <Text style={e.vazioTitulo}>Nenhum responsável ainda</Text>
          <Text style={e.vazioTexto}>Defina o responsável pelo equipamento na tela de detalhes.</Text>
        </View>
      ) : (
        <>
          {nomes.map((nome) => {
            const total = equipamentos.filter((i) => i.responsavel.trim() === nome).length;
            const dados = responsaveis.find((r) => r.nome.trim().toLowerCase() === nome.toLowerCase());
            return (
              <Pressable key={nome} onPress={() => abrirResponsavel(nome, false)} accessibilityRole="button" style={({ pressed }) => [e.itemLista, pressed && e.pressionado]}>
                <Avatar nome={nome} />
                <View style={e.itemDados}>
                  <Text style={e.linhaTitulo}>{nome}</Text>
                  <Text style={e.linhaSub}>{dados?.setor ? `${dados.setor} • ` : ''}{total} {total === 1 ? 'equipamento' : 'equipamentos'}</Text>
                </View>
                <Icone nome="direita" cor={cores.secundario} tamanho={18} />
              </Pressable>
            );
          })}
        </>
      ),
    );
  }

  if (tela === 'responsavelDetalhe') {
    const ctx = contextoEquipamento ? equipamentoAtual : null;
    const resp = buscarResponsavel(ctx, responsavelAlvo);
    const periodos = ctx ? historicoDeResponsaveis(ctx) : [];
    const doResponsavel = equipamentos.filter((i) => i.responsavel.trim() === responsavelAlvo.trim() && !!responsavelAlvo);
    return moldura(
      <Cabecalho titulo="Usuário responsável" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartao}>
          <View style={e.cabecalhoContrato}>
            <Avatar nome={responsavelAlvo || 'Sem responsável'} />
            <View style={{ flex: 1 }}>
              <Text style={e.linhaTitulo}>{responsavelAlvo || 'Sem responsável'}</Text>
              <Text style={e.linhaSub}>{resp?.setor || 'Setor não informado'}</Text>
            </View>
            {!!responsavelAlvo && <Pilula texto="Ativo" tom="verde" />}
          </View>
          <LinhaInfo icone="email" rotulo="E-mail" valor={resp?.email ?? ''} />
          <LinhaInfo icone="telefone" rotulo="Telefone" valor={resp?.telefone ?? ''} />
          <LinhaInfo icone="usuarios" rotulo="Setor" valor={resp?.setor ?? ''} />
          <LinhaInfo icone="predio" rotulo="Unidade" valor={resp?.unidade ?? ''} />
        </View>
        {ctx ? (
          <>
            <Text style={e.tituloBloco}>Histórico de responsáveis</Text>
            {periodos.length === 0 && <Text style={e.ajuda}>Nenhum responsável definido para este equipamento.</Text>}
            {periodos.map((p, i) => (
              <View key={`${p.nome}-${i}`} style={e.linhaTimeline}>
                <View style={[e.colunaTimeline, { width: 24 }]}>
                  <View style={[e.pontoTimeline, { backgroundColor: p.fim ? '#9AA7BA' : '#22A559' }]} />
                  {i < periodos.length - 1 && <View style={e.fioTimeline} />}
                </View>
                <View style={e.textoTimeline}>
                  <Text style={e.eventoTitulo}>{p.nome}</Text>
                  <Text style={e.eventoMeta}>{p.inicio || '—'} – {p.fim || 'Atual'}</Text>
                </View>
              </View>
            ))}
          </>
        ) : (
          <>
            <Text style={e.tituloBloco}>Equipamentos sob responsabilidade ({doResponsavel.length})</Text>
            {doResponsavel.map((item) => (
              <Pressable key={item.id} onPress={() => abrirEquipamento(item)} accessibilityRole="button" style={({ pressed }) => [e.itemLista, pressed && e.pressionado]}>
                <View style={e.iconeQuadro}><Icone nome="monitor" tamanho={20} /></View>
                <View style={e.itemDados}><Text style={e.linhaTitulo}>{item.hostname}</Text><Text style={e.linhaSub}>{item.marca} {item.modelo}</Text></View>
                <Icone nome="direita" cor={cores.secundario} tamanho={18} />
              </Pressable>
            ))}
          </>
        )}
        {isAdmin && <Botao texto="Editar responsável" tipo="secundario" aoPressionar={iniciarEdicaoResponsavel} />}
      </>,
    );
  }

  if (tela === 'editarResponsavel') {
    return moldura(
      <Cabecalho titulo="Editar responsável" aoVoltar={() => voltarTela()} />,
      <>
        {contextoEquipamento && <Text style={e.ajuda}>Informe outro nome para transferir o equipamento a outra pessoa. A troca fica registrada no histórico.</Text>}
        <CampoTexto rotulo="Nome" maxLength={LIMITES.nome} obrigatorio value={respNome} onChangeText={setRespNome} editable={contextoEquipamento} autoCapitalize="words" placeholder="Nome do responsável" />
        <CampoTexto rotulo="E-mail" maxLength={LIMITES.email} value={respEmail} onChangeText={setRespEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="nome@empresa.com" />
        <CampoTexto rotulo="Telefone" maxLength={LIMITES.telefone} value={respTelefone} onChangeText={(v) => setRespTelefone(mascararTelefone(v))} keyboardType="phone-pad" placeholder="(11) 98765-4321" />
        <CampoTexto rotulo="Setor" maxLength={LIMITES.setor} value={respSetor} onChangeText={setRespSetor} placeholder="Ex: Financeiro" />
        <CampoTexto rotulo="Unidade" maxLength={LIMITES.unidade} value={respUnidade} onChangeText={setRespUnidade} placeholder="Ex: Matriz" />
        <Botao texto="Salvar" aoPressionar={() => void salvarResponsavel()} />
      </>,
    );
  }

  // ---------- histórico ----------

  if (tela === 'historico') {
    const lista = eventos
      .filter((ev) => !equipamentoAtual || ev.equipamento_id === equipamentoAtual.id)
      .sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));
    return moldura(
      <Cabecalho titulo="Histórico do equipamento" aoVoltar={() => voltarTela()} />,
      lista.length === 0 ? (
        <View style={[e.cartao, e.vazio]}>
          <Icone nome="relogio" cor={cores.azul} tamanho={30} />
          <Text style={e.vazioTitulo}>Ainda não há atividades registradas</Text>
        </View>
      ) : (
        <View style={[e.cartao, { paddingBottom: 0 }]}>
          {lista.map((ev, i) => (
            <View key={ev.id} style={e.linhaTimeline}>
              <View style={e.colunaTimeline}>
                <View style={[e.bolaTimeline, { backgroundColor: i === 0 ? (escuro ? cores.azulBorda : '#9CC8FF') : cores.azulPreench }]}>
                  <Icone nome={iconeDoEvento(ev.tipo)} cor={i === 0 ? cores.azulEscuro : '#FFFFFF'} tamanho={17} />
                </View>
                {i < lista.length - 1 && <View style={e.fioTimeline} />}
              </View>
              <View style={e.textoTimeline}>
                <Text style={e.eventoTitulo}>{ev.titulo}</Text>
                {!!ev.descricao && <Text style={e.eventoDescricao}>{ev.descricao}</Text>}
                <Text style={e.eventoMeta}>{dataHoraCompletaParaTela(ev.criado_em)} • {equipamentoAtual ? ev.autor : `${ev.hostname} • ${ev.autor}`}</Text>
              </View>
            </View>
          ))}
        </View>
      ),
      { rodape: equipamentoAtual && isAdmin ? <View style={e.rodapeFixo}><Botao texto="Registrar ocorrência" aoPressionar={() => { setTituloEvento(''); setDescricaoEvento(''); setTipoOcorrencia('manutencao'); navegarPara('ocorrencia'); }} /></View> : undefined },
    );
  }

  if (tela === 'ocorrencia') {
    return moldura(
      <Cabecalho titulo="Registrar ocorrência" aoVoltar={() => voltarTela()} />,
      <>
        {equipamentoAtual && <Text style={e.ajuda}>Equipamento: {equipamentoAtual.hostname}</Text>}
        <Text style={e.rotulo}>Tipo</Text>
        <View style={{ flexDirection: 'row' }}>
          <Radio texto="Manutenção" ativo={tipoOcorrencia === 'manutencao'} aoPressionar={() => setTipoOcorrencia('manutencao')} />
          <Radio texto="Ocorrência" ativo={tipoOcorrencia === 'ocorrencia'} aoPressionar={() => setTipoOcorrencia('ocorrencia')} />
        </View>
        <CampoTexto rotulo="Título" maxLength={LIMITES.titulo} obrigatorio value={tituloEvento} onChangeText={setTituloEvento} placeholder="Ex: Troca de HD" />
        <CampoTexto rotulo="Descrição" maxLength={LIMITES.descricao} style={e.campoMultilinha} value={descricaoEvento} onChangeText={setDescricaoEvento} placeholder="Descreva o serviço realizado" multiline textAlignVertical="top" />
        <Botao texto="Salvar" aoPressionar={() => void salvarOcorrencia()} />
      </>,
    );
  }

  // ---------- perfil e conta ----------

  if (tela === 'lixeira') {
    return moldura(<Cabecalho titulo="Lixeira" aoVoltar={() => voltarTela()} />, isAdmin && API_CENTRAL_ATIVA ? <LixeiraMobile key={instituicaoId} aoRestaurar={() => carregarDadosInstituicao(instituicaoId)} /> : <Text style={e.ajuda}>Disponível para administradores no modo central.</Text>);
  }

  if (tela === 'perfil') {
    const linhas: Array<{ icone: NomeIcone; texto: string; acao: () => void; perigo?: boolean }> = [
      { icone: 'editar', texto: 'Editar perfil', acao: () => navegarPara('editarPerfil') },
      { icone: 'cadeado', texto: 'Alterar senha', acao: iniciarTrocaSenha },
      { icone: 'sino', texto: 'Notificações', acao: () => navegarPara('notificacoes') },
      { icone: 'lua', texto: `Aparência: ${modo === 'sistema' ? 'automática' : modo === 'escuro' ? 'escura' : 'clara'}`, acao: () => setTemaAberto(true) },
      ...(tipoInstituicaoAtual === 'profissional' ? [{ icone: 'usuarios' as NomeIcone, texto: 'Minha equipe', acao: () => navegarPara('equipe') }] : [{ icone: 'usuarios' as NomeIcone, texto: 'Entrar em uma equipe', acao: () => { setCodigoEntrarEquipe(''); navegarPara('entrarEquipe'); } }]),
      { icone: 'baixar', texto: 'Relatórios e exportações', acao: () => navegarPara('relatorios') },
      ...(isAdmin && API_CENTRAL_ATIVA ? [{ icone: 'lixeira' as NomeIcone, texto: 'Lixeira', acao: () => navegarPara('lixeira') }] : []),
      { icone: 'info', texto: 'Sobre o TechTag', acao: () => navegarPara('sobre') },
      { icone: 'sair', texto: 'Sair', acao: confirmarSaida, perigo: true },
    ];
    return moldura(
      <Cabecalho titulo="Meu perfil" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.perfilTopo}>
          {fotoPerfil
            ? <Image source={{ uri: fotoPerfil }} style={e.perfilAvatarImagem} />
            : <View style={e.perfilAvatar}><Text style={e.perfilAvatarTexto}>{(usuarioLogado || 'U').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</Text></View>}
          <View style={{ flex: 1 }}>
            <Text style={e.perfilNome} numberOfLines={2}>{usuarioLogado}</Text>
            <Text style={e.perfilSub}>{emailLogado}</Text>
            <Text style={e.perfilSub}>{nomeInstituicaoAtual} • {tipoInstituicaoAtual === 'profissional' ? (isAdmin ? 'Administrador' : 'Membro') : 'Conta individual'}</Text>
          </View>
        </View>
        <View style={e.menuLista}>
          {linhas.map((l, i) => (
            <Pressable key={l.texto} onPress={l.acao} accessibilityRole="button" style={[e.menuLinha, i > 0 && e.menuLinhaBorda]}>
              <View style={e.menuIcone}><Icone nome={l.icone} cor={l.perigo ? '#E02424' : cores.azul} tamanho={20} /></View>
              <Text style={[e.menuTexto, l.perigo && e.menuTextoPerigo]}>{l.texto}</Text>
              {!l.perigo && <Icone nome="direita" cor={cores.secundario} tamanho={18} />}
            </Pressable>
          ))}
        </View>
      </>,
    );
  }

  if (tela === 'editarPerfil') {
    return moldura(
      <Cabecalho titulo="Editar perfil" aoVoltar={() => voltarTela()} />,
      <>
        <View style={{ alignItems: 'center', marginBottom: 6 }}>
          <Pressable onPress={() => void selecionarFotoPerfil()} accessibilityRole="button" accessibilityLabel="Alterar foto do perfil">
            {fotoPerfil
              ? <Image source={{ uri: fotoPerfil }} style={[e.perfilAvatarImagem, { marginRight: 0 }]} />
              : <View style={[e.perfilAvatar, { marginRight: 0 }]}><Text style={e.perfilAvatarTexto}>{(usuarioLogado || 'U').trim().charAt(0).toUpperCase()}</Text></View>}
          </Pressable>
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            <Pressable onPress={() => void selecionarFotoPerfil()} accessibilityRole="button" style={{ padding: 8 }}><Text style={e.link}>Alterar foto</Text></Pressable>
            {!!fotoPerfil && <Pressable onPress={() => void removerFotoPerfil()} accessibilityRole="button" style={{ padding: 8 }}><Text style={[e.link, { color: cores.vermelhoTexto }]}>Remover</Text></Pressable>}
          </View>
        </View>
        <CampoTexto rotulo="Nome completo" maxLength={LIMITES.nome} obrigatorio value={nomePerfil} onChangeText={setNomePerfil} autoCapitalize="words" placeholder="Seu nome" />
        <CampoTexto rotulo="E-mail" maxLength={LIMITES.email} obrigatorio value={emailPerfil} onChangeText={setEmailPerfil} keyboardType="email-address" autoCapitalize="none" placeholder="seu@email.com" />
        <Botao texto="Salvar alterações" aoPressionar={() => void salvarPerfil()} />
      </>,
    );
  }

  if (tela === 'notificacoes') {
    return moldura(
      <Cabecalho titulo="Notificações" aoVoltar={() => voltarTela()} />,
      <>
        <View style={[e.menuLista, { marginBottom: 14 }]}>
          <View style={e.menuLinha}>
            <View style={{ flex: 1 }}>
              <Text style={e.menuTexto}>Vencimentos de contratos</Text>
              <Text style={e.ajuda}>Avisa quando faltarem 90 dias ou menos.</Text>
            </View>
            <Switch value={alertasVencimento} onValueChange={(v) => definirAlerta('alerta_vencimento', v)} thumbColor="#FFFFFF" ios_backgroundColor={cores.linha} trackColor={{ true: cores.azulPreench, false: cores.linha }} accessibilityLabel="Alertas de vencimento de contratos" />
          </View>
          <View style={[e.menuLinha, e.menuLinhaBorda]}>
            <View style={{ flex: 1 }}>
              <Text style={e.menuTexto}>Equipamentos sem responsável</Text>
              <Text style={e.ajuda}>Avisa quando houver equipamentos sem pessoa vinculada.</Text>
            </View>
            <Switch value={alertasSemResponsavel} onValueChange={(v) => definirAlerta('alerta_sem_responsavel', v)} thumbColor="#FFFFFF" ios_backgroundColor={cores.linha} trackColor={{ true: cores.azulPreench, false: cores.linha }} accessibilityLabel="Alertas de equipamentos sem responsável" />
          </View>
        </View>
      {totalAlertas === 0 ? (
        <View style={[e.cartao, e.vazio]}>
          <Icone nome="check" cor={cores.verdeTexto} tamanho={30} />
          <Text style={e.vazioTitulo}>Tudo em dia</Text>
          <Text style={e.vazioTexto}>Nenhum vencimento próximo nem pendência de responsável.</Text>
        </View>
      ) : (
        <>
          {alertasVencimento && equipamentosComPrazo.map(({ item, dias }) => (
            <Pressable key={`eq-${item.id}`} onPress={() => abrirEquipamento(item)} accessibilityRole="button" style={e.itemLista}>
              <View style={e.iconeQuadro}><Icone nome="monitor" tamanho={20} /></View>
              <View style={e.itemDados}><Text style={e.linhaTitulo}>{item.hostname}</Text><Text style={e.linhaSub}>Locação • {textoPrazo(dias)}</Text></View>
              <Pilula texto={statusPorDias(dias)} tom={tomDoVencimento(dias)} />
            </Pressable>
          ))}
          {alertasVencimento && contratosComPrazo.map(({ c, dias }) => (
            <Pressable key={`ct-${c.id}`} onPress={() => abrirContrato(c)} accessibilityRole="button" style={e.itemLista}>
              <View style={e.iconeQuadro}><Icone nome="cartaoContrato" tamanho={20} /></View>
              <View style={e.itemDados}><Text style={e.linhaTitulo}>{c.fornecedor}</Text><Text style={e.linhaSub}>Contrato {c.numero} • {textoPrazo(dias)}</Text></View>
              <Pilula texto={statusPorDias(dias)} tom={tomDoVencimento(dias)} />
            </Pressable>
          ))}
          {alertasSemResponsavel && semResponsavel.length > 0 && (
            <Pressable onPress={() => navegarRaiz('lista')} accessibilityRole="button" style={e.itemLista}>
              <View style={e.iconeQuadro}><Icone nome="usuario" tamanho={20} /></View>
              <View style={e.itemDados}><Text style={e.linhaTitulo}>Equipamentos sem responsável</Text><Text style={e.linhaSub}>{semResponsavel.length} {semResponsavel.length === 1 ? 'equipamento precisa' : 'equipamentos precisam'} de um responsável</Text></View>
              <Icone nome="direita" cor={cores.secundario} tamanho={18} />
            </Pressable>
          )}
        </>
      )}
      </>,
    );
  }

  if (tela === 'sobre') {
    return moldura(
      <Cabecalho titulo="Sobre o TechTag" aoVoltar={() => voltarTela()} />,
      <View style={[e.cartao, { alignItems: 'center', paddingVertical: 24 }]}>
        <Image source={require('@/assets/images/logo-techtag.png')} style={[e.loginLogo, escuro && { tintColor: '#DCEBFF' }]} resizeMode="contain" />
        <Text style={e.loginTitulo}>TechTag</Text>
        <Text style={e.loginSubtitulo}>Inventário e Gestão de Ativos de TI</Text>
        <Text style={[e.ajuda, { textAlign: 'center', marginTop: 14 }]}>Cadastre equipamentos, gere etiquetas com QR Code, acompanhe contratos de locação, responsáveis e o histórico de cada ativo.</Text>
        <Text style={[e.ajuda, { marginTop: 10 }]}>Versão {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </View>,
    );
  }

  if (tela === 'equipe' && tipoInstituicaoAtual === 'profissional') {
    return moldura(
      <Cabecalho titulo="Minha equipe" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartaoInstituicao}>
          <Text style={e.instituicaoNome}>{nomeInstituicaoAtual}</Text>
          <View style={e.pilulaContorno}><Text style={e.pilulaContornoTexto}>{membrosEquipe.length}/4 membros</Text></View>
          {isAdmin && (
            <>
              <Text style={e.codigoRotulo}>CÓDIGO DE CONVITE</Text>
              <Text style={e.codigoConvite}>{codigoConviteAtual || '------'}</Text>
            </>
          )}
        </View>
        {isAdmin && <Botao texto="Compartilhar convite" aoPressionar={() => void compartilharConvite()} />}
        {isAdmin && membrosEquipe.length >= 4 && <Text style={e.ajuda}>Equipe completa: remova um membro antes de convidar outra pessoa.</Text>}
        <View style={{ height: 14 }} />
        {membrosEquipe.map((membro) => (
          <View key={membro.id} style={e.membroLinha}>
            <Avatar nome={membro.nome} />
            <Text style={e.membroNome} numberOfLines={1}>{membro.nome}</Text>
            <View style={membro.papel === 'admin' ? e.pilulaAdmin : e.pilulaMembro}>
              <Text style={membro.papel === 'admin' ? e.pilulaAdminTexto : e.pilulaMembroTexto}>{membro.papel === 'admin' ? 'Admin' : 'Membro'}</Text>
            </View>
            {isAdmin && membro.papel !== 'admin' && (
              <Pressable onPress={() => removerMembro(membro)} accessibilityRole="button" accessibilityLabel={`Remover ${membro.nome}`} hitSlop={8} style={{ marginLeft: 8 }}>
                <Icone nome="fechar" cor={cores.vermelhoTexto} tamanho={20} />
              </Pressable>
            )}
          </View>
        ))}
        {!isAdmin && <Botao texto="Sair da equipe" tipo="secundario" aoPressionar={sairDaEquipe} />}
      </>,
    );
  }

  if (tela === 'entrarEquipe') {
    return moldura(
      <Cabecalho titulo="Entrar em uma equipe" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartao}>
          <Text style={e.secaoTitulo}>Código de convite</Text>
          <Text style={e.ajuda}>Peça ao administrador da equipe o código de convite (aparece em Minha equipe) e digite abaixo. Cada equipe aceita até 4 pessoas.</Text>
          <CampoTexto rotulo="Código de convite" obrigatorio style={e.campoCodigo} value={codigoEntrarEquipe} onChangeText={(v) => setCodigoEntrarEquipe(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="A1B2C3" autoCapitalize="characters" autoCorrect={false} maxLength={8} />
          <View style={e.caixaAviso}>
            <Text style={e.caixaAvisoTexto}>Ao entrar você será membro: pode cadastrar equipamentos e registrar ocorrências; contratos ficam com o administrador. Os dados da sua conta individual ficam guardados, mas não aparecem enquanto estiver na equipe.</Text>
          </View>
          <Botao texto={entrandoEquipe ? 'Entrando…' : 'Entrar na equipe'} aoPressionar={entrarEmEquipe} desabilitado={entrandoEquipe} />
        </View>
      </>,
    );
  }

  if (tela === 'relatorios') {
    return moldura(
      <Cabecalho titulo="Relatórios e exportações" aoVoltar={() => voltarTela()} />,
      <>
        <View style={e.cartao}>
          <Text style={e.linhaTitulo}>Relatório completo · Excel</Text>
          <Text style={e.ajuda}>Um arquivo .xlsx com resumo, inventário, contratos, responsáveis e histórico. Inclui os dados exibidos neste dispositivo, mesmo offline.</Text>
          <Botao texto={exportandoRelatorio ? 'Gerando arquivo…' : 'Exportar planilha (.xlsx)'} aoPressionar={() => void exportarRelatorio('xlsx')} desabilitado={exportandoRelatorio} />
        </View>
        <Text style={e.ajuda}>Instituição: {nomeInstituicaoAtual}. {pendenciasSync > 0 ? `${pendenciasSync} operação(ões) ainda aguardam sincronização.` : 'Os dados podem não refletir alterações recentes de outros dispositivos.'}</Text>
        <Text style={e.tituloBloco}>Exportar por categoria · CSV</Text>
        {(['Inventário', 'Contratos', 'Responsáveis', 'Histórico', 'Resumo'] as const).map((nome) => (
          <Pressable key={nome} disabled={exportandoRelatorio} onPress={() => void exportarRelatorio('csv', nome)} accessibilityRole="button" style={[e.itemLista, exportandoRelatorio && e.botaoDesabilitado]}>
            <View style={e.iconeQuadro}><Icone nome="baixar" tamanho={20} /></View>
            <View style={e.itemDados}><Text style={e.linhaTitulo}>{nome}</Text><Text style={e.linhaSub}>Exportar CSV</Text></View>
            <Icone nome="direita" cor={cores.secundario} tamanho={18} />
          </Pressable>
        ))}
      </>,
    );
  }

  // Tela desconhecida ou sem dados: volta ao início.
  return moldura(<Cabecalho titulo="TechTag" aoVoltar={() => navegarRaiz('inicio')} />, <Text style={e.ajuda}>Nada para mostrar aqui.</Text>);
}
