import { StyleSheet } from 'react-native';

const estilosBase = StyleSheet.create({
  loginArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loginFormaTopoEscura: { backgroundColor: '#172437' },
  loginFormaBaseEscura: { backgroundColor: '#111C2B' },
  loginCampoEscuro: { backgroundColor: '#121D2B', borderColor: '#6F849F' },
  loginInputEscuro: { color: '#F1F5F9' },
  loginFormaTopo: {
    position: 'absolute',
    top: -90,
    left: -80,
    width: 250,
    height: 250,
    borderRadius: 52,
    backgroundColor: '#EAF3FF',
    transform: [{ rotate: '22deg' }],
  },
  loginFormaBase: {
    position: 'absolute',
    bottom: -120,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 56,
    backgroundColor: '#F1F7FF',
    transform: [{ rotate: '-16deg' }],
  },
  loginConteudo: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 28,
  },
  loginCabecalho: {
    alignItems: 'center',
    marginBottom: 34,
  },
  loginLogo: {
    width: 96,
    height: 96,
  },
  loginTitulo: {
    color: '#12345A',
    fontSize: 36,
    fontWeight: 'bold',
    marginTop: 6,
  },
  loginSubtitulo: {
    color: '#4A5B72',
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 20,
  },
  loginCampo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#7F93AE',
    borderRadius: 12,
  },
  loginIcone: {
    width: 22,
    height: 22,
  },
  loginInput: {
    flex: 1,
    fontSize: 15,
    color: '#12345A',
  },
  loginBotao: {
    minHeight: 52,
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#075BB5',
    borderRadius: 12,
    elevation: 2,
  },
  loginBotaoTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginEsqueceu: {
    alignSelf: 'center',
    marginTop: 16,
  },
  loginLink: {
    color: '#075BB5',
    fontSize: 14,
    fontWeight: '600',
  },
  loginRodape: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 30,
  },
  loginRodapeTexto: {
    color: '#4A5B72',
    fontSize: 14,
  },
  areaSegura: {
    flex: 1,
    backgroundColor: '#F6F8FC',
  },
  areaSeguraEscura: { backgroundColor: '#101722' },
  conteudoEscuro: { backgroundColor: '#101722' },
  topBarEscura: { backgroundColor: '#111C2B' },
  cartaoEscuro: { backgroundColor: '#1B2736', borderColor: '#344356', elevation: 0 },
  campoEscuro: { backgroundColor: '#121D2B', borderColor: '#6F849F', color: '#F1F5F9' },
  textoClaro: { color: '#F1F5F9' },
  textoSecundarioEscuro: { color: '#B7C3D2' },
  topBar: {
    minHeight: 72, backgroundColor: '#075BB5', flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 10, gap: 12, elevation: 4,
  },
  topBarVoltar: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  topBarVoltarTexto: { color: '#FFFFFF', fontSize: 27, fontWeight: '500', lineHeight: 34 },
  topBarMarca: { flex: 1 },
  topBarTitulo: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  topBarSubtitulo: { color: '#D6E9FF', fontSize: 12, marginTop: 2 },
  topBarAcao: { width: 32, alignItems: 'center', justifyContent: 'center' },
  topBarAcaoTexto: { color: '#FFFFFF', fontSize: 25 },
  menuOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(10, 28, 48, 0.42)' },
  menuFundo: { flex: 1 },
  menuPainel: { width: '84%', maxWidth: 340, backgroundColor: '#FFFFFF', paddingTop: 48, paddingHorizontal: 18, paddingBottom: 24, elevation: 16 },
  menuTopo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: '#E8EEF6' },
  menuAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#E2F0FF', alignItems: 'center', justifyContent: 'center' },
  menuAvatarTexto: { color: '#075BB5', fontSize: 20, fontWeight: '800' },
  menuNome: { color: '#173A60', fontSize: 15, fontWeight: '800' },
  menuEmail: { color: '#4A5B72', fontSize: 11, marginTop: 3 },
  menuFechar: { color: '#4A5B72', fontSize: 30, paddingHorizontal: 4 },
  menuGrupo: { color: '#5A6C84', fontSize: 11, letterSpacing: 1.1, fontWeight: '800', marginTop: 22, marginBottom: 8 },
  menuItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderRadius: 10, gap: 12 },
  menuItemIcone: { width: 26, textAlign: 'center', color: '#075BB5', fontSize: 20, fontWeight: '700' },
  menuItemTexto: { flex: 1, color: '#29435F', fontSize: 14, fontWeight: '600' },
  menuSeta: { color: '#5A6C84', fontSize: 23 },
  menuDivisor: { height: 1, backgroundColor: '#E8EEF6', marginTop: 12 },
  menuVersao: { color: '#5A6C84', fontSize: 11, marginTop: 'auto', paddingTop: 22, textAlign: 'center' },
  perfilCabecalho: { alignItems: 'center', paddingVertical: 24 },
  perfilCabecalhoLinha: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 18, marginBottom: 12, borderRadius: 16, borderWidth: 1, borderColor: '#E0EAF6' },
  perfilCabecalhoDados: { flex: 1, minWidth: 0, alignItems: 'stretch', justifyContent: 'center', gap: 2 },
  perfilAvatarBotao: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DCEEFF', borderWidth: 3, borderColor: '#FFFFFF', elevation: 2 },
  perfilAvatarImagem: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: '#FFFFFF' },
  perfilBotoesFoto: { width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: 8, marginTop: 10 },
  perfilBotaoFoto: { flex: 1, minWidth: 0, minHeight: 36, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 9, backgroundColor: '#075BB5', alignItems: 'center', justifyContent: 'center' },
  perfilBotaoFotoSecundario: { backgroundColor: '#FFF0F0', borderWidth: 1, borderColor: '#F3D0D0' },
  perfilBotaoFotoTexto: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  perfilBotaoFotoTextoRemover: { color: '#A52E24' },
  menuAvatarImagem: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: '#E2F0FF' },
  perfilAvatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#DCEEFF', alignItems: 'center', justifyContent: 'center', marginBottom: 10, borderWidth: 3, borderColor: '#FFFFFF' },
  perfilAvatarTexto: { fontSize: 32, fontWeight: '800', color: '#075BB5' },
  perfilNome: { color: '#173A60', fontSize: 20, fontWeight: '800' },
  perfilSubtitulo: { color: '#4A5B72', fontSize: 12, marginTop: 4 },
  temaLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 8 },
  temaTextoGrupo: { flex: 1, minWidth: 0 },
  temaAlternador: { width: 54, height: 32, borderRadius: 16, padding: 4, justifyContent: 'center', backgroundColor: '#7A8CA3', borderWidth: 1, borderColor: '#7A8CA3' },
  temaAlternadorAtivo: { backgroundColor: '#075BB5', borderColor: '#075BB5' },
  temaAlternadorPonto: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', alignSelf: 'flex-start', elevation: 1 },
  temaAlternadorPontoAtivo: { alignSelf: 'flex-end' },
  perfilMetricas: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 18, marginTop: 14, borderTopWidth: 1, borderTopColor: '#E8EEF6' },
  perfilNumero: { color: '#075BB5', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  qrIntro: { alignItems: 'center', paddingTop: 8, paddingBottom: 18 },
  qrIconeGrande: { width: 62, height: 62, borderRadius: 20, backgroundColor: '#E1EFFF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  qrIconeGrandeTexto: { fontSize: 38, color: '#075BB5', fontWeight: '700' },
  qrAjuda: { textAlign: 'center', maxWidth: 300, lineHeight: 20 },
  qrPermissaoCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#DCE8F5', marginBottom: 16 },
  qrPermissaoTitulo: { fontSize: 16, fontWeight: '700', color: '#173A60', marginBottom: 8 },
  qrCameraCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 1, borderColor: '#DCE8F5', marginBottom: 14 },
  qrCameraMoldura: { height: 330, overflow: 'hidden', borderRadius: 13, backgroundColor: '#10243A', position: 'relative' },
  qrCamera: { flex: 1 },
  qrMolduraAlvo: { position: 'absolute', width: 224, height: 224, alignSelf: 'center', top: 53 },
  qrCanto: { position: 'absolute', width: 36, height: 36, borderColor: '#FFFFFF' },
  qrCantoSuperiorEsquerdo: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 9 },
  qrCantoSuperiorDireito: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 9 },
  qrCantoInferiorEsquerdo: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 9 },
  qrCantoInferiorDireito: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 9 },
  qrProcessando: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, backgroundColor: 'rgba(7,91,181,0.92)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  qrProcessandoTexto: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  qrDica: { color: '#4A5B72', fontSize: 12, textAlign: 'center', marginTop: 12, marginBottom: 4, lineHeight: 18 },
  qrErroCard: { backgroundColor: '#FFF4F2', borderColor: '#F2C8C2', borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 10 },
  qrErroTitulo: { color: '#A52E24', fontWeight: '700', fontSize: 14, marginBottom: 4 },
  qrErroTexto: { color: '#853D35', fontSize: 12, lineHeight: 18, marginTop: 6 },
  qrTentarNovamente: { alignSelf: 'flex-start', marginTop: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9, backgroundColor: '#075BB5' },
  qrTentarNovamenteTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  qrAlternativa: { backgroundColor: '#EAF3FF', borderRadius: 13, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#D7E8FC' },
  qrAlternativaTitulo: { color: '#173A60', fontSize: 13, fontWeight: '700', marginBottom: 4 },
  qrAlternativaTexto: { color: '#075BB5', fontSize: 12, lineHeight: 18 },
  bottomBar: { height: 72, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#DCE7F4', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingBottom: 3 },
  bottomItem: { flex: 1, minWidth: 0, height: 60, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 12 },
  bottomIcone: { color: '#4A5B72', fontSize: 23, lineHeight: 28, fontWeight: '600', textAlign: 'center' },
  bottomLegenda: { color: '#4A5B72', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  bottomAtivo: { color: '#075BB5', fontWeight: '800' },
  bottomQrItem: { flex: 1, minWidth: 0, height: 70, alignItems: 'center', justifyContent: 'center', marginTop: -8, gap: 1 },
  bottomQrCirculo: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#075BB5', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#E8F2FF', elevation: 4 },
  bottomQrCirculoAtivo: { backgroundColor: '#003F86', borderColor: '#B9D8FF', transform: [{ scale: 1.04 }] },
  bottomQrTexto: { color: '#FFFFFF', fontSize: 25, fontWeight: '700' },

  contratosCabecalho: { marginBottom: 8 },
  contratosResumoLinha: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  contratosAbas: { flexDirection: 'row', backgroundColor: '#E8EFF8', padding: 4, borderRadius: 12, marginBottom: 14, gap: 4 },
  contratoAba: { flex: 1, minHeight: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  contratoAbaAtiva: { backgroundColor: '#FFFFFF', elevation: 1 },
  contratoAbaTexto: { color: '#4A5B72', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  contratoAbaTextoAtiva: { color: '#075BB5' },
  contratoObservacoesCampo: { minHeight: 92, paddingTop: 12 },
  contratoObservacoes: { color: '#4A5B72', fontSize: 12, lineHeight: 18, backgroundColor: '#F6F8FC', borderRadius: 9, padding: 10, marginTop: 4, marginBottom: 10 },
  contratoAcoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E8EEF6' },
  contratoAcaoBotao: { minWidth: 74, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, backgroundColor: '#EAF3FF' },
  contratoAcaoExcluir: { backgroundColor: '#FFF0F0' },
  contratoAcaoTexto: { color: '#075BB5', fontSize: 12, fontWeight: '800' },
  contratoResumoCard: { flex: 1, minWidth: 0, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 10, alignItems: 'center', borderWidth: 1, borderColor: '#E0EAF6' },
  contratoResumoIcone: { color: '#075BB5', fontSize: 19, fontWeight: '800', marginBottom: 3 },
  contratoResumoNumero: { color: '#173A60', fontSize: 23, fontWeight: '800' },
  contratoResumoLegenda: { color: '#4A5B72', fontSize: 11, fontWeight: '600', marginTop: 2, textAlign: 'center' },
  contratoCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9F5', borderRadius: 16, padding: 14, marginBottom: 11, elevation: 1 },
  contratoCardTopo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  contratoIcone: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  contratoIconeTexto: { color: '#075BB5', fontSize: 21, fontWeight: '800' },
  contratoSubtitulo: { color: '#4A5B72', fontSize: 11, marginTop: -5 },
  contratoStatus: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  contratoStatusTexto: { fontSize: 11, fontWeight: '800' },
  contratoInfoLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 7 },
  contratoInfoRotulo: { color: '#4A5B72', fontSize: 12 },
  contratoInfoValor: { color: '#29435F', fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  contratoAbrir: { color: '#075BB5', fontSize: 12, fontWeight: '800', textAlign: 'right', marginTop: 5 },
  contratosVazio: { alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DFE9F5', borderRadius: 16, padding: 22, marginTop: 4 },
  contratosVazioIcone: { color: '#075BB5', fontSize: 32, marginBottom: 8 },
  statusEquipe: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7, marginTop: 12 },
  membroLinha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badgePapel: { alignSelf: 'flex-start', color: '#075BB5', backgroundColor: '#EAF2FC', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 11, fontWeight: '700', marginTop: 2 },
  codigoConvite: { textAlign: 'center', color: '#075BB5', fontSize: 28, fontWeight: '800', letterSpacing: 7, backgroundColor: '#F0F7FF', borderRadius: 12, padding: 18, marginVertical: 10 },
  cartaoResumo: { minHeight: 108, borderColor: '#E1ECF8', borderRadius: 14, padding: 14 },
  resumoGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  resumoAzulClaro: { width: '48.5%', backgroundColor: '#F0F7FF', borderColor: '#E2EEFC' },
  resumoAlerta: { width: '48.5%', backgroundColor: '#FFF8EC', borderColor: '#F9E8CA' },
  resumoIcone: { color: '#075BB5', fontSize: 19, marginBottom: 6, fontWeight: '700' },
  secaoLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  linkAzul: { color: '#075BB5', fontSize: 12, fontWeight: '700', marginBottom: 10 },
  vencimentoCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E0EAF6', borderRadius: 13, padding: 12, marginBottom: 9 },
  vencimentoIcone: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#E5F1FF', alignItems: 'center', justifyContent: 'center' },
  statusPill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, alignSelf: 'flex-start' },
  statusVigente: { backgroundColor: '#D9F7E7' },
  statusAtencao: { backgroundColor: '#FFF0CC' },
  statusVencido: { backgroundColor: '#FFE1E1' },
  statusEmUso: { backgroundColor: '#DCEEFF' },
  statusEstoque: { backgroundColor: '#EDEFF3' },
  statusManutencao: { backgroundColor: '#FFF0CC' },
  statusPillTexto: { color: '#36506C', fontSize: 11, fontWeight: '700' },
  filtrosLinha: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filtroChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCE7F4', borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9 },
  filtroChipAtivo: { backgroundColor: '#075BB5', borderColor: '#075BB5' },
  filtroChipTexto: { color: '#4A5B72', fontSize: 12, fontWeight: '600' },
  filtroChipTextoAtivo: { color: '#FFFFFF' },
  badgesLinha: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  tabsDetalhe: { flexDirection: 'row', backgroundColor: '#EAF2FC', borderRadius: 10, padding: 4, marginBottom: 12 },
  tabDetalhe: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  tabDetalheAtiva: { flex: 1, alignItems: 'center', paddingVertical: 10, backgroundColor: '#FFFFFF', borderRadius: 8, elevation: 1 },
  tabDetalheTexto: { color: '#4A5B72', fontSize: 12, fontWeight: '600' },
  tabDetalheTextoAtivo: { color: '#075BB5', fontSize: 12, fontWeight: '700' },
  centralizado: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoCarregando: {
    color: '#4A5B72',
    marginTop: 12,
  },
  conteudo: {
    padding: 20,
    paddingBottom: 32,
  },
  nomeAplicativo: {
    color: '#075BB5',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitulo: {
    color: '#4A5B72',
    marginBottom: 24,
  },
  destaque: {
    backgroundColor: '#FFFFFF', borderColor: '#E2ECF8', borderWidth: 1,
    borderRadius: 18, padding: 20, marginBottom: 20, elevation: 2,
  },
  textoDestaque: {
    color: '#12345A',
    fontSize: 23,
    fontWeight: 'bold',
  },
  textoDescricao: {
    color: '#4A5B72',
    marginTop: 10,
    lineHeight: 21,
  },
  tituloSecao: {
    color: '#12345A',
    fontSize: 21,
    fontWeight: 'bold',
    marginTop: 8,
    marginBottom: 16,
  },
  textoAjuda: {
    color: '#4A5B72',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  cartao: {
    backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1,
    borderColor: '#E0EAF6', padding: 16, marginBottom: 12, elevation: 1,
  },
  rotulo: {
    color: '#4A5B72',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 7,
  },
  numero: {
    color: '#12345A',
    fontSize: 30,
    fontWeight: 'bold',
  },
  campo: {
    backgroundColor: '#FFFFFF',
    borderColor: '#7F93AE',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 18,
    color: '#12345A',
  },
  linha: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  opcao: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#7F93AE',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  opcaoSelecionada: {
    backgroundColor: '#075BB5',
    borderColor: '#075BB5',
  },
  textoOpcao: {
    color: '#12345A',
    fontWeight: '600',
  },
  textoOpcaoSelecionada: {
    color: '#FFFFFF',
  },
  linhaMonitor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  campoMonitor: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderColor: '#7F93AE',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14,
    color: '#12345A',
  },
  botaoRemover: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E8F2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoRemover: {
    color: '#075BB5',
    fontSize: 25,
    fontWeight: 'bold',
  },
  botaoAdicionarMonitor: {
    borderWidth: 1,
    borderColor: '#075BB5',
    borderRadius: 12,
    padding: 13,
    alignItems: 'center',
    marginBottom: 18,
  },
  textoAdicionarMonitor: {
    color: '#075BB5',
    fontWeight: 'bold',
  },
  separador: {
    height: 1,
    backgroundColor: '#E5ECF5',
    marginVertical: 10,
  },
    botao: {
    backgroundColor: '#075BB5',
    borderRadius: 13,
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  textoBotao: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  botaoSecundario: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#075BB5',
  },
  textoBotaoSecundario: {
    color: '#075BB5',
  },
  linhaAcoes: {
    flexDirection: 'row',
    gap: 10,
  },
  botaoAcao: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#075BB5',
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAcao: {
    color: '#075BB5',
    fontWeight: 'bold',
  },
  tituloEquipamento: {
    color: '#12345A',
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  pressionado: {
    opacity: 0.72,
  },
  resultadoBusca: {
    color: '#4A5B72',
    fontSize: 12,
    fontWeight: '600',
    marginTop: -4,
    marginBottom: 12,
  },
  estadoVazio: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  estadoVazioIcone: {
    color: '#075BB5',
    fontSize: 34,
    fontWeight: '700',
    marginBottom: 10,
  },
  estadoVazioTexto: {
    textAlign: 'center',
    marginBottom: 16,
  },
  estadoVazioAcao: {
    alignSelf: 'center',
    flexGrow: 0,
    paddingHorizontal: 16,
  },
  itemInventario: {
    padding: 0,
    overflow: 'hidden',
  },
  itemInventarioAbrir: {
    padding: 16,
  },
  itemInventarioTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemInventarioIcone: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#E8F2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInventarioIconeTexto: {
    color: '#075BB5',
    fontSize: 20,
    fontWeight: '800',
  },
  itemInventarioDados: {
    flex: 1,
    minWidth: 0,
  },
  itemInventarioMeta: {
    color: '#4A5B72',
    fontSize: 12,
    marginTop: -5,
  },
  itemInventarioResponsavel: {
    color: '#405975',
    fontSize: 13,
    marginTop: 14,
  },
  itemInventarioRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  itemInventarioTipo: {
    color: '#4A5B72',
    fontSize: 12,
    fontWeight: '600',
  },
  itemInventarioDetalhe: {
    color: '#075BB5',
    fontSize: 12,
    fontWeight: '800',
  },
  itemInventarioAcoes: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E8EEF6',
  },
  itemInventarioAcao: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#E8EEF6',
  },
  itemInventarioAcaoPerigo: {
    borderRightWidth: 0,
  },
  itemInventarioAcaoUnica: {
    borderRightWidth: 0,
  },
  textoAcaoPerigo: {
    color: '#B42318',
  },

  // ===== SENHA (campo com mostrar/ocultar, requisitos e força) =====
  senhaCaixa: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingLeft: 14, paddingRight: 6, marginBottom: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#7F93AE', borderRadius: 12 },
  campoCodigo: { textAlign: 'center', fontSize: 22, letterSpacing: 8, fontWeight: '700' },
  senhaInput: { flex: 1, fontSize: 15, color: '#12345A', paddingVertical: 12 },
  senhaToggle: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  senhaToggleTexto: { color: '#075BB5', fontSize: 13, fontWeight: '700' },
  requisitosBloco: { marginTop: -8, marginBottom: 16 },
  requisitoLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  requisitoOk: { color: '#11693C', fontSize: 13, fontWeight: '700' },
  requisitoPendente: { color: '#4A5B72', fontSize: 13 },
  forcaTrilha: { height: 6, borderRadius: 3, backgroundColor: '#D5DEEA', overflow: 'hidden', marginBottom: 6 },
  forcaBarra: { height: 6, borderRadius: 3 },
  forcaTexto: { fontSize: 13, fontWeight: '700', marginBottom: 6 },
  avisoErro: { color: '#B42318', fontSize: 13, fontWeight: '600', marginTop: -10, marginBottom: 14 },
  avisoOk: { color: '#11693C', fontSize: 13, fontWeight: '600', marginTop: -10, marginBottom: 14 },
  botaoDesabilitado: { opacity: 0.55 },
  passoRecuperacao: { color: '#075BB5', fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginBottom: 6 },
  caixaInfo: { backgroundColor: '#EAF3FF', borderWidth: 1, borderColor: '#B9D2F0', borderRadius: 12, padding: 12, marginBottom: 14 },
  caixaInfoTexto: { color: '#12345A', fontSize: 13, lineHeight: 19 },
  linkSecundario: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 8 },
  linkSecundarioTexto: { color: '#075BB5', fontSize: 14, fontWeight: '700' },

    // ===== TEMA ESCURO - COMPONENTES =====

  menuPainelEscuro: {
    backgroundColor: '#172437',
  },
  menuNomeEscuro: {
    color: '#F1F5F9',
  },
  menuEmailEscuro: {
    color: '#B7C3D2',
  },

  perfilCabecalhoEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },
  perfilNomeEscuro: {
    color: '#F1F5F9',
  },
  perfilSubtituloEscuro: {
    color: '#B7C3D2',
  },

  qrCardEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },
  qrTituloEscuro: {
    color: '#F1F5F9',
  },

  contratosAbasEscuro: {
    backgroundColor: '#172437',
  },
  contratoAbaAtivaEscuro: {
    backgroundColor: '#26384D',
  },
  contratoAbaTextoEscuro: {
    color: '#B7C3D2',
  },
  contratoAbaTextoAtivaEscuro: {
    color: '#8FC5FF',
  },
  contratoObservacoesEscuro: {
    backgroundColor: '#121D2B',
    color: '#D5DFEA',
  },
  contratoInfoValorEscuro: {
    color: '#F1F5F9',
  },
  contratoAbrirEscuro: {
    color: '#8FC5FF',
  },
  contratosVazioEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },

  contratoResumoEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },
  contratoResumoNumeroEscuro: {
    color: '#F1F5F9',
  },
  contratoResumoLegendaEscuro: {
    color: '#B7C3D2',
  },

  resumoAzulEscuro: {
    backgroundColor: '#1B3048',
    borderColor: '#304D6C',
  },
  resumoAlertaEscuro: {
    backgroundColor: '#382F24',
    borderColor: '#65502F',
  },

  vencimentoCardEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },

  filtroChipEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#40516A',
  },
  filtroChipTextoEscuro: {
    color: '#D5DFEA',
  },

  tabsDetalheEscuro: {
    backgroundColor: '#172437',
  },
  tabDetalheAtivaEscuro: {
    backgroundColor: '#26384D',
  },
  tabDetalheTextoEscuro: {
    color: '#B7C3D2',
  },
  tabDetalheTextoAtivoEscuro: {
    color: '#8FC5FF',
  },

  destaqueEscuro: {
    backgroundColor: '#1B2736',
    borderColor: '#344356',
  },
  textoDestaqueEscuro: {
    color: '#F1F5F9',
  },
});

