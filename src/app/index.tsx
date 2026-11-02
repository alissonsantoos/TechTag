import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as XLSX from 'xlsx';
import { configurarToken, obterUrlApi, requisicaoApi } from '../api';
import { estilos } from '../styles/app.styles';

type Equipamento = {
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

type EquipamentoBanco = {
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

type Tela = 'inicio' | 'lista' | 'cadastro' | 'login' | 'registro' | 'recuperarSenha' | 'leitor' | 'detalhes' | 'contratos' | 'responsaveis' | 'historico' | 'perfil' | 'equipe' | 'relatorios';
type Contrato = { id: string; fornecedor: string; numero: string; data_inicio: string; data_vencimento: string; observacoes: string };

type MembroEquipe = { id: string; nome: string; email: string; papel: 'admin' | 'membro'; };
type Evento = { id: string; equipamento_id: string; hostname: string; tipo: string; titulo: string; descricao: string; autor: string; criado_em: string };
type SessaoApi = { token: string; usuario: { id: string; nome: string; email: string; papel: 'admin' | 'membro' }; instituicao: { id: string; nome: string; tipo: 'individual' | 'profissional'; limite_usuarios: number; codigo_convite: string | null } };
const API_CENTRAL_ATIVA = Boolean(obterUrlApi());
function dataApiParaTela(valor: unknown): string {
  if (!valor) return '';
  const texto = String(valor).slice(0, 10);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : String(valor);
}
function dataTelaParaApi(valor: string): string | null {
  const texto = valor.trim();
  if (!texto) return null;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return iso ? texto : null;
}

export default function TelaInicial() {
  const [tela, setTela] = useState<Tela>('login');

  // Histórico das telas visitadas.
  const historicoTelasRef = useRef<Tela[]>([]);
  const telaAtualRef = useRef<Tela>('login');

  function navegarPara(novaTela: Tela) {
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

  function voltarTela() {
    if (menuAberto) {

      setMenuAberto(false);
      return;
    }

    if (tela === 'login' || tela === 'inicio') {
      return;
    }

    const historico = historicoTelasRef.current;

    while (historico.length > 0) {
      const anterior = historico.pop()!;

      // Evita voltar para login depois que o usuário já está autenticado.
      if (anterior !== 'login') {
        telaAtualRef.current = anterior;
        setTela(anterior);
        return;
      }
    }

    // Sem histórico disponível, retorna ao início.
    telaAtualRef.current = 'inicio';
    setTela('inicio');

  }
  const [equipamentos, setEquipamentos] = useState<Equipamento[]>([]);
  const [banco, setBanco] = useState<SQLite.SQLiteDatabase | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [permissaoCamera, solicitarPermissaoCamera] = useCameraPermissions();
  const [qrLido, setQrLido] = useState(false);
  const [erroLeituraQr, setErroLeituraQr] = useState('');
  const bloqueioLeituraQr = useRef(false);
  const [busca, setBusca] = useState('');
  const [filtroEquipamentos, setFiltroEquipamentos] = useState<'Todos' | 'Próprios' | 'Locados'>('Todos');
  const [equipamentoSelecionado, setEquipamentoSelecionado] = useState<Equipamento | null>(null);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [tituloEvento, setTituloEvento] = useState('');
  const [descricaoEvento, setDescricaoEvento] = useState('');

  const [hostname, setHostname] = useState('');
  const [numeroSerieDesktop, setNumeroSerieDesktop] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [tipo, setTipo] = useState<'Proprio' | 'Locado'>('Proprio');
  const [statusEquipamento, setStatusEquipamento] = useState<'em_uso' | 'estoque' | 'manutencao'>('em_uso');
  const [vencimento, setVencimento] = useState('');
  const [localizacao, setLocalizacao] = useState('');
  const [empresaLocadora, setEmpresaLocadora] = useState('');
  const [monitores, setMonitores] = useState<string[]>(['']);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const [exportandoRelatorio, setExportandoRelatorio] = useState(false);
  const [pendenciasSync, setPendenciasSync] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);
  const [emailLogado, setEmailLogado] = useState('');
  const [nomePerfil, setNomePerfil] = useState('');
  const [emailPerfil, setEmailPerfil] = useState('');
  const [fotoPerfil, setFotoPerfil] = useState('');
  const [temaEscuro, setTemaEscuro] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [codigoRecuperacao, setCodigoRecuperacao] = useState('');
  const [novaSenhaRecuperacao, setNovaSenhaRecuperacao] = useState('');
  const [confirmarSenhaRecuperacao, setConfirmarSenhaRecuperacao] = useState('');
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [mostrarFormularioContrato, setMostrarFormularioContrato] = useState(false);
  const [contratoEditandoId, setContratoEditandoId] = useState<string | null>(null);
  const [contratoFornecedor, setContratoFornecedor] = useState('');
  const [contratoNumero, setContratoNumero] = useState('');
  const [contratoInicio, setContratoInicio] = useState('');
  const [contratoVencimento, setContratoVencimento] = useState('');
  const [contratoObservacoes, setContratoObservacoes] = useState('');
  const [abaContratos, setAbaContratos] = useState<'contratos' | 'locacoes'>('contratos');

  const [tipoContaCadastro, setTipoContaCadastro] = useState<'individual' | 'profissional'>('individual');
  const [modoEquipeCadastro, setModoEquipeCadastro] = useState<'criar' | 'convite'>('criar');
  const [nomeInstituicaoCadastro, setNomeInstituicaoCadastro] = useState('');
  const [codigoConviteCadastro, setCodigoConviteCadastro] = useState('');
  const [instituicaoId, setInstituicaoId] = useState('');
  const [nomeInstituicaoAtual, setNomeInstituicaoAtual] = useState('');
  const [tipoInstituicaoAtual, setTipoInstituicaoAtual] = useState<'individual' | 'profissional'>('individual');
  const [papelUsuario, setPapelUsuario] = useState<'admin' | 'membro'>('admin');
  const [membrosEquipe, setMembrosEquipe] = useState<MembroEquipe[]>([]);
  const [awaitCodigoConviteAtual, setAwaitCodigoConviteAtual] = useState('');
  const isAdmin = papelUsuario === 'admin';
  const cartaoTema = [estilos.cartao, temaEscuro && estilos.cartaoEscuro];
  const campoTema = [estilos.campo, temaEscuro && estilos.campoEscuro];
  const tituloTema = [estilos.tituloSecao, temaEscuro && estilos.textoClaro];
  const rotuloTema = [estilos.rotulo, temaEscuro && estilos.textoClaro];
  const ajudaTema = [estilos.textoAjuda, temaEscuro && estilos.textoSecundarioEscuro];
  const qrRef = useRef<any>(null);

  const [nomeUsuario, setNomeUsuario] = useState('');
  const [emailUsuario, setEmailUsuario] = useState('');
  const [senhaUsuario, setSenhaUsuario] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [usuarioLogado, setUsuarioLogado] = useState<string | null>(null);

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

  useEffect(() => {
    let ativo = true;
    if (!banco) return;
    banco.getFirstAsync<{ valor: string }>('SELECT valor FROM cache_offline WHERE chave = ?;', 'preferencia:temaEscuro')
      .then((row) => {
        if (!ativo || !row) return;
        try { setTemaEscuro(Boolean(JSON.parse(row.valor))); } catch { setTemaEscuro(false); }
      })
      .catch(() => { if (ativo) setTemaEscuro(false); });
    return () => { ativo = false; };
  }, [banco]);

  async function alternarTemaEscuro(ativado: boolean) {
    setTemaEscuro(ativado);
    try { if (banco) await guardarCache('preferencia:temaEscuro', ativado); }
    catch { Alert.alert('Preferência não salva', 'O tema foi alterado, mas não foi possível salvar a preferência neste dispositivo.'); }
  }

  async function enfileirarOperacao(metodo: string, caminho: string, corpo: unknown = {}) {
    if (!banco) throw new Error('Armazenamento offline indisponível.');
    await banco.runAsync('INSERT INTO fila_sincronizacao (id, metodo, caminho, corpo, criado_em) VALUES (?, ?, ?, ?, ?);', Crypto.randomUUID(), metodo, caminho, JSON.stringify(corpo), new Date().toISOString());
  }

  async function sincronizarFila() {
    if (!API_CENTRAL_ATIVA || !banco || !usuarioLogado) return;
    setSincronizando(true);
    const pendentes = await banco.getAllAsync<{ id: string; metodo: string; caminho: string; corpo: string; tentativas: number }>('SELECT id, metodo, caminho, corpo, tentativas FROM fila_sincronizacao ORDER BY criado_em ASC LIMIT 50;');
    for (const op of pendentes) {
      try {
        await requisicaoApi(op.caminho, { method: op.metodo, ...(op.metodo === 'DELETE' ? {} : { body: op.corpo }) });
        await banco.runAsync('DELETE FROM fila_sincronizacao WHERE id = ?;', op.id);
      } catch (e) {
        await banco.runAsync('UPDATE fila_sincronizacao SET tentativas = tentativas + 1, ultimo_erro = ? WHERE id = ?;', e instanceof Error ? e.message : 'Falha de conexão', op.id);
        break;
      }
    }
    const restante = await banco.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM fila_sincronizacao;');
    setPendenciasSync(restante?.total || 0);
    if ((restante?.total || 0) === 0) {
      try {
        const [remotos, historicoRemoto] = await Promise.all([requisicaoApi<any[]>('/api/equipamentos'), requisicaoApi<Evento[]>('/api/historico')]);
        await guardarCache(`equipamentos:${instituicaoId}`, remotos);
        await guardarCache(`historico:${instituicaoId}`, historicoRemoto);
        setEquipamentos(remotos.map((item: any) => ({
          id: String(item.id),
          hostname: item.hostname || '',
          numeroSerieDesktop: item.numero_serie_desktop || item.serie || '',
          responsavel: item.responsavel || '',
          tipo: item.tipo,
          status: item.status || 'em_uso',
          vencimento: dataApiParaTela(item.vencimento),
          localizacao: item.localizacao || '',
          empresaLocadora: item.empresa_locadora || item.empresaLocadora || '',
          monitores: Array.isArray(item.monitores)
            ? item.monitores
            : (() => {
              try {
                return JSON.parse(item.monitores || '[]');
              } catch {
                return [];
              }
            })(),
        })));
        setEventos(historicoRemoto.map((h: any) => ({ ...h, criado_em: String(h.criado_em || '') })));
      } catch { /* Sem conexão: o cache e a fila local permanecem preservados. */ }
    }
    setSincronizando(false);
  }

  async function contarPendencias() {
    if (!banco) return 0;
    const row = await banco.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM fila_sincronizacao;');
    return row?.total || 0;
  }

  useEffect(() => {
    let ativo = true;

    async function prepararBanco() {
      try {
        const conexao = await SQLite.openDatabaseAsync('techtag.db');

        await conexao.execAsync(`
          PRAGMA foreign_keys = ON;
          CREATE TABLE IF NOT EXISTS cache_offline (chave TEXT PRIMARY KEY NOT NULL, valor TEXT NOT NULL, atualizado_em TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS fila_sincronizacao (id TEXT PRIMARY KEY NOT NULL, metodo TEXT NOT NULL, caminho TEXT NOT NULL, corpo TEXT NOT NULL, criado_em TEXT NOT NULL, tentativas INTEGER NOT NULL DEFAULT 0, ultimo_erro TEXT DEFAULT '');
          CREATE TABLE IF NOT EXISTS autenticacao_offline (email TEXT PRIMARY KEY NOT NULL COLLATE NOCASE, salt TEXT NOT NULL, senha_hash TEXT NOT NULL, sessao TEXT NOT NULL, atualizado_em TEXT NOT NULL);
          CREATE TABLE IF NOT EXISTS instituicoes (
            id TEXT PRIMARY KEY NOT NULL,
            nome TEXT NOT NULL,
            tipo TEXT NOT NULL CHECK (tipo IN ('individual', 'profissional')),
            limite INTEGER NOT NULL DEFAULT 1,
            codigo_convite TEXT COLLATE NOCASE UNIQUE,
            criado_em TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS usuarios (
            id TEXT PRIMARY KEY NOT NULL,
            nome TEXT NOT NULL,
            email TEXT NOT NULL COLLATE NOCASE UNIQUE,
            salt TEXT NOT NULL,
            senha_hash TEXT NOT NULL,
            criado_em TEXT NOT NULL,
            instituicao_id TEXT,
            papel TEXT NOT NULL DEFAULT 'admin' CHECK (papel IN ('admin', 'membro')),
            FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
          );
          CREATE TABLE IF NOT EXISTS equipamentos (
            id TEXT PRIMARY KEY NOT NULL,
            hostname TEXT NOT NULL,
            numero_serie_desktop TEXT NOT NULL,
            responsavel TEXT NOT NULL DEFAULT '',
            tipo TEXT NOT NULL CHECK (tipo IN ('Proprio', 'Locado')),
            vencimento TEXT NOT NULL DEFAULT '',
            localizacao TEXT NOT NULL DEFAULT '',
            empresa_locadora TEXT NOT NULL DEFAULT '',
            monitores TEXT NOT NULL DEFAULT '[]',
            instituicao_id TEXT,
            patrimonio TEXT DEFAULT '', marca TEXT DEFAULT '', modelo TEXT DEFAULT '', serie TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso','estoque','manutencao')),
            contrato_id TEXT, responsavel_id TEXT
          );
          CREATE TABLE IF NOT EXISTS historico (
            id TEXT PRIMARY KEY NOT NULL,
            equipamento_id TEXT NOT NULL,
            hostname TEXT NOT NULL,
            tipo TEXT NOT NULL,
            titulo TEXT NOT NULL,
            descricao TEXT NOT NULL DEFAULT '',
            autor TEXT NOT NULL,
            criado_em TEXT NOT NULL,
            instituicao_id TEXT
          );
          CREATE TABLE IF NOT EXISTS contratos (
            id TEXT PRIMARY KEY NOT NULL,
            instituicao_id TEXT NOT NULL,
            fornecedor TEXT NOT NULL,
            numero TEXT NOT NULL,
            data_inicio TEXT NOT NULL,
            data_vencimento TEXT NOT NULL,
            observacoes TEXT NOT NULL DEFAULT '',
            UNIQUE(instituicao_id, numero),
            FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
          );
          CREATE TABLE IF NOT EXISTS responsaveis (
            id TEXT PRIMARY KEY NOT NULL,
            instituicao_id TEXT NOT NULL,
            nome TEXT NOT NULL,
            email TEXT NOT NULL DEFAULT '',
            telefone TEXT NOT NULL DEFAULT '',
            setor TEXT NOT NULL DEFAULT '',
            unidade TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (instituicao_id) REFERENCES instituicoes(id)
          );
        `);
        const colunasHistorico = await conexao.getAllAsync<any>(
          "PRAGMA table_info(historico);"
        );

        console.log("COLUNAS HISTORICO:", colunasHistorico);
        // Migração compatível com bancos criados nas versões anteriores do TechTag.
        async function garantirColuna(tabela: string, coluna: string, definicao: string) {
          const colunas = await conexao.getAllAsync<{ name: string }>(`PRAGMA table_info(${tabela});`);
          if (!colunas.some((c) => c.name === coluna)) await conexao.execAsync(`ALTER TABLE ${tabela} ADD COLUMN ${coluna} ${definicao};`);
        }
        await garantirColuna('usuarios', 'instituicao_id', 'TEXT');
        await garantirColuna('usuarios', 'papel', "TEXT NOT NULL DEFAULT 'admin'");
        await garantirColuna('equipamentos', 'instituicao_id', 'TEXT');
        await garantirColuna('equipamentos', 'patrimonio', "TEXT DEFAULT ''");
        await garantirColuna('equipamentos', 'marca', "TEXT DEFAULT ''");
        await garantirColuna('equipamentos', 'modelo', "TEXT DEFAULT ''");
        await garantirColuna('equipamentos', 'serie', "TEXT DEFAULT ''");
        await garantirColuna('equipamentos', 'status', "TEXT NOT NULL DEFAULT 'em_uso'");
        await garantirColuna('equipamentos', 'contrato_id', 'TEXT');
        await garantirColuna('equipamentos', 'responsavel_id', 'TEXT');
        await garantirColuna('historico', 'instituicao_id', 'TEXT');
        await garantirColuna('equipamentos', 'localizacao', "TEXT NOT NULL DEFAULT ''");
        await garantirColuna('equipamentos', 'empresa_locadora', "TEXT NOT NULL DEFAULT ''");
        // Remove a antiga unicidade global do hostname e substitui por unicidade dentro da instituição.
        const definicaoEquipamentos = await conexao.getFirstAsync<{ sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'equipamentos';");
        if (definicaoEquipamentos?.sql && /hostname\s+TEXT\s+NOT NULL\s+UNIQUE/i.test(definicaoEquipamentos.sql)) {
          await conexao.execAsync(`DROP INDEX IF EXISTS idx_equipamentos_instituicao;
            ALTER TABLE equipamentos RENAME TO equipamentos_legacy_migracao;
            CREATE TABLE equipamentos (
  id TEXT PRIMARY KEY NOT NULL,
  hostname TEXT NOT NULL,
  numero_serie_desktop TEXT NOT NULL,
  responsavel TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL CHECK (tipo IN ('Proprio', 'Locado')),
  vencimento TEXT NOT NULL DEFAULT '',
  localizacao TEXT NOT NULL DEFAULT '',
  empresa_locadora TEXT NOT NULL DEFAULT '',
  monitores TEXT NOT NULL DEFAULT '[]',
  instituicao_id TEXT,
  patrimonio TEXT DEFAULT '',
  marca TEXT DEFAULT '',
  modelo TEXT DEFAULT '',
  serie TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'em_uso' CHECK (status IN ('em_uso','estoque','manutencao')),
  contrato_id TEXT,
  responsavel_id TEXT
);
            INSERT INTO equipamentos (id, hostname, numero_serie_desktop, responsavel, tipo, vencimento, monitores, instituicao_id, patrimonio, marca, modelo, serie, status, contrato_id, responsavel_id)
              SELECT id, hostname, numero_serie_desktop, responsavel, tipo, vencimento, monitores, instituicao_id, patrimonio, marca, modelo, serie, status, contrato_id, responsavel_id FROM equipamentos_legacy_migracao;
            DROP TABLE equipamentos_legacy_migracao;`);
        }
        await conexao.execAsync(`CREATE UNIQUE INDEX IF NOT EXISTS idx_equipamentos_hostname_instituicao ON equipamentos(instituicao_id, hostname COLLATE NOCASE); CREATE INDEX IF NOT EXISTS idx_equipamentos_instituicao ON equipamentos(instituicao_id); CREATE INDEX IF NOT EXISTS idx_historico_instituicao ON historico(instituicao_id); CREATE INDEX IF NOT EXISTS idx_usuarios_instituicao ON usuarios(instituicao_id);`);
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
    void contarPendencias().then(setPendenciasSync);
    const timer = setInterval(() => { void sincronizarFila(); }, 12000);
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
    if (API_CENTRAL_ATIVA) {
      let registros: any[]; let historico: Evento[]; let contratosRemotos: Contrato[]; let sessao: { usuario: { id: string; nome: string; email: string; papel: 'admin' | 'membro' }; instituicao: { id: string; nome: string; tipo: 'individual' | 'profissional'; limite_usuarios: number; codigo_convite: string | null } };
      try {
        [registros, historico, contratosRemotos, sessao] = await Promise.all([
          requisicaoApi<any[]>('/api/equipamentos'), requisicaoApi<Evento[]>('/api/historico'),
          requisicaoApi<Contrato[]>('/api/contratos'), requisicaoApi<typeof sessao>('/api/auth/me'),
        ]);
        await guardarCache(`equipamentos:${idInstituicao}`, registros);
        await guardarCache(`historico:${idInstituicao}`, historico);
        await guardarCache(`contratos:${idInstituicao}`, contratosRemotos);
        await guardarCache(`sessao:${idInstituicao}`, sessao);
      } catch (erro) {
        const [equipamentosCache, historicoCache, contratosCache, sessaoCache] = await Promise.all([
          lerCache<any[]>(`equipamentos:${idInstituicao}`), lerCache<Evento[]>(`historico:${idInstituicao}`),
          lerCache<Contrato[]>(`contratos:${idInstituicao}`), lerCache<any>(`sessao:${idInstituicao}`),
        ]);
        if (!equipamentosCache || !sessaoCache) throw new Error('Sem conexão e sem dados locais sincronizados. Conecte-se à internet uma vez para preparar o modo offline.');
        registros = equipamentosCache; historico = historicoCache || []; contratosRemotos = contratosCache || []; sessao = sessaoCache;
      }
      const lista: Equipamento[] = registros.map((item: any) => ({
        id: String(item.id), hostname: item.hostname || '', numeroSerieDesktop: item.numero_serie_desktop || item.serie || '',
        responsavel: item.responsavel || '', tipo: item.tipo, status: item.status || 'em_uso',
        vencimento: dataApiParaTela(item.vencimento), monitores: Array.isArray(item.monitores) ? item.monitores : (() => { try { return JSON.parse(item.monitores || '[]'); } catch { return []; } })(),
        localizacao: item.localizacao || '',
        empresaLocadora: item.empresa_locadora || item.empresaLocadora || '',
      }));
      let membros: MembroEquipe[] = [];
      if (sessao.instituicao.tipo === 'profissional') {
        try { membros = await requisicaoApi<MembroEquipe[]>('/api/equipe'); } catch { membros = []; }
      }
      setEquipamentos(lista);
      setEventos(historico.map((h: any) => ({ ...h, criado_em: String(h.criado_em || '') })));
      setContratos(contratosRemotos || []);
      setInstituicaoId(sessao.instituicao.id);
      setNomeInstituicaoAtual(sessao.instituicao.nome);
      setTipoInstituicaoAtual(sessao.instituicao.tipo);
      setPapelUsuario(sessao.usuario.papel);
      setUsuarioLogado(sessao.usuario.nome);
      setEmailLogado(sessao.usuario.email);
      setNomePerfil(sessao.usuario.nome);
      setEmailPerfil(sessao.usuario.email);
      setMembrosEquipe(membros);
      setAwaitCodigoConviteAtual(sessao.instituicao.codigo_convite || '');

      return;
    }
    if (!banco) return;
    const registros = await banco!.getAllAsync<EquipamentoBanco>(
      'SELECT * FROM equipamentos WHERE instituicao_id = ? ORDER BY rowid DESC;', idInstituicao,
    );
    const lista: Equipamento[] = registros.map((item) => ({
      id: item.id, hostname: item.hostname, numeroSerieDesktop: item.numero_serie_desktop,
      responsavel: item.responsavel, tipo: item.tipo, status: item.status || 'em_uso', vencimento: item.vencimento,
      monitores: JSON.parse(item.monitores || '[]') as string[],
      localizacao: item.localizacao || '',
      empresaLocadora: item.empresa_locadora || '',
    }));
    const historico = await banco!.getAllAsync<Evento>(
      'SELECT * FROM historico WHERE instituicao_id = ? ORDER BY criado_em DESC;', idInstituicao,
    );
    const contratosLocais = await banco!.getAllAsync<Contrato>(
      'SELECT id, fornecedor, numero, data_inicio, data_vencimento, observacoes FROM contratos WHERE instituicao_id = ? ORDER BY data_vencimento ASC;', idInstituicao,
    );
    const inst = await banco!.getFirstAsync<{ id: string; nome: string; tipo: 'individual' | 'profissional'; codigo_convite: string | null }>(
      'SELECT id, nome, tipo, codigo_convite FROM instituicoes WHERE id = ?;', idInstituicao,
    );
    const membros = await banco!.getAllAsync<MembroEquipe>(
      "SELECT id, nome, email, papel FROM usuarios WHERE instituicao_id = ? ORDER BY CASE papel WHEN 'admin' THEN 0 ELSE 1 END, nome;", idInstituicao,
    );
    setEquipamentos(lista);
    setEventos(historico);
    setContratos(contratosLocais);
    setInstituicaoId(idInstituicao);
    setNomeInstituicaoAtual(inst?.nome || 'Minha instituição');
    setTipoInstituicaoAtual(inst?.tipo || 'individual');
    setMembrosEquipe(membros);
    setAwaitCodigoConviteAtual(inst?.codigo_convite || '');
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
    if (!banco) {
      Alert.alert('Aguarde', 'O banco de dados ainda está carregando.');
      return;
    }

    const nome = nomeUsuario.trim();
    const email = emailUsuario.trim().toLowerCase();

    if (!nome || !email || !senhaUsuario || !confirmarSenha) {
      Alert.alert('Campos obrigatórios', 'Preencha todos os campos.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('E-mail inválido', 'Informe um e-mail válido.');
      return;
    }

    if (senhaUsuario.length < 8) {
      Alert.alert(
        'Senha fraca',
        'Use uma senha com pelo menos 8 caracteres.',
      );
      return;
    }

    if (senhaUsuario !== confirmarSenha) {
      Alert.alert('Senhas diferentes', 'Confira a senha e a confirmação.');
      return;
    }

    if (API_CENTRAL_ATIVA) {
      try {
        const codigoConvite = tipoContaCadastro === 'profissional' && modoEquipeCadastro === 'convite' ? codigoConviteCadastro.trim().toUpperCase() : undefined;
        if (tipoContaCadastro === 'profissional' && modoEquipeCadastro === 'criar' && !nomeInstituicaoCadastro.trim()) { Alert.alert('Instituição obrigatória', 'Informe o nome da empresa, escola ou órgão.'); return; }
        if (modoEquipeCadastro === 'convite' && !codigoConvite) { Alert.alert('Código obrigatório', 'Informe o código de convite da instituição.'); return; }
        const sessao = await requisicaoApi<SessaoApi>('/api/auth/register', { method: 'POST', body: JSON.stringify({ nome, email, senha: senhaUsuario, tipo: tipoContaCadastro, nomeInstituicao: nomeInstituicaoCadastro.trim(), ...(codigoConvite ? { codigoConvite } : {}) }) });
        configurarToken(sessao.token);
        await guardarCache(`sessao:${sessao.instituicao.id}`, sessao);
        const saltOffline = await gerarSalt();
        const hashOffline = await calcularHash(saltOffline, senhaUsuario);
        await banco?.runAsync('INSERT INTO autenticacao_offline (email, salt, senha_hash, sessao, atualizado_em) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, senha_hash=excluded.senha_hash, sessao=excluded.sessao, atualizado_em=excluded.atualizado_em;', sessao.usuario.email, saltOffline, hashOffline, JSON.stringify(sessao), new Date().toISOString());
        setUsuarioLogado(sessao.usuario.nome); setEmailLogado(sessao.usuario.email); setNomePerfil(sessao.usuario.nome); setEmailPerfil(sessao.usuario.email);
        setPapelUsuario(sessao.usuario.papel); setInstituicaoId(sessao.instituicao.id); setNomeInstituicaoAtual(sessao.instituicao.nome); setTipoInstituicaoAtual(sessao.instituicao.tipo); setAwaitCodigoConviteAtual(sessao.instituicao.codigo_convite || '');
        await carregarDadosInstituicao(sessao.instituicao.id);
        setNomeUsuario(''); setEmailUsuario(''); setSenhaUsuario(''); setConfirmarSenha(''); setNomeInstituicaoCadastro(''); setCodigoConviteCadastro(''); navegarPara('inicio');
        Alert.alert('Cadastro concluído', sessao.instituicao.codigo_convite ? `Instituição ${sessao.instituicao.nome} criada. Código de convite: ${sessao.instituicao.codigo_convite}` : `Conta criada para ${sessao.instituicao.nome}.`);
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
      setUsuarioLogado(nome); setEmailLogado(email); setNomePerfil(nome); setEmailPerfil(email);
      setPapelUsuario(papel);
      await carregarDadosInstituicao(idInstituicao);
      setNomeUsuario(''); setEmailUsuario(''); setSenhaUsuario(''); setConfirmarSenha('');
      setNomeInstituicaoCadastro(''); setCodigoConviteCadastro(''); navegarPara('inicio');
      Alert.alert('Cadastro concluído', papel === 'admin'
        ? (tipoContaCadastro === 'profissional' ? `Instituição ${nomeInstituicao} criada. Código de convite: ${await obterCodigoConvite(idInstituicao)}` : 'Sua conta individual foi criada.')
        : `Você entrou na instituição ${nomeInstituicao} como membro.`);
    } catch (erro) {
      console.error('Erro ao cadastrar usuário:', erro);

      Alert.alert(
        'Não foi possível cadastrar',
        'Este e-mail pode já estar cadastrado. Confira os dados e tente novamente.',
      );
    }
  }

  async function entrarUsuario() {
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
      try {
        const sessao = await requisicaoApi<SessaoApi>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, senha: senhaUsuario }) });
        configurarToken(sessao.token);
        await guardarCache(`sessao:${sessao.instituicao.id}`, sessao);
        const saltOffline = await gerarSalt();
        const hashOffline = await calcularHash(saltOffline, senhaUsuario);
        await banco?.runAsync('INSERT INTO autenticacao_offline (email, salt, senha_hash, sessao, atualizado_em) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, senha_hash=excluded.senha_hash, sessao=excluded.sessao, atualizado_em=excluded.atualizado_em;', sessao.usuario.email, saltOffline, hashOffline, JSON.stringify(sessao), new Date().toISOString());
        setUsuarioLogado(sessao.usuario.nome); setEmailLogado(sessao.usuario.email); setNomePerfil(sessao.usuario.nome); setEmailPerfil(sessao.usuario.email);
        setPapelUsuario(sessao.usuario.papel); setInstituicaoId(sessao.instituicao.id); setNomeInstituicaoAtual(sessao.instituicao.nome); setTipoInstituicaoAtual(sessao.instituicao.tipo); setAwaitCodigoConviteAtual(sessao.instituicao.codigo_convite || '');
        await carregarDadosInstituicao(sessao.instituicao.id);
        setEmailUsuario(''); setSenhaUsuario(''); navegarPara('inicio');
      } catch (erro) {
        try {
          const local = await banco?.getFirstAsync<{ salt: string; senha_hash: string; sessao: string }>('SELECT salt, senha_hash, sessao FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', email);
          if (!local || await calcularHash(local.salt, senhaUsuario) !== local.senha_hash) throw new Error('Este dispositivo não tem uma sessão offline válida para esse usuário. Conecte-se à internet e entre primeiro online.');
          const sessao = JSON.parse(local.sessao) as SessaoApi;
          configurarToken(sessao.token);
          setUsuarioLogado(sessao.usuario.nome); setEmailLogado(sessao.usuario.email); setNomePerfil(sessao.usuario.nome); setEmailPerfil(sessao.usuario.email);
          setPapelUsuario(sessao.usuario.papel); setInstituicaoId(sessao.instituicao.id); setNomeInstituicaoAtual(sessao.instituicao.nome); setTipoInstituicaoAtual(sessao.instituicao.tipo); setAwaitCodigoConviteAtual(sessao.instituicao.codigo_convite || '');
          await carregarDadosInstituicao(sessao.instituicao.id);
          setEmailUsuario(''); setSenhaUsuario(''); navegarPara('inicio');
          Alert.alert('Modo offline', 'Sessão local validada. Alterações serão sincronizadas quando a conexão voltar.');
        } catch (offlineErro) { Alert.alert('Login não realizado', offlineErro instanceof Error ? offlineErro.message : (erro instanceof Error ? erro.message : 'E-mail ou senha inválidos.')); }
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
      setPapelUsuario(usuario.instituicao_id ? (usuario.papel || 'admin') : 'admin');
      await carregarDadosInstituicao(idInstituicao);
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
    configurarToken(null);
    setUsuarioLogado(null);
    setEmailLogado('');
    setNomePerfil('');
    setEmailPerfil('');
    setFotoPerfil('');
    setInstituicaoId(''); setNomeInstituicaoAtual(''); setMembrosEquipe([]); setPapelUsuario('admin');
    setEquipamentos([]); setEventos([]);
    setMenuAberto(false);
    setEmailUsuario('');
    setSenhaUsuario('');
    setConfirmarSenha('');
    navegarPara('login');
  }

  async function salvarPerfil() {
    if ((!banco) || !emailLogado) return;
    const nome = nomePerfil.trim();
    const email = emailPerfil.trim().toLowerCase();
    if (!nome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Confira seus dados', 'Informe um nome e um e-mail válido.');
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

  async function alterarSenhaUsuario() {
    if (!banco || !emailLogado) return;
    if (!senhaAtual || novaSenha.length < 8 || novaSenha !== confirmarNovaSenha) {
      Alert.alert('Confira as senhas', 'Informe a senha atual, crie uma nova com pelo menos 8 caracteres e confirme-a corretamente.');
      return;
    }
    try {
      if (novaSenha === senhaAtual) {
        Alert.alert('Escolha outra senha', 'A nova senha deve ser diferente da senha atual.');
        return;
      }

      // Em modo central, o servidor é a fonte principal da senha. Em modo local,
      // a autenticação original fica na tabela usuarios (não necessariamente em autenticacao_offline).
      if (API_CENTRAL_ATIVA) {
        await requisicaoApi('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ senhaAtual, novaSenha }) });
      } else {
        const usuarioLocal = await banco.getFirstAsync<{ salt: string; senha_hash: string }>(
          'SELECT salt, senha_hash FROM usuarios WHERE email = ? COLLATE NOCASE;', emailLogado,
        );
        const cacheOffline = await banco.getFirstAsync<{ salt: string; senha_hash: string }>(
          'SELECT salt, senha_hash FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', emailLogado,
        );
        const credencial = usuarioLocal || cacheOffline;
        if (!credencial || (await calcularHash(credencial.salt, senhaAtual)) !== credencial.senha_hash) {
          Alert.alert('Senha atual incorreta', 'A senha atual não confere com a conta deste dispositivo. Confira e tente novamente.');
          return;
        }
      }

      const saltNovo = await gerarSalt();
      const hashNovo = await calcularHash(saltNovo, novaSenha);
      const agora = new Date().toISOString();
      const cacheAuth = await banco.getFirstAsync<{ sessao: string }>(
        'SELECT sessao FROM autenticacao_offline WHERE email = ? COLLATE NOCASE;', emailLogado,
      );
      if (cacheAuth) {
        await banco.runAsync(
          'UPDATE autenticacao_offline SET salt = ?, senha_hash = ?, atualizado_em = ? WHERE email = ? COLLATE NOCASE;',
          saltNovo, hashNovo, agora, emailLogado,
        );
      }
      if (!API_CENTRAL_ATIVA) {
        await banco.runAsync('UPDATE usuarios SET salt = ?, senha_hash = ? WHERE email = ? COLLATE NOCASE;', saltNovo, hashNovo, emailLogado);
      }
      setSenhaAtual(''); setNovaSenha(''); setConfirmarNovaSenha('');
      Alert.alert('Senha alterada', API_CENTRAL_ATIVA ? 'Sua senha foi alterada no servidor. Use a nova senha nos próximos acessos.' : 'Sua senha foi alterada neste dispositivo.');
    } catch (erro) {
      Alert.alert('Não foi possível alterar a senha', erro instanceof Error ? erro.message : 'Tente novamente.');
    }
  }

  async function solicitarRecuperacaoSenha() {
    const email = emailRecuperacao.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('E-mail inválido', 'Informe o e-mail usado no cadastro.');
      return;
    }
    if (!API_CENTRAL_ATIVA) {
      Alert.alert('Recuperação indisponível', 'A recuperação segura por e-mail exige a API central configurada. Para uma conta local sem API, use um dispositivo em que ainda consiga entrar ou configure a API antes de precisar recuperar a senha.');
      return;
    }
    try {
      await requisicaoApi('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setEmailRecuperacao(email);
      setCodigoEnviado(true);
      Alert.alert('Se a conta existir', 'Se o e-mail estiver cadastrado, enviaremos um código de recuperação válido por 15 minutos. Confira também a pasta de spam.');
    } catch (erro) {
      Alert.alert('Não foi possível solicitar a recuperação', erro instanceof Error ? erro.message : 'Verifique se a API e o serviço de e-mail estão configurados.');
    }
  }

  async function redefinirSenhaRecuperada() {
    if (!API_CENTRAL_ATIVA) return;
    if (!emailRecuperacao.trim() || !/^\d{6}$/.test(codigoRecuperacao.trim()) || novaSenhaRecuperacao.length < 8 || novaSenhaRecuperacao !== confirmarSenhaRecuperacao) {
      Alert.alert('Confira os dados', 'Informe o código de 6 dígitos e uma nova senha com pelo menos 8 caracteres, confirmada corretamente.');
      return;
    }
    try {
      await requisicaoApi('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ email: emailRecuperacao.trim().toLowerCase(), codigo: codigoRecuperacao.trim(), novaSenha: novaSenhaRecuperacao }) });
      setEmailUsuario(emailRecuperacao.trim().toLowerCase());
      setSenhaUsuario('');
      setEmailRecuperacao(''); setCodigoRecuperacao(''); setNovaSenhaRecuperacao(''); setConfirmarSenhaRecuperacao(''); setCodigoEnviado(false);
      navegarPara('login');
      Alert.alert('Senha redefinida', 'Sua senha foi alterada. Entre com a nova senha.');
    } catch (erro) {
      Alert.alert('Não foi possível redefinir a senha', erro instanceof Error ? erro.message : 'O código pode ter expirado ou estar incorreto.');
    }
  }

  function limparFormularioContrato() {
    setContratoFornecedor(''); setContratoNumero(''); setContratoInicio(''); setContratoVencimento('');
    setContratoObservacoes(''); setContratoEditandoId(null); setMostrarFormularioContrato(false);
  }

  function iniciarEdicaoContrato(item: Contrato) {
    setContratoEditandoId(item.id); setContratoFornecedor(item.fornecedor || ''); setContratoNumero(item.numero || '');
    setContratoInicio(dataApiParaTela(item.data_inicio)); setContratoVencimento(dataApiParaTela(item.data_vencimento));
    setContratoObservacoes(item.observacoes || ''); setMostrarFormularioContrato(true);
  }

  async function salvarContrato() {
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
    const dados = { fornecedor, numero, data_inicio: inicio, data_vencimento: vencimentoContrato, observacoes: contratoObservacoes.trim() };
    try {
      if (API_CENTRAL_ATIVA) {
        const salvo = await requisicaoApi<Contrato>(contratoEditandoId ? `/api/contratos/${id}` : '/api/contratos', {
          method: contratoEditandoId ? 'PATCH' : 'POST', body: JSON.stringify(dados),
        });
        setContratos((atual) => contratoEditandoId ? atual.map((c) => c.id === id ? salvo : c) : [salvo, ...atual]);
      } else if (contratoEditandoId) {
        await banco.runAsync('UPDATE contratos SET fornecedor=?, numero=?, data_inicio=?, data_vencimento=?, observacoes=? WHERE id=? AND instituicao_id=?;', fornecedor, numero, inicio, vencimentoContrato, contratoObservacoes.trim(), id, instituicaoId);
        setContratos((atual) => atual.map((c) => c.id === id ? { id, ...dados } : c));
      } else {
        await banco.runAsync('INSERT INTO contratos (id,instituicao_id,fornecedor,numero,data_inicio,data_vencimento,observacoes) VALUES (?,?,?,?,?,?,?);', id, instituicaoId, fornecedor, numero, inicio, vencimentoContrato, contratoObservacoes.trim());
        setContratos((atual) => [{ id, ...dados }, ...atual]);
      }
      if (API_CENTRAL_ATIVA) await guardarCache(`contratos:${instituicaoId}`, contratoEditandoId ? contratos.map((c) => c.id === id ? { id, ...dados } : c) : [{ id, ...dados }, ...contratos]);
      limparFormularioContrato();
      Alert.alert('Contrato salvo', 'Os dados do contrato foram salvos.');
    } catch (erro) {
      Alert.alert('Não foi possível salvar o contrato', erro instanceof Error ? erro.message : 'Confira o número e as datas.');
    }
  }

  function excluirContrato(item: Contrato) {
    if (!isAdmin) return;
    Alert.alert('Excluir contrato?', `O contrato ${item.numero} de ${item.fornecedor} será excluído.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir', style: 'destructive', onPress: async () => {
          try {
            if (API_CENTRAL_ATIVA) await requisicaoApi(`/api/contratos/${item.id}`, { method: 'DELETE' });
            else await banco?.runAsync('DELETE FROM contratos WHERE id=? AND instituicao_id=?;', item.id, instituicaoId);
            setContratos((atual) => atual.filter((c) => c.id !== item.id));
          } catch (erro) { Alert.alert('Não foi possível excluir', erro instanceof Error ? erro.message : 'O contrato pode estar vinculado a equipamentos.'); }
        }
      },
    ]);
  }

  async function compartilharConvite() {
    if (!awaitCodigoConviteAtual) { Alert.alert('Convite indisponível', 'Não há código de convite configurado para esta instituição.'); return; }
    try { await Share.share({ title: `Convite para ${nomeInstituicaoAtual}`, message: `Você foi convidado(a) para a equipe ${nomeInstituicaoAtual} no TechTag. Crie sua conta profissional e informe este código: ${awaitCodigoConviteAtual}. O inventário ficará sincronizado pelo servidor para os membros autorizados.` }); }
    catch { Alert.alert('Código de convite', awaitCodigoConviteAtual); }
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

  function sairDaEquipe() {
    if ((!banco) || isAdmin) return;
    Alert.alert('Sair da equipe', 'Você deixará de acessar o inventário compartilhado. Ao entrar novamente, poderá criar uma conta individual.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair', style: 'destructive', onPress: async () => {
          try {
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
    let ativos: any[], contratos: any[], responsaveis: any[], historico: any[];
    if (API_CENTRAL_ATIVA) {
      try {
        [ativos, contratos, responsaveis, historico] = await Promise.all([
          requisicaoApi<any[]>('/api/equipamentos'), requisicaoApi<any[]>('/api/contratos'),
          requisicaoApi<any[]>('/api/responsaveis'), requisicaoApi<any[]>('/api/historico'),
        ]);
        await Promise.all([guardarCache(`equipamentos:${instituicaoId}`, ativos), guardarCache(`contratos:${instituicaoId}`, contratos), guardarCache(`responsaveis:${instituicaoId}`, responsaveis), guardarCache(`historico:${instituicaoId}`, historico)]);
      } catch {
        ativos = (await lerCache<any[]>(`equipamentos:${instituicaoId}`)) || [];
        contratos = (await lerCache<any[]>(`contratos:${instituicaoId}`)) || [];
        responsaveis = (await lerCache<any[]>(`responsaveis:${instituicaoId}`)) || [];
        historico = (await lerCache<any[]>(`historico:${instituicaoId}`)) || [];
      }
    } else {
      if (!banco) throw new Error('O banco local ainda está carregando.');
      [ativos, contratos, responsaveis, historico] = await Promise.all([
        banco!.getAllAsync<any>('SELECT hostname, patrimonio, marca, modelo, serie, numero_serie_desktop, tipo, status, responsavel, vencimento, monitores FROM equipamentos WHERE instituicao_id = ? ORDER BY hostname COLLATE NOCASE;', instituicaoId),
        banco!.getAllAsync<any>('SELECT fornecedor, numero, data_inicio, data_vencimento, observacoes FROM contratos WHERE instituicao_id = ? ORDER BY data_vencimento;', instituicaoId),
        banco!.getAllAsync<any>('SELECT nome, email, telefone, setor, unidade FROM responsaveis WHERE instituicao_id = ? ORDER BY nome COLLATE NOCASE;', instituicaoId),
        banco!.getAllAsync<any>('SELECT hostname, tipo, titulo, descricao, autor, criado_em FROM historico WHERE instituicao_id = ? ORDER BY criado_em DESC;', instituicaoId),
      ]);
    }
    const statusLabel = (status: string) => status === 'manutencao' ? 'Em manutenção' : status === 'estoque' ? 'Em estoque' : 'Em uso';
    const equipamentosPlanilha: LinhaRelatorio[] = ativos.map((a: any) => ({
      'Hostname': a.hostname || '', 'Patrimônio': a.patrimonio || '', 'Marca': a.marca || '', 'Modelo': a.modelo || '',
      'Número de série': a.serie || a.numero_serie_desktop || '', 'Tipo': a.tipo === 'Locado' ? 'Locado' : 'Próprio',
      'Status': statusLabel(a.status || 'em_uso'), 'Responsável': a.responsavel || '', 'Vencimento': a.vencimento || '',
      'Monitores': (() => { if (Array.isArray(a.monitores)) return a.monitores.filter(Boolean).join(' | '); try { const m = JSON.parse(a.monitores || '[]'); return Array.isArray(m) ? m.filter(Boolean).join(' | ') : ''; } catch { return String(a.monitores || ''); } })(),
    }));
    const contratosPlanilha: LinhaRelatorio[] = contratos.map((c: any) => ({ 'Fornecedor': c.fornecedor || '', 'Número do contrato': c.numero || '', 'Data de início': c.data_inicio || '', 'Data de vencimento': c.data_vencimento || '', 'Observações': c.observacoes || '' }));
    const responsaveisPlanilha: LinhaRelatorio[] = responsaveis.map((r: any) => ({ 'Nome': r.nome || '', 'E-mail': r.email || '', 'Telefone': r.telefone || '', 'Setor': r.setor || '', 'Unidade': r.unidade || '' }));
    const historicoPlanilha: LinhaRelatorio[] = historico.map((h: any) => ({ 'Data': h.criado_em || '', 'Equipamento': h.hostname || '', 'Tipo de evento': h.tipo || '', 'Título': h.titulo || '', 'Descrição': h.descricao || '', 'Autor': h.autor || '' }));
    const resumo: LinhaRelatorio[] = [
      { 'Indicador': 'Total de equipamentos', 'Quantidade': ativos.length },
      { 'Indicador': 'Equipamentos próprios', 'Quantidade': ativos.filter((a: any) => a.tipo === 'Proprio').length },
      { 'Indicador': 'Equipamentos locados', 'Quantidade': ativos.filter((a: any) => a.tipo === 'Locado').length },
      { 'Indicador': 'Em uso', 'Quantidade': ativos.filter((a: any) => (a.status || 'em_uso') === 'em_uso').length },
      { 'Indicador': 'Em estoque', 'Quantidade': ativos.filter((a: any) => a.status === 'estoque').length },
      { 'Indicador': 'Em manutenção', 'Quantidade': ativos.filter((a: any) => a.status === 'manutencao').length },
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
      const texto = String(valor ?? '').replace(/\r?\n/g, ' ');
      return `"${texto.replace(/"/g, '""')}"`;
    };
    return '\uFEFF' + [colunas.map(valorCsv).join(';'), ...linhas.map((linha) => colunas.map((coluna) => valorCsv(linha[coluna])).join(';'))].join('\r\n');
  }

  async function exportarRelatorio(formato: 'xlsx' | 'csv', relatorio = 'Inventário') {
    if (exportandoRelatorio) return;
    setExportandoRelatorio(true);
    try {
      const dados = await obterDadosRelatorios();
      const agora = new Date().toISOString().slice(0, 10);
      const nomeBase = `TechTag_${relatorio.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}_${agora}`;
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

  function dataValida(data: string) {
    const correspondencia = data.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (!correspondencia) return false;

    const dia = Number(correspondencia[1]);
    const mes = Number(correspondencia[2]);
    const ano = Number(correspondencia[3]);
    const dataConvertida = new Date(ano, mes - 1, dia);

    return (
      dataConvertida.getFullYear() === ano &&
      dataConvertida.getMonth() === mes - 1 &&
      dataConvertida.getDate() === dia
    );
  }

  function limparFormulario() {
    setHostname('');
    setNumeroSerieDesktop('');
    setResponsavel('');
    setTipo('Proprio');
    setStatusEquipamento('em_uso');
    setVencimento('');
    setLocalizacao('');
    setEmpresaLocadora('');
    setMonitores(['']);
    setEditandoId(null);
  }

  function iniciarNovoEquipamento(tipoInicial: 'Proprio' | 'Locado' = 'Proprio') {
    limparFormulario();
    setTipo(tipoInicial);
    navegarPara('cadastro');
  }

  function iniciarEdicao(item: Equipamento) {
    setHostname(item.hostname);
    setNumeroSerieDesktop(item.numeroSerieDesktop);
    setResponsavel(item.responsavel);
    setTipo(item.tipo);
    setStatusEquipamento(item.status || 'em_uso');
    setVencimento(item.vencimento);
    setMonitores(item.monitores.length > 0 ? item.monitores : ['']);
    setEditandoId(item.id);
    navegarPara('cadastro');
    setLocalizacao(item.localizacao || '');
    setEmpresaLocadora(item.empresaLocadora || '');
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
                try { await requisicaoApi(`/api/equipamentos/${encodeURIComponent(item.id)}`, { method: 'DELETE' }); }
                catch (erro) { if (!(erro instanceof Error) || !erro.message.includes('Não foi possível conectar')) throw erro; await enfileirarOperacao('DELETE', `/api/equipamentos/${encodeURIComponent(item.id)}`); }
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

  async function registrarEvento(item: Equipamento, tipoEvento: string, titulo: string, descricao = '') {
    const eventoBase = { equipamento_id: item.id, hostname: item.hostname, tipo: tipoEvento, titulo, descricao, autor: usuarioLogado ?? 'Usuário', criado_em: new Date().toISOString() };
    let evento: Evento;
    if (API_CENTRAL_ATIVA) {
      try { evento = await requisicaoApi<Evento>('/api/historico', { method: 'POST', body: JSON.stringify({ id: Crypto.randomUUID(), ...eventoBase }) }); }
      catch (erro) {
        if (!(erro instanceof Error) || !erro.message.includes('Não foi possível conectar')) throw erro;
        evento = { id: Crypto.randomUUID(), ...eventoBase };
        await enfileirarOperacao('POST', '/api/historico', { id: evento.id, ...eventoBase });
      }
      const atual = (await lerCache<Evento[]>(`historico:${instituicaoId}`)) || [];
      await guardarCache(`historico:${instituicaoId}`, [evento, ...atual]);
    } else {
      if (!banco) return;
      evento = { id: Crypto.randomUUID(), ...eventoBase };
      await banco!.runAsync('INSERT INTO historico (id, equipamento_id, hostname, tipo, titulo, descricao, autor, criado_em, instituicao_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);', evento.id, evento.equipamento_id, evento.hostname, evento.tipo, evento.titulo, evento.descricao, evento.autor, evento.criado_em, instituicaoId);
    }
    setEventos((atuais) => [evento, ...atuais]);
  }

  async function salvarOcorrencia() {
    if (!equipamentoSelecionado || !tituloEvento.trim()) {
      Alert.alert('Informe o título', 'Digite um título para a ocorrência ou manutenção.');
      return;
    }
    try {
      await registrarEvento(equipamentoSelecionado, 'ocorrencia', tituloEvento.trim(), descricaoEvento.trim());
      setTituloEvento(''); setDescricaoEvento(''); navegarPara('historico');
      Alert.alert('Registro salvo', 'A ocorrência foi adicionada ao histórico.');
    } catch (erro) {
      console.error(erro); Alert.alert('Erro', 'Não foi possível salvar o registro.');
    }
  }

  async function cadastrarEquipamento() {
    if (!banco) {
      Alert.alert(
        'Aguarde',
        'O banco de dados ainda está sendo preparado.',
      );
      return;
    }

    if (!hostname.trim() || !numeroSerieDesktop.trim() || !responsavel.trim() || !localizacao.trim()) {
      Alert.alert(
        'Campos obrigatórios',
        'Informe o hostname, número de série, responsável e localização do equipamento.',
      );
      return;
    }

    if (tipo === 'Locado' && !empresaLocadora.trim()) {
      Alert.alert(
        'Empresa locadora obrigatória',
        'Informe a empresa responsável pela locação.',
      );
      return;
    }

    if (tipo === 'Locado' && !dataValida(vencimento)) {
      Alert.alert(
        'Vencimento inválido',
        'Informe uma data válida no formato DD/MM/AAAA.',
      );
      return;
    }

    const hostnameFinal = hostname.trim();

    if (
      equipamentos.some(
        (item) =>
          item.id !== editandoId &&
          item.hostname.toLowerCase() === hostnameFinal.toLowerCase(),
      )
    ) {
      Alert.alert(
        'Hostname já cadastrado',
        'Já existe um equipamento com esse hostname no inventário.',
      );
      return;
    }

    const monitoresFinal = monitores
      .map((numeroSerie) => numeroSerie.trim())
      .filter((numeroSerie) => numeroSerie !== '');

    const novoEquipamento: Equipamento = {
      id: editandoId ?? Crypto.randomUUID(),
      hostname: hostnameFinal,
      numeroSerieDesktop: numeroSerieDesktop.trim(),
      responsavel: responsavel.trim(),
      tipo,
      status: statusEquipamento,
      vencimento: tipo === 'Locado' ? vencimento.trim() : '',
      localizacao: localizacao.trim(),
      empresaLocadora: tipo === 'Locado' ? empresaLocadora.trim() : '',
      monitores: monitoresFinal,
    };

    try {
      const editando = editandoId !== null;

      let equipamentoSalvo = novoEquipamento;
      if (API_CENTRAL_ATIVA) {
        const payload = {
          hostname: novoEquipamento.hostname,
          numero_serie_desktop: novoEquipamento.numeroSerieDesktop,
          serie: novoEquipamento.numeroSerieDesktop,
          responsavel: novoEquipamento.responsavel,
          tipo: novoEquipamento.tipo,
          status: novoEquipamento.status,
          vencimento: dataTelaParaApi(novoEquipamento.vencimento),
          localizacao: novoEquipamento.localizacao,
          empresa_locadora: novoEquipamento.empresaLocadora,
          monitores: novoEquipamento.monitores,
        };
        const caminho = editando ? `/api/equipamentos/${encodeURIComponent(novoEquipamento.id)}` : '/api/equipamentos';
        try {
          const resposta = await requisicaoApi<any>(caminho, { method: editando ? 'PATCH' : 'POST', body: JSON.stringify({ id: novoEquipamento.id, ...payload }) });
          equipamentoSalvo = { ...novoEquipamento, id: resposta.id, vencimento: dataApiParaTela(resposta.vencimento), monitores: Array.isArray(resposta.monitores) ? resposta.monitores : novoEquipamento.monitores };
        } catch (erro) {
          if (!(erro instanceof Error) || !erro.message.includes('Não foi possível conectar')) throw erro;
          equipamentoSalvo = novoEquipamento;
          await enfileirarOperacao(editando ? 'PATCH' : 'POST', caminho, { id: novoEquipamento.id, ...payload });
        }
        const cacheAtual = (await lerCache<any[]>(`equipamentos:${instituicaoId}`)) || [];
        const linhaCache = {
          ...(cacheAtual.find((x: any) => String(x.id) === equipamentoSalvo.id) || {}),
          id: equipamentoSalvo.id,
          hostname: equipamentoSalvo.hostname,
          numero_serie_desktop: equipamentoSalvo.numeroSerieDesktop,
          serie: equipamentoSalvo.numeroSerieDesktop,
          responsavel: equipamentoSalvo.responsavel,
          tipo: equipamentoSalvo.tipo,
          status: equipamentoSalvo.status,
          vencimento: dataTelaParaApi(equipamentoSalvo.vencimento),
          localizacao: equipamentoSalvo.localizacao,
          empresa_locadora: equipamentoSalvo.empresaLocadora,
          monitores: equipamentoSalvo.monitores,
        };
        await guardarCache(`equipamentos:${instituicaoId}`, editando ? cacheAtual.map((x: any) => String(x.id) === equipamentoSalvo.id ? linhaCache : x) : [linhaCache, ...cacheAtual]);
      } else {
        if (!banco) throw new Error('O banco local ainda está carregando.');
        if (editando) {
          await banco!.runAsync(
            `UPDATE equipamentos
   SET hostname = ?,
       numero_serie_desktop = ?,
       responsavel = ?,
       tipo = ?,
       status = ?,
       vencimento = ?,
       localizacao = ?,
       empresa_locadora = ?,
       monitores = ?
   WHERE id = ?;`,
            novoEquipamento.hostname,
            novoEquipamento.numeroSerieDesktop,
            novoEquipamento.responsavel,
            novoEquipamento.tipo,
            novoEquipamento.status,
            novoEquipamento.vencimento,
            novoEquipamento.localizacao,
            novoEquipamento.empresaLocadora,
            JSON.stringify(novoEquipamento.monitores),
            novoEquipamento.id,
          );
        } else {
          await banco!.runAsync(
            `INSERT INTO equipamentos (
    id,
    hostname,
    numero_serie_desktop,
    responsavel,
    tipo,
    status,
    vencimento,
    localizacao,
    empresa_locadora,
    monitores,
    instituicao_id
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            novoEquipamento.id,
            novoEquipamento.hostname,
            novoEquipamento.numeroSerieDesktop,
            novoEquipamento.responsavel,
            novoEquipamento.tipo,
            novoEquipamento.status,
            novoEquipamento.vencimento,
            novoEquipamento.localizacao,
            novoEquipamento.empresaLocadora,
            JSON.stringify(novoEquipamento.monitores),
            instituicaoId,
          );
        }
      }
      if (editando) setEquipamentos((listaAtual) => listaAtual.map((item) => item.id === equipamentoSalvo.id ? equipamentoSalvo : item));
      else setEquipamentos((listaAtual) => [equipamentoSalvo, ...listaAtual]);
      await registrarEvento(equipamentoSalvo, editando ? 'atualizacao' : 'cadastro', editando ? 'Equipamento atualizado' : 'Equipamento cadastrado');
      limparFormulario();
      navegarPara('lista');

      Alert.alert(
        'Sucesso',
        editando
          ? 'Equipamento atualizado com sucesso.'
          : (API_CENTRAL_ATIVA ? 'Equipamento salvo no PostgreSQL central.' : 'Equipamento salvo no banco de dados do dispositivo.'),
      );
    } catch (erro) {
      console.error('Erro ao salvar equipamento:', erro);

      Alert.alert(
        'Não foi possível salvar',
        'Confira se o hostname já existe e tente novamente.',
      );
    }
  }

  const equipamentosFiltrados = equipamentos.filter((item) => {
    const correspondeBusca = `${item.hostname} ${item.numeroSerieDesktop} ${item.responsavel}`.toLowerCase().includes(busca.toLowerCase());
    const correspondeFiltro = filtroEquipamentos === 'Todos' || (filtroEquipamentos === 'Próprios' ? item.tipo === 'Proprio' : item.tipo === 'Locado');
    return correspondeBusca && correspondeFiltro;
  });

  function botao(
    texto: string,
    acao: () => void,
    secundario = false,
  ) {
    return (
      <Pressable
        onPress={acao}
        accessibilityRole="button"
        accessibilityLabel={texto}
        style={({ pressed }) => [
          estilos.botao,
          secundario && estilos.botaoSecundario,
          pressed && estilos.pressionado,
        ]}
      >
        <Text
          style={[
            estilos.textoBotao,
            secundario && estilos.textoBotaoSecundario,
          ]}
        >
          {texto}
        </Text>
      </Pressable>
    );
  }

  if (carregando) {
    return (
      <SafeAreaView
        style={[estilos.areaSegura, estilos.centralizado]}
      >
        <ActivityIndicator size="large" color="#0877E8" />
        <Text style={estilos.textoCarregando}>
          Carregando inventário...
        </Text>
      </SafeAreaView>
    );
  }

  function irParaRegistro() {
    setTipoContaCadastro('individual'); setModoEquipeCadastro('criar'); setNomeInstituicaoCadastro(''); setCodigoConviteCadastro('');
    setNomeUsuario('');
    setEmailUsuario('');
    setSenhaUsuario('');
    setConfirmarSenha('');
    navegarPara('registro');
  }

  if (tela === 'login') {
    return (
      <SafeAreaView style={[estilos.loginArea, temaEscuro && estilos.areaSeguraEscura]}>
        <View pointerEvents="none" style={[estilos.loginFormaTopo, temaEscuro && estilos.loginFormaTopoEscura]} />
        <View pointerEvents="none" style={[estilos.loginFormaBase, temaEscuro && estilos.loginFormaBaseEscura]} />

        <ScrollView
          contentContainerStyle={[estilos.loginConteudo, temaEscuro && estilos.conteudoEscuro]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={estilos.loginCabecalho}>
            <Image
              source={require('@/assets/images/logo-techtag.png')}
              style={estilos.loginLogo}
              resizeMode="contain"
            />
            <Text style={[estilos.loginTitulo, temaEscuro && estilos.textoClaro]}>TechTag</Text>
            <Text style={[estilos.loginSubtitulo, temaEscuro && estilos.textoSecundarioEscuro]}>
              Inventário e Gestão de Ativos de TI
            </Text>
          </View>

          <View style={[estilos.loginCampo, temaEscuro && estilos.loginCampoEscuro]}>
            <Image
              source={require('@/assets/images/login/mail.png')}
              style={estilos.loginIcone}
            />
            <TextInput
              style={[estilos.loginInput, temaEscuro && estilos.loginInputEscuro]}
              placeholder="seu@email.com"
              placeholderTextColor="#8A9BB3"
              value={emailUsuario}
              onChangeText={setEmailUsuario}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              accessibilityLabel="E-mail"
              returnKeyType="next"
            />
          </View>

          <View style={[estilos.loginCampo, temaEscuro && estilos.loginCampoEscuro]}>
            <Image
              source={require('@/assets/images/login/lock.png')}
              style={estilos.loginIcone}
            />
            <TextInput
              style={[estilos.loginInput, temaEscuro && estilos.loginInputEscuro]}
              placeholder="Digite sua senha"
              placeholderTextColor="#8A9BB3"
              value={senhaUsuario}
              onChangeText={setSenhaUsuario}
              secureTextEntry={!mostrarSenha}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              accessibilityLabel="Senha"
              returnKeyType="go"
              onSubmitEditing={() => void entrarUsuario()}
            />
            <Pressable
              onPress={() => setMostrarSenha((atual) => !atual)}
              accessibilityRole="button"
              accessibilityLabel={
                mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'
              }
              hitSlop={10}
            >
              <Image
                source={
                  mostrarSenha
                    ? require('@/assets/images/login/eye-off.png')
                    : require('@/assets/images/login/eye.png')
                }
                style={estilos.loginIcone}
              />
            </Pressable>
          </View>

          <Pressable
            onPress={() => void entrarUsuario()}
            accessibilityRole="button"
            accessibilityLabel="Entrar na conta"
            style={({ pressed }) => [estilos.loginBotao, pressed && estilos.pressionado]}
          >
            <Text style={estilos.loginBotaoTexto}>Entrar</Text>
          </Pressable>

          <Pressable
            onPress={() => { setEmailRecuperacao(emailUsuario.trim().toLowerCase()); setCodigoEnviado(false); setCodigoRecuperacao(''); navegarPara('recuperarSenha'); }}
            style={estilos.loginEsqueceu}
            accessibilityRole="button"
          >
            <Text style={estilos.loginLink}>Esqueceu sua senha?</Text>
          </Pressable>

          <View style={estilos.loginRodape}>
            <Text style={estilos.loginRodapeTexto}>
              Não tem uma conta?{' '}
            </Text>
            <Pressable onPress={irParaRegistro} hitSlop={8}>
              <Text style={estilos.loginLink}>Criar conta</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const titulosTela: Record<Tela, string> = {
    inicio: 'TechTag', lista: 'Equipamentos', cadastro: editandoId ? 'Editar equipamento' : 'Novo equipamento',
    login: 'Entrar', registro: 'Criar conta', recuperarSenha: 'Recuperar senha', leitor: 'Escanear QR Code', detalhes: 'Detalhes do equipamento',
    contratos: 'Contratos', responsaveis: 'Responsáveis', historico: 'Histórico do equipamento', perfil: 'Meu perfil', equipe: 'Minha equipe', relatorios: 'Relatórios e exportações',
  };

  return (
    <SafeAreaView style={[estilos.areaSegura, temaEscuro && estilos.areaSeguraEscura]} edges={['top', 'left', 'right']}>
      <View style={[estilos.topBar, temaEscuro && estilos.topBarEscura]}>
        {tela !== 'inicio' && (
          <Pressable
            style={estilos.topBarVoltar}
            onPress={voltarTela}
            accessibilityRole="button"
            accessibilityLabel="Voltar à tela anterior"
            hitSlop={10}
          >
            <Text style={estilos.topBarVoltarTexto}>←</Text>
          </Pressable>
        )}
        <View style={estilos.topBarMarca}>
          <Text style={estilos.topBarTitulo}>{titulosTela[tela]}</Text>
          {tela === 'inicio' && <Text style={estilos.topBarSubtitulo}>Inventário e Gestão de Ativos de TI</Text>}
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[estilos.conteudo, temaEscuro && estilos.conteudoEscuro]}
        keyboardShouldPersistTaps="handled"
      >


        {tela === 'recuperarSenha' && (
          <View style={cartaoTema}>
            <Text style={tituloTema}>{codigoEnviado ? 'Digite o código recebido' : 'Recuperar acesso'}</Text>
            <Text style={ajudaTema}>
              {codigoEnviado
                ? 'Enviamos um código de 6 dígitos para o e-mail informado. Ele expira em 15 minutos.'
                : 'Informe o e-mail da sua conta. Se estiver cadastrado, você receberá um código para redefinir sua senha.'}
            </Text>
            <Text style={rotuloTema}>E-mail da conta</Text>
            <TextInput style={campoTema} value={emailRecuperacao} onChangeText={setEmailRecuperacao} placeholder="seu@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} editable={!codigoEnviado} />
            {!codigoEnviado ? (
              botao('Enviar código de recuperação', () => void solicitarRecuperacaoSenha())
            ) : (
              <>
                <Text style={rotuloTema}>Código de 6 dígitos</Text>
                <TextInput style={campoTema} value={codigoRecuperacao} onChangeText={(v) => setCodigoRecuperacao(v.replace(/\D/g, '').slice(0, 6))} placeholder="000000" keyboardType="number-pad" maxLength={6} />
                <Text style={rotuloTema}>Nova senha (mínimo 8 caracteres)</Text>
                <TextInput style={campoTema} value={novaSenhaRecuperacao} onChangeText={setNovaSenhaRecuperacao} placeholder="Crie uma nova senha" secureTextEntry autoCapitalize="none" autoCorrect={false} />
                <Text style={rotuloTema}>Confirmar nova senha</Text>
                <TextInput style={campoTema} value={confirmarSenhaRecuperacao} onChangeText={setConfirmarSenhaRecuperacao} placeholder="Digite a nova senha novamente" secureTextEntry autoCapitalize="none" autoCorrect={false} />
                {botao('Redefinir senha', () => void redefinirSenhaRecuperada())}
                {botao('Enviar outro código', () => { setCodigoEnviado(false); setCodigoRecuperacao(''); }, true)}
              </>
            )}
            {botao('Voltar para entrar', () => { setCodigoEnviado(false); navegarPara('login'); }, true)}
          </View>
        )}

        {tela === 'registro' && (
          <>
            <View style={estilos.destaque}>
              <Text style={[estilos.textoDestaque, temaEscuro && estilos.textoClaro]}>Crie sua conta</Text>
              <Text style={[estilos.textoDescricao, temaEscuro && estilos.textoClaro]}>
                Cadastre-se para começar a utilizar o TechTag.
              </Text>
            </View>

            <Text style={tituloTema}>Tipo de conta</Text>
            <View style={estilos.linha}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: tipoContaCadastro === 'individual' }} style={[estilos.opcao, tipoContaCadastro === 'individual' && estilos.opcaoSelecionada]} onPress={() => { setTipoContaCadastro('individual'); setModoEquipeCadastro('criar'); }}>
                <Text style={[estilos.textoOpcao, tipoContaCadastro === 'individual' && estilos.textoOpcaoSelecionada]}>Individual</Text>
                <Text style={[estilos.textoAjuda, tipoContaCadastro === 'individual' && { color: '#FFFFFF', marginBottom: 0 }]}>1 usuário</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: tipoContaCadastro === 'profissional' }} style={[estilos.opcao, tipoContaCadastro === 'profissional' && estilos.opcaoSelecionada]} onPress={() => setTipoContaCadastro('profissional')}>
                <Text style={[estilos.textoOpcao, tipoContaCadastro === 'profissional' && estilos.textoOpcaoSelecionada]}>Profissional</Text>
                <Text style={[estilos.textoAjuda, tipoContaCadastro === 'profissional' && { color: '#FFFFFF', marginBottom: 0 }]}>Até 4 membros</Text>
              </Pressable>
            </View>
            {tipoContaCadastro === 'profissional' && <>
              <Text style={rotuloTema}>Como deseja participar?</Text>
              <View style={estilos.linha}>
                <Pressable style={[estilos.opcao, modoEquipeCadastro === 'criar' && estilos.opcaoSelecionada]} onPress={() => setModoEquipeCadastro('criar')}><Text style={[estilos.textoOpcao, modoEquipeCadastro === 'criar' && estilos.textoOpcaoSelecionada]}>Criar instituição</Text></Pressable>
                <Pressable style={[estilos.opcao, modoEquipeCadastro === 'convite' && estilos.opcaoSelecionada]} onPress={() => setModoEquipeCadastro('convite')}><Text style={[estilos.textoOpcao, modoEquipeCadastro === 'convite' && estilos.textoOpcaoSelecionada]}>Tenho convite</Text></Pressable>
              </View>
              {modoEquipeCadastro === 'criar' ? <>
                <Text style={rotuloTema}>Nome da instituição *</Text>
                <TextInput style={campoTema} placeholder="Empresa, escola ou órgão" value={nomeInstituicaoCadastro} onChangeText={setNomeInstituicaoCadastro} accessibilityLabel="Nome da instituição" />
                <Text style={ajudaTema}>Você será o administrador e poderá convidar até 3 pessoas.</Text>
              </> : <>
                <Text style={rotuloTema}>Código de convite *</Text>
                <TextInput style={campoTema} placeholder="Ex.: A1B2C3" value={codigoConviteCadastro} onChangeText={(v) => setCodigoConviteCadastro(v.toUpperCase())} autoCapitalize="characters" maxLength={6} accessibilityLabel="Código de convite" />
                <Text style={ajudaTema}>Peça o código ao administrador da instituição.</Text>
              </>}
            </>}
            <Text style={tituloTema}>Dados do usuário</Text>

            <Text style={rotuloTema}>Nome completo</Text>
            <TextInput
              style={campoTema}
              placeholder="Seu nome"
              value={nomeUsuario}
              onChangeText={setNomeUsuario}
              autoCapitalize="words"
            />

            <Text style={rotuloTema}>E-mail</Text>
            <TextInput
              style={campoTema}
              placeholder="seu@email.com"
              value={emailUsuario}
              onChangeText={setEmailUsuario}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={rotuloTema}>
              Senha (mínimo 8 caracteres)
            </Text>
            <TextInput
              style={campoTema}
              placeholder="Crie uma senha"
              value={senhaUsuario}
              onChangeText={setSenhaUsuario}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={rotuloTema}>Confirmar senha</Text>
            <TextInput
              style={campoTema}
              placeholder="Digite a senha novamente"
              value={confirmarSenha}
              onChangeText={setConfirmarSenha}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />

            {botao(
              'Cadastrar conta',
              () => void cadastrarUsuario(),
            )}

            {botao(
              'Já tenho uma conta',
              () => {
                setEmailUsuario('');
                setSenhaUsuario('');
                setConfirmarSenha('');
                navegarPara('login');
              },
              true,
            )}
          </>
        )}

        {usuarioLogado && tela === 'inicio' && (
          <>
            <View style={estilos.destaque}>
              <Text style={[estilos.textoDestaque, temaEscuro && estilos.textoClaro]}>
                Olá, {usuarioLogado}!
              </Text>
              <Text style={[estilos.textoDescricao, temaEscuro && estilos.textoClaro]}>
                Controle seus computadores, responsáveis, monitores e contratos em um só lugar.
              </Text>
            </View>
            {API_CENTRAL_ATIVA && <View style={[cartaoTema, { marginBottom: 14, borderLeftWidth: 4, borderLeftColor: pendenciasSync > 0 ? '#D97706' : '#159947' }]}>
              <Text style={{ fontWeight: '700', color: '#173A60' }}>{sincronizando ? 'Sincronizando alterações…' : pendenciasSync > 0 ? `${pendenciasSync} alteração(ões) aguardando sincronização` : 'Dados locais preparados para uso offline'}</Text>
              <Text style={ajudaTema}>O inventário já sincronizado fica disponível neste dispositivo. Alterações offline serão enviadas automaticamente quando a conexão voltar.</Text>
              <Pressable onPress={() => void sincronizarFila()} style={{ paddingVertical: 8 }}><Text style={estilos.linkAzul}>Sincronizar agora</Text></Pressable>
            </View>}

            <Text style={tituloTema}>Visão geral</Text>
            <View style={estilos.resumoGrid}>
              <View style={[cartaoTema, estilos.cartaoResumo, estilos.resumoAzulClaro]}>
                <Text style={estilos.resumoIcone}>▣</Text>
                <Text style={rotuloTema}>Equipamentos</Text>
                <Text style={[estilos.numero, temaEscuro && estilos.textoClaro]}>{equipamentos.length}</Text>
              </View>
              <View style={[cartaoTema, estilos.cartaoResumo, estilos.resumoAzulClaro]}>
                <Text style={estilos.resumoIcone}>▣</Text>
                <Text style={rotuloTema}>Locados</Text>
                <Text style={[estilos.numero, temaEscuro && estilos.textoClaro]}>{equipamentos.filter((item) => item.tipo === 'Locado').length}</Text>
              </View>
              <View style={[cartaoTema, estilos.cartaoResumo, estilos.resumoAlerta]}>
                <Text style={estilos.resumoIcone}>⚠</Text>
                <Text style={rotuloTema}>Vencimentos próximos</Text>
                <Text style={[estilos.numero, { color: '#B96B08' }]}>{equipamentos.filter((item) => item.tipo === 'Locado' && vencimentoStatus(item.vencimento) !== 'Vigente').length}</Text>
              </View>
              <View style={[cartaoTema, estilos.cartaoResumo, estilos.resumoAzulClaro]}>
                <Text style={estilos.resumoIcone}>♙</Text>
                <Text style={rotuloTema}>Sem responsável</Text>
                <Text style={[estilos.numero, temaEscuro && estilos.textoClaro]}>{equipamentos.filter((item) => !item.responsavel.trim()).length}</Text>
              </View>
            </View>
            <View style={estilos.secaoLinha}>
              <Text style={[estilos.tituloSecao, temaEscuro && estilos.textoClaro, { marginBottom: 10 }]}>Vencimentos próximos</Text>
              <Pressable onPress={() => navegarPara('contratos')}><Text style={estilos.linkAzul}>Ver todos</Text></Pressable>
            </View>
            {equipamentos.filter((item) => item.tipo === 'Locado').slice(0, 3).map((item) => (
              <Pressable key={`vence-${item.id}`} style={[estilos.vencimentoCard, temaEscuro && estilos.vencimentoCardEscuro]} onPress={() => { setEquipamentoSelecionado(item); navegarPara('detalhes'); }}>
                <View style={estilos.vencimentoIcone}><Text style={{ color: '#0968C7', fontSize: 17 }}>▣</Text></View>
                <View style={{ flex: 1 }}><Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{item.hostname}</Text><Text style={ajudaTema}>{item.responsavel || 'Sem responsável'} · {item.vencimento || 'Sem vencimento'}</Text></View>
                <View style={[estilos.statusPill, vencimentoStatus(item.vencimento) === 'Vencido' ? estilos.statusVencido : vencimentoStatus(item.vencimento) === 'Atenção' ? estilos.statusAtencao : estilos.statusVigente]}><Text style={estilos.statusPillTexto}>{vencimentoStatus(item.vencimento)}</Text></View>
              </Pressable>
            ))}
            {equipamentos.filter((item) => item.tipo === 'Locado').length === 0 && <Text style={ajudaTema}>Nenhum equipamento locado cadastrado ainda.</Text>}

          </>
        )}

        {usuarioLogado && tela === 'cadastro' && (
          <>
            <Text style={tituloTema}>
              {editandoId ? 'Editar equipamento' : 'Novo equipamento'}
            </Text>
            <Text style={ajudaTema}>
              Os campos com * são obrigatórios.
            </Text>

            <Text style={rotuloTema}>
              Hostname do computador *
            </Text>
            <TextInput
              style={campoTema}
              placeholder="Ex.: PC-FINANCEIRO-01"
              autoCapitalize="characters"
              value={hostname}
              onChangeText={setHostname}
              accessibilityLabel="Hostname do computador, obrigatório"
            />

            <Text style={rotuloTema}>
              Número de série do desktop *
            </Text>
            <TextInput
              style={campoTema}
              placeholder="Ex.: SN-DESKTOP-001"
              autoCapitalize="characters"
              value={numeroSerieDesktop}
              onChangeText={setNumeroSerieDesktop}
              accessibilityLabel="Número de série do desktop, obrigatório"
            />

            <Text style={rotuloTema}>Responsável *</Text>
            <TextInput
              style={campoTema}
              placeholder="Nome do responsável"
              value={responsavel}
              onChangeText={setResponsavel}
              accessibilityLabel="Responsável pelo equipamento, obrigatório"
            />

            <Text style={rotuloTema}>
              Tipo de propriedade *
            </Text>

            <View style={estilos.linha}>
              <Pressable
                onPress={() => setTipo('Proprio')}
                accessibilityRole="button"
                accessibilityState={{ selected: tipo === 'Proprio' }}
                style={[
                  estilos.opcao,
                  tipo === 'Proprio' && estilos.opcaoSelecionada,
                ]}
              >
                <Text
                  style={[
                    estilos.textoOpcao,
                    tipo === 'Proprio' && estilos.textoOpcaoSelecionada,
                  ]}
                >
                  Próprio
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTipo('Locado')}
                accessibilityRole="button"
                accessibilityState={{ selected: tipo === 'Locado' }}
                style={[
                  estilos.opcao,
                  tipo === 'Locado' && estilos.opcaoSelecionada,
                ]}
              >
                <Text
                  style={[
                    estilos.textoOpcao,
                    tipo === 'Locado' && estilos.textoOpcaoSelecionada,
                  ]}
                >
                  Locado
                </Text>
              </Pressable>
            </View>
            <Text style={rotuloTema}>Localização do equipamento *</Text>
            <TextInput
              style={campoTema}
              placeholder="Ex.: Laboratório de informática"
              value={localizacao}
              onChangeText={setLocalizacao}
              accessibilityLabel="Localização do equipamento, obrigatória"
            />

            {tipo === 'Locado' && (
              <>
                <Text style={rotuloTema}>Empresa locadora *</Text>
                <TextInput
                  style={campoTema}
                  placeholder="Nome da empresa responsável"
                  value={empresaLocadora}
                  onChangeText={setEmpresaLocadora}
                  accessibilityLabel="Empresa locadora, obrigatória"
                />
              </>
            )}
            <Text style={rotuloTema}>Situação do equipamento *</Text>
            <View style={estilos.linha}>
              {([{ v: 'em_uso', label: 'Em uso' }, { v: 'estoque', label: 'Estoque' }, { v: 'manutencao', label: 'Manutenção' }] as const).map((opcao) => (
                <Pressable key={opcao.v} onPress={() => setStatusEquipamento(opcao.v)} accessibilityRole="button" accessibilityState={{ selected: statusEquipamento === opcao.v }} style={[estilos.opcao, statusEquipamento === opcao.v && estilos.opcaoSelecionada]}>
                  <Text style={[estilos.textoOpcao, statusEquipamento === opcao.v && estilos.textoOpcaoSelecionada]}>{opcao.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={tituloTema}>Monitores</Text>
            <Text style={ajudaTema}>
              Informe o número de série de cada monitor. Esse preenchimento é opcional.
            </Text>

            {monitores.map((numeroSerie, indice) => (
              <View key={indice} style={estilos.linhaMonitor}>
                <TextInput
                  style={estilos.campoMonitor}
                  placeholder={`Série do monitor ${indice + 1}`}
                  autoCapitalize="characters"
                  value={numeroSerie}
                  onChangeText={(valor) =>
                    atualizarMonitor(indice, valor)
                  }
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remover monitor ${indice + 1}`}
                  onPress={() => removerMonitor(indice)}
                  style={estilos.botaoRemover}
                >
                  <Text style={estilos.textoRemover}>−</Text>
                </Pressable>
              </View>
            ))}

            <Pressable
              onPress={adicionarMonitor}
              style={estilos.botaoAdicionarMonitor}
            >
              <Text style={estilos.textoAdicionarMonitor}>
                + Adicionar monitor
              </Text>
            </Pressable>

            {tipo === 'Locado' && (
              <>
                <Text style={rotuloTema}>
                  Vencimento do contrato *
                </Text>
                <TextInput
                  style={campoTema}
                  placeholder="DD/MM/AAAA"
                  keyboardType="numbers-and-punctuation"
                  value={vencimento}
                  onChangeText={setVencimento}
                  maxLength={10}
                  accessibilityLabel="Vencimento do contrato, obrigatório, no formato dia mês ano"
                />
              </>
            )}

            {botao(
              editandoId ? 'Salvar alterações' : 'Salvar equipamento',
              () => void cadastrarEquipamento(),
            )}

            {botao(
              'Cancelar',
              () => {
                const destino = editandoId ? 'lista' : 'inicio';
                limparFormulario();
                navegarPara(destino);
              },
              true,
            )}
          </>
        )}

        {usuarioLogado && tela === 'leitor' && (
          <>
            <View style={estilos.qrIntro}>
              <View style={estilos.qrIconeGrande}><Text style={estilos.qrIconeGrandeTexto}>⌗</Text></View>
              <Text style={tituloTema}>Escanear equipamento</Text>
              <Text style={[estilos.textoAjuda, temaEscuro && estilos.textoSecundarioEscuro, estilos.qrAjuda]}>
                Enquadre o QR Code dentro da área indicada. A leitura acontece automaticamente.
              </Text>
            </View>
            {!permissaoCamera?.granted ? (
              <View style={[estilos.qrPermissaoCard, temaEscuro && estilos.qrCardEscuro]}>
                <Text style={[estilos.qrPermissaoTitulo, temaEscuro && estilos.qrTituloEscuro]}>Precisamos da sua câmera</Text>
                <Text style={ajudaTema}>
                  A câmera é usada somente para ler as etiquetas dos equipamentos.
                </Text>
                {botao('Permitir acesso à câmera', () => void solicitarPermissaoCamera())}
                {permissaoCamera?.canAskAgain === false && (
                  <>
                    <Text style={estilos.qrErroTexto}>A permissão foi bloqueada nas configurações do aparelho. Ative a câmera para o TechTag e tente novamente.</Text>
                    <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={estilos.qrTentarNovamente}>
                      <Text style={estilos.qrTentarNovamenteTexto}>Abrir configurações</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : (
              <View style={[estilos.qrCameraCard, temaEscuro && estilos.qrCardEscuro]}>
                <View style={estilos.qrCameraMoldura}>
                  <CameraView
                    style={estilos.qrCamera}
                    facing="back"
                    active={!qrLido}
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={qrLido ? undefined : (resultado) => processarQrCode(String(resultado.data ?? ''))}
                    onMountError={() => setErroLeituraQr('Não foi possível iniciar a câmera. Feche outros aplicativos que possam estar usando-a e tente novamente.')}
                    accessibilityLabel="Câmera para leitura de QR Code"
                  />
                  <View pointerEvents="none" style={estilos.qrMolduraAlvo}>
                    <View style={[estilos.qrCanto, estilos.qrCantoSuperiorEsquerdo]} />
                    <View style={[estilos.qrCanto, estilos.qrCantoSuperiorDireito]} />
                    <View style={[estilos.qrCanto, estilos.qrCantoInferiorEsquerdo]} />
                    <View style={[estilos.qrCanto, estilos.qrCantoInferiorDireito]} />
                  </View>
                  {qrLido && !erroLeituraQr && (
                    <View style={estilos.qrProcessando}><ActivityIndicator color="#FFFFFF" /><Text style={estilos.qrProcessandoTexto}>QR Code reconhecido</Text></View>
                  )}
                </View>
                <Text style={estilos.qrDica}>Dica: mantenha o código inteiro visível e evite reflexos.</Text>
                {!!erroLeituraQr && (
                  <View accessibilityRole="alert" style={estilos.qrErroCard}>
                    <Text style={estilos.qrErroTitulo}>Não foi possível localizar</Text>
                    <Text style={estilos.qrErroTexto}>{erroLeituraQr}</Text>
                    <Pressable accessibilityRole="button" style={estilos.qrTentarNovamente} onPress={prepararLeitorQr}>
                      <Text style={estilos.qrTentarNovamenteTexto}>Tentar novamente</Text>
                    </Pressable>
                  </View>
                )}
                {qrLido && !erroLeituraQr && botao('Escanear outro código', prepararLeitorQr, true)}
              </View>
            )}
            <Pressable accessibilityRole="button" accessibilityLabel="Buscar equipamento manualmente" onPress={() => navegarPara('lista')} style={estilos.qrAlternativa}>
              <Text style={estilos.qrAlternativaTitulo}>Problemas para escanear?</Text>
              <Text style={estilos.qrAlternativaTexto}>Buscar equipamento pelo nome ou número de série ›</Text>
            </Pressable>
          </>
        )}

        {usuarioLogado && tela === 'detalhes' && equipamentoSelecionado && (
          <>
            <Text style={tituloTema}>{equipamentoSelecionado.hostname}</Text>
            <View style={estilos.badgesLinha}>
              <View style={[estilos.statusPill, equipamentoSelecionado.tipo === 'Locado' ? estilos.statusAtencao : estilos.statusVigente]}><Text style={estilos.statusPillTexto}>{equipamentoSelecionado.tipo === 'Locado' ? 'Locado' : 'Próprio'}</Text></View>
              <View style={[estilos.statusPill, equipamentoSelecionado.status === 'manutencao' ? estilos.statusVencido : equipamentoSelecionado.status === 'estoque' ? estilos.statusAtencao : estilos.statusVigente]}><Text style={estilos.statusPillTexto}>{equipamentoSelecionado.status === 'manutencao' ? 'Manutenção' : equipamentoSelecionado.status === 'estoque' ? 'Estoque' : 'Em uso'}</Text></View>
            </View>
            <View style={[estilos.tabsDetalhe, temaEscuro && estilos.tabsDetalheEscuro]}>
              <View style={estilos.tabDetalheAtiva}><Text style={estilos.tabDetalheTextoAtivo}>Informações</Text></View>
              <Pressable style={estilos.tabDetalhe} onPress={() => navegarPara('contratos')}><Text style={estilos.tabDetalheTexto}>Contrato</Text></Pressable>
              <Pressable style={estilos.tabDetalhe} onPress={() => navegarPara('historico')}><Text style={estilos.tabDetalheTexto}>Histórico</Text></Pressable>
            </View>
            <View style={[cartaoTema, { alignItems: 'center' }]}>
              <QRCode value={`TECHTAG:${equipamentoSelecionado.id}`} size={190} getRef={(ref: any) => { qrRef.current = ref; }} />
              <Text style={[estilos.textoAjuda, { marginTop: 12 }]}>Etiqueta QR Code do equipamento</Text>
            </View>
            <View style={cartaoTema}>
              <Text style={rotuloTema}>Série: {equipamentoSelecionado.numeroSerieDesktop}</Text>
              <Text style={rotuloTema}>Responsável: {equipamentoSelecionado.responsavel || 'Não definido'}</Text>
              <Text style={rotuloTema}>Propriedade: {equipamentoSelecionado.tipo === 'Proprio' ? 'Próprio' : 'Locado'}</Text>
              {equipamentoSelecionado.tipo === 'Locado' && <Text style={rotuloTema}>Vencimento: {equipamentoSelecionado.vencimento}</Text>}
              <Text style={rotuloTema}>Monitores: {equipamentoSelecionado.monitores.join(', ') || 'Nenhum'}</Text>
            </View>
            {botao('Exportar etiqueta para impressão (PDF)', () => void exportarEtiqueta())}
            <Text style={[estilos.textoAjuda, { textAlign: 'center', marginBottom: 10 }]}>Gera uma etiqueta compacta de 90 × 55 mm para imprimir e colar no equipamento.</Text>
            {botao('Registrar manutenção / ocorrência', () => { setTituloEvento(''); setDescricaoEvento(''); navegarPara('historico'); })}
            {botao('Editar equipamento', () => iniciarEdicao(equipamentoSelecionado), true)}
            {botao('Ver histórico deste equipamento', () => navegarPara('historico'), true)}
            {botao('Voltar ao inventário', () => navegarPara('lista'), true)}
          </>
        )}

        {usuarioLogado && tela === 'relatorios' && (
          <>
            <View style={estilos.destaque}>
              <Text style={[estilos.textoDestaque, temaEscuro && estilos.textoClaro]}>Relatórios do inventário</Text>
              <Text style={[estilos.textoDescricao, temaEscuro && estilos.textoClaro]}>Exporte dados organizados para Excel ou CSV e compartilhe com a gestão.</Text>
            </View>
            <View style={cartaoTema}>
              <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Relatório completo · Excel</Text>
              <Text style={ajudaTema}>Um único arquivo .xlsx com abas de resumo, inventário, contratos, responsáveis e histórico.</Text>
              {botao(exportandoRelatorio ? 'Gerando arquivo…' : 'Exportar planilha completa (.xlsx)', () => void exportarRelatorio('xlsx'))}
            </View>
            <Text style={tituloTema}>Exportar por categoria · CSV</Text>
            {([
              ['Inventário', 'Equipamentos, patrimônio, marca, modelo, status e responsável.'],
              ['Contratos', 'Fornecedores, número e datas de vigência.'],
              ['Responsáveis', 'Contatos, setor e unidade.'],
              ['Histórico', 'Ocorrências, atividades, datas e autores.'],
              ['Resumo', 'Indicadores gerais do inventário.'],
            ] as const).map(([nome, descricao]) => (
              <View key={nome} style={cartaoTema}>
                <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{nome}</Text>
                <Text style={ajudaTema}>{descricao}</Text>
                <Pressable disabled={exportandoRelatorio} style={[estilos.botaoAcao, { alignSelf: 'flex-start', marginTop: 10, opacity: exportandoRelatorio ? 0.5 : 1 }]} onPress={() => void exportarRelatorio('csv', nome)}>
                  <Text style={estilos.textoAcao}>Exportar CSV</Text>
                </Pressable>
              </View>
            ))}
            <View style={[cartaoTema, { backgroundColor: '#FFF8E8' }]}>
              <Text style={rotuloTema}>Observação sobre esta versão</Text>
              <Text style={ajudaTema}>Os relatórios consultam a fonte ativa do TechTag. Com EXPO_PUBLIC_API_URL configurada, os arquivos são gerados a partir dos dados do PostgreSQL central; sem essa configuração, a versão de desenvolvimento usa o SQLite local.</Text>
            </View>
          </>
        )}

        {usuarioLogado && tela === 'contratos' && (() => {
          const locados = equipamentos.filter((item) => item.tipo === 'Locado');
          const vencidos = contratos.filter((item) => vencimentoStatus(dataApiParaTela(item.data_vencimento)) === 'Vencido');
          const atencao = contratos.filter((item) => vencimentoStatus(dataApiParaTela(item.data_vencimento)) === 'Atenção');
          return (
            <>
              <View style={estilos.contratosCabecalho}>
                <Text style={tituloTema}>Contratos e locações</Text>
                <Text style={ajudaTema}>Gerencie a vigência dos contratos e consulte os equipamentos alugados em áreas separadas.</Text>
              </View>
              <View style={estilos.contratosResumoLinha}>
                <View style={[estilos.contratoResumoCard, { backgroundColor: '#EAF3FF' }]}>
                  <Text style={estilos.contratoResumoNumero}>{contratos.length}</Text><Text style={estilos.contratoResumoLegenda}>Contratos</Text>
                </View>
                <View style={[estilos.contratoResumoCard, { backgroundColor: '#FFF0F0' }]}>
                  <Text style={[estilos.contratoResumoNumero, { color: '#C62828' }]}>{vencidos.length}</Text><Text style={estilos.contratoResumoLegenda}>Vencidos</Text>
                </View>
                <View style={[estilos.contratoResumoCard, { backgroundColor: '#FFF7E5' }]}>
                  <Text style={[estilos.contratoResumoNumero, { color: '#A66A00' }]}>{atencao.length}</Text><Text style={estilos.contratoResumoLegenda}>Vencem em 30 dias</Text>
                </View>
              </View>
              <View style={[estilos.contratosAbas, temaEscuro && estilos.contratosAbasEscuro]}>
                <Pressable onPress={() => setAbaContratos('contratos')} style={[estilos.contratoAba, abaContratos === 'contratos' && estilos.contratoAbaAtiva]}>
                  <Text style={[estilos.contratoAbaTexto, abaContratos === 'contratos' && estilos.contratoAbaTextoAtiva]}>Contratos ({contratos.length})</Text>
                </Pressable>
                <Pressable onPress={() => setAbaContratos('locacoes')} style={[estilos.contratoAba, abaContratos === 'locacoes' && estilos.contratoAbaAtiva]}>
                  <Text style={[estilos.contratoAbaTexto, abaContratos === 'locacoes' && estilos.contratoAbaTextoAtiva]}>Equipamentos locados ({locados.length})</Text>
                </Pressable>
              </View>

              {abaContratos === 'contratos' ? (
                <>
                  {!mostrarFormularioContrato ? (
                    <Pressable style={estilos.botao} onPress={() => { limparFormularioContrato(); setMostrarFormularioContrato(true); }}>
                      <Text style={estilos.textoBotao}>＋ Novo contrato</Text>
                    </Pressable>
                  ) : (
                    <View style={cartaoTema}>
                      <Text style={tituloTema}>{contratoEditandoId ? 'Editar contrato' : 'Cadastrar contrato'}</Text>
                      <Text style={rotuloTema}>Fornecedor *</Text>
                      <TextInput style={campoTema} value={contratoFornecedor} onChangeText={setContratoFornecedor} placeholder="Nome da empresa fornecedora" />
                      <Text style={rotuloTema}>Número do contrato *</Text>
                      <TextInput style={campoTema} value={contratoNumero} onChangeText={setContratoNumero} placeholder="Ex.: CT-2026-001" autoCapitalize="characters" />
                      <Text style={rotuloTema}>Data de início * (DD/MM/AAAA)</Text>
                      <TextInput style={campoTema} value={contratoInicio} onChangeText={setContratoInicio} placeholder="01/01/2026" keyboardType="numbers-and-punctuation" />
                      <Text style={rotuloTema}>Data de vencimento * (DD/MM/AAAA)</Text>
                      <TextInput style={campoTema} value={contratoVencimento} onChangeText={setContratoVencimento} placeholder="31/12/2026" keyboardType="numbers-and-punctuation" />
                      <Text style={rotuloTema}>Observações</Text>
                      <TextInput style={[campoTema, estilos.contratoObservacoesCampo]} value={contratoObservacoes} onChangeText={setContratoObservacoes} placeholder="Serviços, equipamentos cobertos, condições..." multiline textAlignVertical="top" />
                      {botao(contratoEditandoId ? 'Salvar alterações' : 'Cadastrar contrato', () => void salvarContrato())}
                      {botao('Cancelar', limparFormularioContrato, true)}
                    </View>
                  )}
                  {contratos.length === 0 ? (
                    <View style={[estilos.contratosVazio, temaEscuro && estilos.contratosVazioEscuro]}>
                      <Text style={estilos.contratosVazioIcone}>▤</Text>
                      <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Nenhum contrato cadastrado</Text>
                      <Text style={[estilos.textoAjuda, { textAlign: 'center' }]}>Cadastre os contratos com fornecedor, número e vigência. Eles ficarão organizados aqui.</Text>
                    </View>
                  ) : contratos.map((item) => {
                    const status = vencimentoStatus(dataApiParaTela(item.data_vencimento));
                    const cor = status === 'Vencido' ? '#C62828' : status === 'Atenção' ? '#A66A00' : '#16804A';
                    const fundo = status === 'Vencido' ? '#FFE4E4' : status === 'Atenção' ? '#FFF0CC' : '#DDF7E8';
                    return (
                      <View
                        key={item.id}
                        style={[
                          estilos.contratoCard,
                          temaEscuro && {
                            backgroundColor: '#1B2736',
                            borderColor: '#344356',
                          },
                        ]}
                      >
                        <View style={estilos.contratoCardTopo}>
                          <View style={estilos.contratoIcone}><Text style={estilos.contratoIconeTexto}>▤</Text></View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{item.fornecedor}</Text>
                            <Text style={estilos.contratoSubtitulo}>Contrato nº {item.numero}</Text>
                          </View>

                          <View style={[estilos.contratoStatus, { backgroundColor: fundo }]}><Text style={[estilos.contratoStatusTexto, { color: cor }]}>{status}</Text></View>

                        </View>
                        <View style={estilos.separador} />
                        <View style={estilos.contratoInfoLinha}><Text style={[estilos.contratoInfoRotulo, temaEscuro && estilos.textoClaro]}>Início</Text><Text style={[estilos.contratoInfoValor, temaEscuro && estilos.contratoInfoValorEscuro]}>{dataApiParaTela(item.data_inicio) || '—'}</Text></View>
                        <View style={estilos.contratoInfoLinha}><Text style={[estilos.contratoInfoRotulo, temaEscuro && estilos.textoClaro]}>Vencimento</Text><Text style={[estilos.contratoInfoValor, temaEscuro && estilos.contratoInfoValorEscuro]}>{dataApiParaTela(item.data_vencimento) || '—'}</Text></View>
                        {!!item.observacoes && <Text style={[estilos.contratoObservacoes, temaEscuro && estilos.contratoObservacoesEscuro]}>{item.observacoes}</Text>}
                        <View style={estilos.contratoAcoes}>
                          <Pressable style={estilos.contratoAcaoBotao} onPress={() => iniciarEdicaoContrato(item)}><Text style={estilos.contratoAcaoTexto}>Editar</Text></Pressable>
                          {isAdmin && <Pressable style={[estilos.contratoAcaoBotao, estilos.contratoAcaoExcluir]} onPress={() => excluirContrato(item)}><Text style={[estilos.contratoAcaoTexto, { color: '#B42318' }]}>Excluir</Text></Pressable>}
                        </View>
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  <Text style={ajudaTema}>Equipamentos marcados como “Locado” no inventário. Para associar um contrato específico, confira o número e o fornecedor no cadastro do equipamento.</Text>
                  {locados.length === 0 ? (
                    <View style={estilos.contratosVazio}>
                      <Text style={estilos.contratosVazioIcone}>▣</Text>
                      <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Nenhum equipamento locado</Text>
                      <Text style={[estilos.textoAjuda, { textAlign: 'center' }]}>Cadastre um ativo e marque o tipo como “Locado” para acompanhar seu vencimento.</Text>
                      <Pressable accessibilityRole="button" style={estilos.botao} onPress={() => iniciarNovoEquipamento('Locado')}><Text style={estilos.textoBotao}>＋ Cadastrar equipamento locado</Text></Pressable>
                    </View>
                  ) : locados.map((item) => {
                    const status = vencimentoStatus(item.vencimento);
                    const cor = status === 'Vencido' ? '#C62828' : status === 'Atenção' ? '#A66A00' : '#16804A';
                    const fundo = status === 'Vencido' ? '#FFE4E4' : status === 'Atenção' ? '#FFF0CC' : '#DDF7E8';
                    return (
                      <Pressable key={item.id} style={estilos.contratoCard} onPress={() => { setEquipamentoSelecionado(item); navegarPara('detalhes'); }} accessibilityRole="button" accessibilityLabel={`Abrir locação ${item.hostname}`}>
                        <View style={estilos.contratoCardTopo}>
                          <View style={estilos.contratoIcone}><Text style={estilos.contratoIconeTexto}>▣</Text></View>
                          <View style={{ flex: 1, minWidth: 0 }}><Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{item.hostname}</Text><Text style={estilos.contratoSubtitulo}>{item.empresaLocadora || 'Empresa locadora não informada'}</Text></View>

                          <View style={[estilos.contratoStatus, { backgroundColor: fundo }]}><Text style={[estilos.contratoStatusTexto, { color: cor }]}>{status}</Text></View>

                        </View>
                        <View style={estilos.separador} />
                        <View style={estilos.contratoInfoLinha}><Text style={[estilos.contratoInfoRotulo, temaEscuro && estilos.textoClaro]}>Responsável</Text><Text style={[estilos.contratoInfoValor, temaEscuro && estilos.textoClaro]}>{item.responsavel || 'Não definido'}</Text></View>
                        <View style={estilos.contratoInfoLinha}><Text style={[estilos.contratoInfoRotulo, temaEscuro && estilos.textoClaro]}>Localização</Text><Text style={[estilos.contratoInfoValor, temaEscuro && estilos.textoClaro]}>{item.localizacao || 'Não informada'}</Text></View>
                        <View style={estilos.contratoInfoLinha}><Text style={[estilos.contratoInfoRotulo, temaEscuro && estilos.textoClaro]}>Vencimento informado no ativo</Text><Text style={[estilos.contratoInfoValor, temaEscuro && estilos.textoClaro]}>{item.vencimento || 'Não informado'}</Text></View>
                        <Text style={estilos.contratoAbrir}>Ver equipamento  ›</Text>
                      </Pressable>
                    );
                  })}
                </>
              )}
            </>
          );
        })()}

        {usuarioLogado && tela === 'responsaveis' && (
          <>
            <Text style={tituloTema}>Responsáveis</Text>
            {[...new Set(equipamentos.map((item) => item.responsavel.trim()).filter(Boolean))].sort().map((nome) => (
              <View key={nome} style={cartaoTema}><Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{nome}</Text><Text style={rotuloTema}>Equipamentos sob responsabilidade: {equipamentos.filter((item) => item.responsavel.trim() === nome).length}</Text>{equipamentos.filter((item) => item.responsavel.trim() === nome).map((item) => <Text key={item.id} style={ajudaTema}>• {item.hostname}</Text>)}</View>
            ))}
          </>
        )}

        {usuarioLogado && tela === 'historico' && (
          <>
            <Text style={tituloTema}>Histórico e ocorrências</Text>
            {equipamentoSelecionado && <View style={cartaoTema}>
              <Text style={rotuloTema}>Equipamento selecionado: {equipamentoSelecionado.hostname}</Text>
              <Text style={rotuloTema}>Título *</Text><TextInput style={campoTema} placeholder="Ex.: Limpeza preventiva" value={tituloEvento} onChangeText={setTituloEvento} />
              <Text style={rotuloTema}>Descrição</Text><TextInput style={[campoTema, { minHeight: 90 }]} multiline placeholder="Descreva o serviço realizado" value={descricaoEvento} onChangeText={setDescricaoEvento} />
              {botao('Salvar ocorrência', () => void salvarOcorrencia())}
            </View>}
            {eventos.filter((evento) => !equipamentoSelecionado || evento.equipamento_id === equipamentoSelecionado.id).map((evento) => <View key={evento.id} style={cartaoTema}>
              <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{evento.titulo}</Text><Text style={rotuloTema}>{evento.hostname} • {evento.tipo}</Text><Text style={rotuloTema}>{evento.descricao}</Text><Text style={ajudaTema}>{new Date(evento.criado_em).toLocaleString('pt-BR')} — {evento.autor}</Text>
            </View>)}
            {!eventos.length && <Text style={ajudaTema}>Ainda não há atividades registradas.</Text>}
          </>
        )}

        {usuarioLogado && tela === 'equipe' && tipoInstituicaoAtual === 'profissional' && (
          <>
            <View style={[estilos.destaque, temaEscuro && estilos.destaqueEscuro]}>
              <Text style={[estilos.textoDestaque, temaEscuro && estilos.textoClaro]}>{nomeInstituicaoAtual}</Text>
              <Text style={[estilos.textoDescricao, temaEscuro && estilos.textoClaro]}>Inventário compartilhado • {membrosEquipe.length}/4 membros</Text>
              <View style={[estilos.statusEquipe, { backgroundColor: '#E4F4EA' }]}><Text style={{ color: '#176B3A', fontWeight: '700' }}>Seu perfil: {isAdmin ? 'Administrador' : 'Membro'}</Text></View>
            </View>
            <Text style={tituloTema}>Membros da instituição</Text>
            {membrosEquipe.map((membro) => (
              <View key={membro.id} style={[cartaoTema, estilos.membroLinha]}>
                <View style={estilos.menuAvatar}><Text style={estilos.menuAvatarTexto}>{membro.nome.trim().charAt(0).toUpperCase()}</Text></View>
                <View style={{ flex: 1 }}><Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{membro.nome}</Text><Text style={ajudaTema}>{membro.email}</Text><Text style={estilos.badgePapel}>{membro.papel === 'admin' ? 'Administrador' : 'Membro'}</Text></View>
                {isAdmin && membro.papel !== 'admin' && <Pressable style={estilos.botaoAcao} onPress={() => removerMembro(membro)}><Text style={[estilos.textoAcao, { color: '#B42318' }]}>Remover</Text></Pressable>}
              </View>
            ))}
            {isAdmin && <View style={cartaoTema}>
              <Text style={tituloTema}>Código de convite</Text>
              <Text style={ajudaTema}>Compartilhe com as pessoas que devem acessar o inventário desta instituição. O limite é de 4 contas no total.</Text>
              <Text style={estilos.codigoConvite}>{(awaitCodigoConviteAtual || '------')}</Text>
              {botao('Compartilhar convite', () => void compartilharConvite())}
              {membrosEquipe.length >= 4 && <Text style={ajudaTema}>Equipe completa: remova um membro antes de convidar outra pessoa.</Text>}
            </View>}
            <View style={cartaoTema}><Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Permissões da equipe</Text><Text style={rotuloTema}>• Administrador: gerencia membros e pode excluir registros.</Text><Text style={rotuloTema}>• Membro: consulta e cria/edita registros e ocorrências, mas não exclui registros nem gerencia membros.</Text></View>
            {!isAdmin && botao('Sair da equipe', () => sairDaEquipe(), true)}
          </>
        )}

        {usuarioLogado && tela === 'perfil' && (
          <>
            <View style={[estilos.perfilCabecalhoLinha, cartaoTema]}>
              <Pressable onPress={() => void selecionarFotoPerfil()} accessibilityRole="button" accessibilityLabel="Alterar foto do perfil" style={estilos.perfilAvatarBotao}>
                {fotoPerfil ? <Image source={{ uri: fotoPerfil }} style={estilos.perfilAvatarImagem} /> : <View style={estilos.perfilAvatar}><Text style={estilos.perfilAvatarTexto}>{(usuarioLogado || 'U').trim().charAt(0).toUpperCase()}</Text></View>}
              </Pressable>
              <View style={estilos.perfilCabecalhoDados}>
                <Text numberOfLines={2} style={[estilos.perfilNome, temaEscuro && estilos.textoClaro]}>{usuarioLogado}</Text>
                <Text style={[estilos.perfilSubtitulo, temaEscuro && estilos.textoSecundarioEscuro]}>Perfil do usuário</Text>
                <View style={estilos.perfilBotoesFoto}>
                  <Pressable onPress={() => void selecionarFotoPerfil()} accessibilityRole="button" style={estilos.perfilBotaoFoto}><Text style={estilos.perfilBotaoFotoTexto}>Alterar foto</Text></Pressable>
                  {!!fotoPerfil && <Pressable onPress={() => void removerFotoPerfil()} accessibilityRole="button" style={[estilos.perfilBotaoFoto, estilos.perfilBotaoFotoSecundario]}><Text style={[estilos.perfilBotaoFotoTexto, estilos.perfilBotaoFotoTextoRemover]}>Remover</Text></Pressable>}
                </View>
              </View>
            </View>
            <View style={cartaoTema}>
              <Text style={tituloTema}>Dados pessoais</Text>
              <Text style={rotuloTema}>Nome completo</Text>
              <TextInput style={campoTema} value={nomePerfil} onChangeText={setNomePerfil} placeholder="Seu nome" autoCapitalize="words" />
              <Text style={rotuloTema}>E-mail</Text>
              <TextInput style={campoTema} value={emailPerfil} onChangeText={setEmailPerfil} placeholder="seu@email.com" keyboardType="email-address" autoCapitalize="none" />
              {botao('Salvar alterações', () => void salvarPerfil())}
            </View>

            <View style={cartaoTema}>
              <Text style={tituloTema}>Segurança da conta</Text>
              <Text style={ajudaTema}>Use sua senha atual para definir uma nova. A senha deve ter pelo menos 8 caracteres.</Text>
              <Text style={rotuloTema}>Senha atual</Text>
              <TextInput style={campoTema} value={senhaAtual} onChangeText={setSenhaAtual} placeholder="Digite a senha atual" secureTextEntry autoCapitalize="none" autoCorrect={false} />
              <Text style={rotuloTema}>Nova senha</Text>
              <TextInput style={campoTema} value={novaSenha} onChangeText={setNovaSenha} placeholder="Mínimo de 8 caracteres" secureTextEntry autoCapitalize="none" autoCorrect={false} />
              <Text style={rotuloTema}>Confirmar nova senha</Text>
              <TextInput style={campoTema} value={confirmarNovaSenha} onChangeText={setConfirmarNovaSenha} placeholder="Repita a nova senha" secureTextEntry autoCapitalize="none" autoCorrect={false} />
              {botao('Alterar senha', () => void alterarSenhaUsuario())}
            </View>
            <View style={cartaoTema}>
              <Text style={tituloTema}>Aparência</Text>
              <Text style={ajudaTema}>Escolha o tema do TechTag. Sua preferência fica salva neste dispositivo.</Text>
              <View style={estilos.temaLinha}>
                <View style={estilos.temaTextoGrupo}>
                  <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Tema escuro</Text>
                  <Text style={ajudaTema}>{temaEscuro ? 'Ativado — interface com tons escuros.' : 'Desativado — interface clara.'}</Text>
                </View>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: temaEscuro }}
                  accessibilityLabel="Ativar tema escuro"
                  onPress={() => void alternarTemaEscuro(!temaEscuro)}
                  style={[estilos.temaAlternador, temaEscuro && estilos.temaAlternadorAtivo]}
                >
                  <View style={[estilos.temaAlternadorPonto, temaEscuro && estilos.temaAlternadorPontoAtivo]} />
                </Pressable>
              </View>
            </View>
            <View style={cartaoTema}>
              <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Espaço de trabalho</Text>
              <Text style={rotuloTema}>{nomeInstituicaoAtual}</Text>
              <Text style={ajudaTema}>{tipoInstituicaoAtual === 'profissional' ? `Conta profissional • ${isAdmin ? 'Administrador' : 'Membro'} • ${membrosEquipe.length}/4 membros` : 'Conta individual'}</Text>
              {tipoInstituicaoAtual === 'profissional' && botao('Gerenciar equipe', () => navegarPara('equipe'), true)}
            </View>
            <View style={cartaoTema}>
              <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>Seu inventário</Text>
              <Text style={ajudaTema}>Esta versão armazena os dados localmente neste dispositivo. A sincronização em nuvem ainda não está disponível.</Text>
              <View style={estilos.perfilMetricas}><View><Text style={[estilos.perfilNumero, temaEscuro && estilos.textoClaro]}>{equipamentos.length}</Text><Text style={ajudaTema}>Ativos</Text></View><View><Text style={[estilos.perfilNumero, temaEscuro && estilos.textoClaro]}>{equipamentos.filter(x => x.tipo === 'Locado').length}</Text><Text style={ajudaTema}>Locados</Text></View><View><Text style={[estilos.perfilNumero, temaEscuro && estilos.textoClaro]}>{eventos.length}</Text><Text style={ajudaTema}>Registros</Text></View></View>
            </View>
          </>
        )}

        {usuarioLogado && tela === 'lista' && (
          <>
            <Text style={tituloTema}>Inventário</Text>
            <TextInput
              style={campoTema}
              placeholder="Buscar por hostname, série ou responsável"
              value={busca}
              onChangeText={setBusca}
              accessibilityLabel="Buscar equipamentos por hostname, série ou responsável"
              returnKeyType="search"
            />
            <View style={estilos.filtrosLinha}>
              {(['Todos', 'Próprios', 'Locados'] as const).map((filtro) => (
                <Pressable
                  key={filtro}
                  onPress={() => setFiltroEquipamentos(filtro)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: filtroEquipamentos === filtro }}
                  accessibilityLabel={`Filtrar equipamentos: ${filtro}`}
                  style={({ pressed }) => [
                    estilos.filtroChip,
                    temaEscuro && estilos.filtroChipEscuro,
                    filtroEquipamentos === filtro && estilos.filtroChipAtivo,
                    pressed && estilos.pressionado
                  ]}
                >
                  <Text style={[estilos.filtroChipTexto, filtroEquipamentos === filtro && estilos.filtroChipTextoAtivo]}>{filtro}{filtro === 'Todos' ? ` (${equipamentos.length})` : ` (${equipamentos.filter((item) => filtro === 'Próprios' ? item.tipo === 'Proprio' : item.tipo === 'Locado').length})`}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={estilos.resultadoBusca}>
              {equipamentosFiltrados.length} de {equipamentos.length} {equipamentos.length === 1 ? 'equipamento encontrado' : 'equipamentos encontrados'}
            </Text>

            {equipamentosFiltrados.length === 0 ? (
              <View style={[cartaoTema, estilos.estadoVazio]}>
                <Text style={estilos.estadoVazioIcone}>⌕</Text>
                <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>
                  {equipamentos.length ? 'Nenhum resultado encontrado' : 'Seu inventário está vazio'}
                </Text>
                <Text style={[estilos.textoAjuda, estilos.estadoVazioTexto]}>
                  {equipamentos.length
                    ? 'Tente outra busca ou remova os filtros para ver outros equipamentos.'
                    : 'Cadastre o primeiro equipamento para começar a organizar seus ativos.'}
                </Text>
                {equipamentos.length > 0 && (busca || filtroEquipamentos !== 'Todos') && (
                  <Pressable
                    onPress={() => { setBusca(''); setFiltroEquipamentos('Todos'); }}
                    accessibilityRole="button"
                    style={({ pressed }) => [estilos.botaoAcao, estilos.estadoVazioAcao, pressed && estilos.pressionado]}
                  >
                    <Text style={estilos.textoAcao}>Limpar busca e filtros</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              equipamentosFiltrados.map((item) => (
                <View key={item.id} style={[cartaoTema, estilos.itemInventario]}>
                  <Pressable
                    onPress={() => { setEquipamentoSelecionado(item); navegarPara('detalhes'); }}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir detalhes de ${item.hostname}`}
                    accessibilityHint="Exibe informações completas e o QR Code do equipamento"
                    style={({ pressed }) => [estilos.itemInventarioAbrir, pressed && estilos.pressionado]}
                  >
                    <View style={estilos.itemInventarioTopo}>
                      <View style={estilos.itemInventarioIcone}><Text style={estilos.itemInventarioIconeTexto}>▣</Text></View>
                      <View style={estilos.itemInventarioDados}>
                        <Text style={[estilos.tituloEquipamento, temaEscuro && estilos.textoClaro]}>{item.hostname}</Text>
                        <Text style={estilos.itemInventarioMeta}>Série: {item.numeroSerieDesktop}</Text>
                      </View>
                      <View style={[estilos.statusPill, item.status === 'manutencao' ? estilos.statusManutencao : item.status === 'estoque' ? estilos.statusEstoque : estilos.statusEmUso]}>
                        <Text style={estilos.statusPillTexto}>{item.status === 'manutencao' ? 'Manutenção' : item.status === 'estoque' ? 'Estoque' : 'Em uso'}</Text>
                      </View>
                    </View>
                    <Text style={estilos.itemInventarioResponsavel}>{item.responsavel}</Text>
                    <View style={estilos.itemInventarioRodape}>
                      <Text style={estilos.itemInventarioTipo}>{item.tipo === 'Proprio' ? 'Ativo próprio' : 'Ativo locado'}</Text>
                      <Text style={estilos.itemInventarioDetalhe}>Ver detalhes  ›</Text>
                    </View>
                  </Pressable>
                  <View style={estilos.itemInventarioAcoes}>
                    <Pressable
                      onPress={() => iniciarEdicao(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${item.hostname}`}
                      style={({ pressed }) => [estilos.itemInventarioAcao, !isAdmin && estilos.itemInventarioAcaoUnica, pressed && estilos.pressionado]}
                    >
                      <Text style={estilos.textoAcao}>Editar</Text>
                    </Pressable>

                    {isAdmin && <Pressable
                      onPress={() => excluirEquipamento(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${item.hostname}`}
                      style={({ pressed }) => [estilos.itemInventarioAcao, estilos.itemInventarioAcaoPerigo, pressed && estilos.pressionado]}
                    >
                      <Text style={[estilos.textoAcao, estilos.textoAcaoPerigo]}>Excluir</Text>
                    </Pressable>}
                  </View>
                </View>
              ))
            )}

            {botao('+ Novo equipamento', () => iniciarNovoEquipamento())}
          </>
        )}
      </ScrollView>
      <Modal visible={menuAberto} transparent animationType="fade" onRequestClose={() => setMenuAberto(false)}>
        <View style={estilos.menuOverlay}>
          <Pressable style={estilos.menuFundo} onPress={() => setMenuAberto(false)} accessibilityLabel="Fechar menu" />
          <View style={[estilos.menuPainel, temaEscuro && estilos.cartaoEscuro]}>
            <View style={estilos.menuTopo}>
              {fotoPerfil ? <Image source={{ uri: fotoPerfil }} style={estilos.menuAvatarImagem} /> : <View style={estilos.menuAvatar}><Text style={estilos.menuAvatarTexto}>{(usuarioLogado || 'U').trim().charAt(0).toUpperCase()}</Text></View>}
              <View style={{ flex: 1 }}><Text style={[estilos.menuNome, temaEscuro && estilos.textoClaro]}>{usuarioLogado || 'Usuário'}</Text><Text style={[estilos.menuEmail, temaEscuro && estilos.textoClaro]}>{emailLogado || 'Conta local'}</Text></View>
              <Pressable onPress={() => setMenuAberto(false)} hitSlop={10}><Text style={[estilos.menuFechar, temaEscuro && estilos.textoClaro]}>×</Text></Pressable>
            </View>
            <Text style={[estilos.menuGrupo, temaEscuro && estilos.textoClaro]}>ESPAÇO DE TRABALHO</Text>
            {menuItem('◷', 'Histórico e ocorrências', () => { setMenuAberto(false); navegarPara('historico'); }, false, temaEscuro)}
            {menuItem('⇩', 'Relatórios e exportações', () => { setMenuAberto(false); navegarPara('relatorios'); }, false, temaEscuro)}
            {menuItem('♙', 'Responsáveis', () => { setMenuAberto(false); navegarPara('responsaveis'); }, false, temaEscuro)}
            {tipoInstituicaoAtual === 'profissional' && menuItem('♧', 'Minha equipe', () => { setMenuAberto(false); navegarPara('equipe'); })}
            <View style={estilos.menuDivisor} />
            <Text style={[estilos.menuGrupo, temaEscuro && estilos.textoClaro]}>CONTA</Text>
            {menuItem('◎', 'Meu perfil', () => { setMenuAberto(false); navegarPara('perfil'); })}
            {menuItem('↪', 'Sair da conta', () => Alert.alert('Sair da conta?', 'Você poderá entrar novamente com seu e-mail e senha.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => { setMenuAberto(false); sairUsuario(); } }]), true)}
            <Text style={estilos.menuVersao}>TechTag · Inventário de ativos de TI</Text>
          </View>
        </View>
      </Modal>
      {usuarioLogado && tela !== 'registro' && (
        <View
          style={[
            estilos.bottomBar,
            temaEscuro && {
              backgroundColor: '#111C2B',
              borderTopColor: '#344356',
            },
          ]}
        >
          <Pressable style={estilos.bottomItem} onPress={() => navegarPara('inicio')} accessibilityRole="button" accessibilityLabel="Início">
            <Text style={[
              estilos.bottomIcone,
              temaEscuro && { color: '#B7C3D2' },
              tela === 'inicio' && estilos.bottomAtivo,
            ]}>⌂</Text>
            <Text style={[
              estilos.bottomLegenda,
              temaEscuro && { color: '#B7C3D2' },
              tela === 'inicio' && estilos.bottomAtivo,
            ]}>Início</Text>
          </Pressable>
          <Pressable style={estilos.bottomItem} onPress={() => navegarPara('lista')} accessibilityRole="button" accessibilityLabel="Equipamentos">
            <Text style={[estilos.bottomIcone, tela === 'lista' && estilos.bottomAtivo]}>▦</Text>
            <Text style={[estilos.bottomLegenda, tela === 'lista' && estilos.bottomAtivo]}>Ativos</Text>
          </Pressable>
          <Pressable style={estilos.bottomQrItem} onPress={() => { prepararLeitorQr(); navegarPara('leitor'); }} accessibilityRole="button" accessibilityLabel="Ler QR Code">
            <View style={[estilos.bottomQrCirculo, tela === 'leitor' && estilos.bottomQrCirculoAtivo]}><Text style={estilos.bottomQrTexto}>▦</Text></View>
            <Text style={[estilos.bottomLegenda, tela === 'leitor' && estilos.bottomAtivo]}>Ler QR</Text>
          </Pressable>
          <Pressable style={estilos.bottomItem} onPress={() => navegarPara('contratos')} accessibilityRole="button" accessibilityLabel="Contratos">
            <Text style={[estilos.bottomIcone, tela === 'contratos' && estilos.bottomAtivo]}>▤</Text>
            <Text style={[estilos.bottomLegenda, tela === 'contratos' && estilos.bottomAtivo]}>Contratos</Text>
          </Pressable>
          <Pressable style={estilos.bottomItem} onPress={() => setMenuAberto(true)} accessibilityRole="button" accessibilityLabel="Abrir mais opções">
            <Text style={[estilos.bottomIcone, menuAberto && estilos.bottomAtivo]}>☰</Text>
            <Text style={estilos.bottomLegenda}>Mais</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}


function menuItem(
  icone: string,
  titulo: string,
  onPress: () => void,
  perigo = false,
  temaEscuro = false,
) {
  return (
    <Pressable
      key={titulo}
      accessibilityRole="button"
      onPress={onPress}
      style={estilos.menuItem}
    >
      <Text
        style={[
          estilos.menuItemIcone,
          perigo && { color: '#B42318' },
        ]}
      >
        {icone}
      </Text>

      <Text
        style={[
          estilos.menuItemTexto,
          perigo && { color: '#B42318' },
        ]}
      >
        {titulo}
      </Text>

      <Text
        style={[
          estilos.menuSeta,
          temaEscuro && estilos.textoClaro,
        ]}
      >
        ›
      </Text>
    </Pressable>
  );
}

function vencimentoStatus(data: string): 'Vigente' | 'Atenção' | 'Vencido' {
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