/**
 * Tema escuro derivado: converte automaticamente as cores do tema claro para
 * uma paleta escura de alto contraste. Estilos *Escuro/*Escura (overrides
 * manuais) são preservados e continuam sendo aplicados por cima.
 */
const TEXTO_ESCURO: Record<string, string> = {
  '#12345A': '#F1F5F9', '#173A60': '#F1F5F9', '#29435F': '#F1F5F9',
  '#405975': '#D5DFEA', '#36506C': '#D5DFEA',
  '#4A5B72': '#B7C3D2', '#5A6C84': '#A9B8CB',
  '#075BB5': '#8FC5FF', '#B42318': '#FF9C93', '#A52E24': '#FF9C93', '#853D35': '#FFB4AC',
  '#11693C': '#7FDCA6', '#D6E9FF': '#D6E9FF',
};
const FUNDO_ESCURO: Record<string, string> = {
  '#FFFFFF': '#1B2736', '#F6F8FC': '#101722',
  '#EAF3FF': '#1F3047', '#E8F2FF': '#1F3047', '#E1EFFF': '#1F3047', '#E5F1FF': '#1F3047',
  '#DCEEFF': '#1F3A57', '#E2F0FF': '#1F3A57', '#E8EFF8': '#172437', '#EAF2FC': '#172437',
  '#F0F7FF': '#1B3048', '#FFF0F0': '#3A2326', '#FFF4F2': '#3A2326', '#FFF8EC': '#382F24',
  '#D9F7E7': '#173B2A', '#FFF0CC': '#4A3A17', '#FFE1E1': '#4B2323', '#EDEFF3': '#2A3441',
  '#D5DEEA': '#344356', '#E5ECF5': '#344356', '#E8EEF6': '#344356', '#F1F7FF': '#172437',
};
const BORDA_ESCURA: Record<string, string> = {
  '#E0EAF6': '#344356', '#DCE7F4': '#344356', '#DFE9F5': '#344356', '#E1ECF8': '#344356',
  '#E2ECF8': '#344356', '#E8EEF6': '#344356', '#E5ECF5': '#344356', '#DCE8F5': '#344356',
  '#D7E8FC': '#304D6C', '#E2EEFC': '#304D6C', '#B9D2F0': '#304D6C',
  '#7F93AE': '#6F849F', '#F3D0D0': '#6B3A3A', '#F2C8C2': '#6B3A3A', '#F9E8CA': '#65502F',
  '#075BB5': '#5FA8F5', '#E2F0FF': '#344356',
};

function criarEstilosEscuros<T extends Record<string, any>>(base: T): T {
  const saida: Record<string, any> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (/Escur[oa]s?$/.test(nome) || typeof valor !== 'object' || valor === null) { saida[nome] = valor; continue; }
    const novo: Record<string, any> = { ...valor };
    for (const [prop, cor] of Object.entries(valor)) {
      if (typeof cor !== 'string' || !cor.startsWith('#')) continue;
      const c = cor.toUpperCase();
      if (prop === 'color') novo[prop] = TEXTO_ESCURO[c] ?? cor;
      else if (prop === 'backgroundColor') novo[prop] = nome === 'botao' || /^(topBar|loginBotao|perfilBotaoFoto$|filtroChipAtivo|opcaoSelecionada|temaAlternadorAtivo|bottomQrCirculo|qrTentarNovamente)/.test(nome) ? cor : (FUNDO_ESCURO[c] ?? cor);
      else if (/^border.*Color$/.test(prop)) novo[prop] = BORDA_ESCURA[c] ?? cor;
    }
    saida[nome] = novo;
  }
  return saida as T;
}

export const estilosClaros = estilosBase;
export const estilosEscuros = StyleSheet.create(criarEstilosEscuros(estilosBase as any)) as typeof estilosBase;
/** Compatibilidade: tema claro por padrão. */
export const estilos = estilosClaros;
