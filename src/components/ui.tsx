import { useState } from 'react';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Image, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTema } from '../styles/TemaContext';
import { Icone, type NomeIcone } from './Icone';
import { validarDataTela } from '../utils/datas';
import { LIMITES } from '../utils/limites';
import { avaliarSenha } from '../utils/senha';

/** Cabeçalho azul das telas internas: voltar, título e ações à direita. */
export function Cabecalho(props: { titulo?: string; aoVoltar?: () => void; esquerda?: React.ReactNode; centro?: React.ReactNode; direita?: React.ReactNode; filhos?: React.ReactNode; plano?: boolean }) {
  const { e } = useTema();
  const insets = useSafeAreaInsets();
  return (
    <View style={[e.cabecalho, { paddingTop: 8 + insets.top }, props.plano && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 8 }]}>
      <View style={e.cabecalhoLinha}>
        {props.esquerda ?? (props.aoVoltar ? (
          <Pressable onPress={props.aoVoltar} accessibilityRole="button" accessibilityLabel="Voltar" hitSlop={8} style={e.cabecalhoBotao}>
            <Icone nome="esquerda" cor="#FFFFFF" tamanho={24} />
          </Pressable>
        ) : <View style={{ width: 8 }} />)}
        {props.centro ?? <Text numberOfLines={1} style={e.cabecalhoTitulo}>{props.titulo}</Text>}
        <View style={e.cabecalhoAcoes}>{props.direita}</View>
      </View>
      {props.filhos ? <View style={{ marginTop: 12 }}>{props.filhos}</View> : null}
    </View>
  );
}

export function BotaoIcone(props: { nome: NomeIcone; aoPressionar: () => void; rotulo: string; cor?: string; ponto?: boolean }) {
  const { e } = useTema();
  return (
    <Pressable onPress={props.aoPressionar} accessibilityRole="button" accessibilityLabel={props.rotulo} hitSlop={6} style={e.cabecalhoBotao}>
      <Icone nome={props.nome} cor={props.cor ?? '#FFFFFF'} tamanho={22} />
      {props.ponto && <View style={e.sinoPonto} />}
    </Pressable>
  );
}

export type TomPilula = 'azul' | 'verde' | 'laranja' | 'vermelha';
export function Pilula({ texto, tom }: { texto: string; tom: TomPilula }) {
  const { e } = useTema();
  const fundo = { azul: e.pilulaAzul, verde: e.pilulaVerde, laranja: e.pilulaLaranja, vermelha: e.pilulaVermelha }[tom];
  const cor = { azul: e.pilulaAzulTexto, verde: e.pilulaVerdeTexto, laranja: e.pilulaLaranjaTexto, vermelha: e.pilulaVermelhaTexto }[tom];
  return (
    <View style={[e.pilula, fundo]}>
      <Text style={[e.pilulaTexto, cor]}>{texto}</Text>
    </View>
  );
}

export function Botao(props: { texto: string; aoPressionar: () => void; tipo?: 'primario' | 'secundario' | 'perigo'; desabilitado?: boolean }) {
  const { e } = useTema();
  const tipo = props.tipo ?? 'primario';
  return (
    <Pressable
      onPress={props.aoPressionar}
      disabled={props.desabilitado}
      accessibilityRole="button"
      accessibilityLabel={props.texto}
      style={({ pressed }) => [e.botao, tipo === 'secundario' && e.botaoSecundario, tipo === 'perigo' && e.botaoPerigo, props.desabilitado && e.botaoDesabilitado, pressed && !props.desabilitado && e.pressionado]}
    >
      <Text style={[e.botaoTexto, tipo === 'secundario' && e.botaoSecundarioTexto, tipo === 'perigo' && e.botaoPerigoTexto]}>{props.texto}</Text>
    </Pressable>
  );
}

export function Rotulo({ texto, obrigatorio }: { texto: string; obrigatorio?: boolean }) {
  const { e } = useTema();
  return <Text style={e.rotulo}>{texto}{obrigatorio ? <Text style={e.obrigatorio}> *</Text> : null}</Text>;
}

export function CampoTexto(props: TextInputProps & { rotulo: string; obrigatorio?: boolean }) {
  const { e, cores } = useTema();
  const { rotulo, obrigatorio, style, ...resto } = props;
  return (
    <>
      <Rotulo texto={rotulo} obrigatorio={obrigatorio} />
      <TextInput placeholderTextColor={cores.placeholder} accessibilityLabel={obrigatorio ? `${rotulo}, obrigatório` : rotulo} style={[e.campo, style]} {...resto} />
      {resto.multiline && resto.maxLength ? <Text style={[e.ajuda, { textAlign: 'right', marginTop: 4 }]}>{String(resto.value ?? '').length}/{resto.maxLength}</Text> : null}
    </>
  );
}

export function CampoSenha(props: { rotulo: string; valor: string; aoMudar: (v: string) => void; placeholder: string; obrigatorio?: boolean; novo?: boolean; aoEnviar?: () => void }) {
  const { e, cores } = useTema();
  const [visivel, setVisivel] = useState(false);
  return (
    <>
      <Rotulo texto={props.rotulo} obrigatorio={props.obrigatorio} />
      <View style={[e.campoComIcone, { marginBottom: 0 }]}>
        <TextInput
          style={[e.campoComIconeInput, { paddingHorizontal: 0 }]}
          value={props.valor}
          onChangeText={props.aoMudar}
          placeholder={props.placeholder}
          placeholderTextColor={cores.placeholder}
          secureTextEntry={!visivel}
          maxLength={LIMITES.senha}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={props.novo ? 'new-password' : 'current-password'}
          textContentType={props.novo ? 'newPassword' : 'password'}
          accessibilityLabel={props.rotulo}
          onSubmitEditing={props.aoEnviar}
        />
        <Pressable onPress={() => setVisivel((v) => !v)} accessibilityRole="button" accessibilityLabel={visivel ? 'Ocultar senha' : 'Mostrar senha'} hitSlop={8}>
          <Icone nome={visivel ? 'olhoFechado' : 'olho'} cor={cores.secundario} tamanho={20} />
        </Pressable>
      </View>
    </>
  );
}

export function RequisitosSenha({ senha }: { senha: string }) {
  const { e, cores } = useTema();
  if (!senha) return null;
  const { requisitos, nivel, pontos, valida } = avaliarSenha(senha);
  const cor = !valida ? cores.vermelhoTexto : nivel === 'Forte' ? cores.verdeTexto : cores.laranjaTexto;
  const largura = `${Math.max(8, Math.min(100, Math.round((pontos / 5) * 100)))}%` as `${number}%`;
  return (
    <View style={e.requisitosBloco} accessibilityLiveRegion="polite">
      <View style={e.forcaTrilha}><View style={[e.forcaBarra, { width: largura, backgroundColor: cor }]} /></View>
      <Text style={[e.forcaTexto, { color: cor }]}>Força da senha: {nivel}</Text>
      {requisitos.map((r) => (
        <View key={r.id} style={e.requisitoLinha}>
          <Text style={r.ok ? e.requisitoOk : e.requisitoPendente}>{r.ok ? '✓' : '○'}</Text>
          <Text style={r.ok ? e.requisitoOk : e.requisitoPendente}>{r.texto}</Text>
        </View>
      ))}
    </View>
  );
}

export function AvisoConfirmacao({ senha, confirmacao }: { senha: string; confirmacao: string }) {
  const { e } = useTema();
  if (!confirmacao) return null;
  const igual = senha === confirmacao;
  return <Text style={igual ? e.avisoOk : e.avisoErro} accessibilityLiveRegion="polite">{igual ? '✓ As senhas coincidem.' : '✕ As senhas não coincidem.'}</Text>;
}

/** Lista suspensa (select) que abre uma folha com as opções. */
export function Seletor(props: { rotulo: string; obrigatorio?: boolean; valor: string; opcoes: string[]; placeholder: string; aoEscolher: (v: string) => void; desabilitado?: boolean; ajuda?: string; buscavel?: boolean }) {
  const { e, cores } = useTema();
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState('');
  const visiveis = props.opcoes.filter((o) => !filtro.trim() || o.toLowerCase().includes(filtro.trim().toLowerCase()));
  const insets = useSafeAreaInsets();
  return (
    <>
      <Rotulo texto={props.rotulo} obrigatorio={props.obrigatorio} />
      <Pressable disabled={props.desabilitado} onPress={() => { setFiltro(''); setAberto(true); }} accessibilityRole="button" accessibilityState={{ disabled: !!props.desabilitado }} accessibilityLabel={`${props.rotulo}: ${props.valor || 'não selecionado'}`} style={[e.campoSeletor, props.desabilitado && e.botaoDesabilitado]}>
        <Text style={[e.campoSeletorTexto, !props.valor && e.campoSeletorVazio]}>{props.valor || props.placeholder}</Text>
        <Icone nome="baixo" cor={cores.secundario} tamanho={18} />
      </Pressable>
      {!!props.ajuda && <Text style={e.ajuda}>{props.ajuda}</Text>}
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={e.modalFundo} onPress={() => setAberto(false)} accessibilityLabel="Fechar lista">
          <Pressable style={[e.modalFolha, { paddingBottom: 20 + insets.bottom }]} onPress={() => undefined}>
            <Text style={e.modalTitulo}>{props.rotulo}</Text>
            {props.buscavel && (
              <View style={[e.campoBusca, { marginHorizontal: 18, marginBottom: 8 }]}>
                <Icone nome="busca" cor={cores.secundario} tamanho={18} />
                <TextInput style={e.campoBuscaInput} value={filtro} onChangeText={setFiltro} placeholder="Buscar por fornecedor ou número" placeholderTextColor={cores.placeholder} autoCorrect={false} accessibilityLabel="Buscar na lista" />
              </View>
            )}
            <ScrollView keyboardShouldPersistTaps="handled">
              {visiveis.length === 0 && <Text style={[e.ajuda, { paddingHorizontal: 18, paddingVertical: 12 }]}>Nenhum resultado para a busca.</Text>}
              {visiveis.map((opcao) => (
                <Pressable key={opcao} onPress={() => { props.aoEscolher(opcao); setAberto(false); }} style={e.modalOpcao} accessibilityRole="button">
                  <Text style={[e.modalOpcaoTexto, opcao === props.valor && e.modalOpcaoAtivaTexto]}>{opcao}</Text>
                  {opcao === props.valor && <Icone nome="check" cor={cores.azul} tamanho={18} />}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function Radio(props: { texto: string; ativo: boolean; aoPressionar: () => void }) {
  const { e } = useTema();
  return (
    <Pressable onPress={props.aoPressionar} accessibilityRole="radio" accessibilityState={{ selected: props.ativo }} style={e.radio}>
      <View style={e.radioBola}>{props.ativo && <View style={e.radioMiolo} />}</View>
      <Text style={e.radioTexto}>{props.texto}</Text>
    </Pressable>
  );
}

export function Avatar({ nome, foto }: { nome: string; foto?: string }) {
  const { e } = useTema();
  if (foto) return <Image source={{ uri: foto }} style={e.avatarImagem} />;
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const iniciais = ((partes[0]?.[0] ?? '?') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
  return <View style={e.avatar}><Text style={e.avatarTexto}>{iniciais}</Text></View>;
}

export function LinhaInfo(props: { icone: NomeIcone; rotulo: string; valor: string; acao?: React.ReactNode }) {
  const { e, cores } = useTema();
  return (
    <View style={e.infoLinha}>
      <View style={e.infoIcone}><Icone nome={props.icone} cor={cores.azul} tamanho={19} /></View>
      <View style={{ flex: 1 }}>
        <Text style={e.infoRotulo}>{props.rotulo}</Text>
        <Text style={e.infoValor}>{props.valor || '—'}</Text>
      </View>
      {props.acao}
    </View>
  );
}

export type ItemBarra = 'inicio' | 'lista' | 'leitor' | 'contratos' | 'perfil' | null;

/** Barra de navegação inferior com o botão central de QR Code. */
export function BarraInferior(props: { ativo: ItemBarra; azul: boolean; aoIr: (item: Exclude<ItemBarra, null>) => void }) {
  const { e, cores } = useTema();
  const insets = useSafeAreaInsets();
  const { azul, ativo } = props;
  const corIcone = (item: ItemBarra) => azul ? (ativo === item ? '#FFFFFF' : '#BCD3F5') : (ativo === item ? cores.azul : '#5B6B82');
  const legenda = (item: ItemBarra) => [e.barraLegenda, azul && e.barraLegendaAzul, ativo === item && (azul ? e.barraLegendaAzulAtiva : e.barraLegendaAtiva)];
  const itens: Array<{ id: Exclude<ItemBarra, null>; rotulo: string; icone: NomeIcone }> = [
    { id: 'inicio', rotulo: 'Início', icone: 'home' },
    { id: 'lista', rotulo: 'Equipamentos', icone: 'monitor' },
  ];
  const itensDireita: Array<{ id: Exclude<ItemBarra, null>; rotulo: string; icone: NomeIcone }> = [
    { id: 'contratos', rotulo: 'Contratos', icone: 'arquivo' },
    { id: 'perfil', rotulo: 'Mais', icone: 'mais' },
  ];
  const renderItem = (i: { id: Exclude<ItemBarra, null>; rotulo: string; icone: NomeIcone }) => (
    <Pressable key={i.id} onPress={() => props.aoIr(i.id)} accessibilityRole="button" accessibilityLabel={i.rotulo} style={e.barraItem}>
      <Icone nome={i.icone} cor={corIcone(i.id)} tamanho={22} />
      <Text style={legenda(i.id)} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{i.rotulo}</Text>
    </Pressable>
  );
  return (
    <View style={[e.barra, azul && e.barraAzul, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      {itens.map(renderItem)}
      <Pressable onPress={() => props.aoIr('leitor')} accessibilityRole="button" accessibilityLabel="Ler QR Code" style={e.barraQrItem}>
        <View style={[e.barraQrCirculo, azul && e.barraQrCirculoAzul]}><Icone nome="qr" cor="#FFFFFF" tamanho={26} /></View>
      </Pressable>
      {itensDireita.map(renderItem)}
    </View>
  );
}

function mascararData(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function textoParaData(texto: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const data = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return data.getFullYear() === Number(m[3]) && data.getMonth() === Number(m[2]) - 1 && data.getDate() === Number(m[1]) ? data : null;
}

export function dataParaTexto(data: Date): string {
  return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
}

/** Soma meses a uma data DD/MM/AAAA (usa o último dia do mês quando o dia não existe). */
export function somarMeses(texto: string, meses: number): string {
  const base = textoParaData(texto) ?? new Date();
  const alvo = new Date(base.getFullYear(), base.getMonth() + meses, 1);
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(base.getDate(), ultimo));
  return dataParaTexto(alvo);
}

/** Campo de data com máscara DD/MM/AAAA, calendário nativo e atalhos opcionais. */
export function CampoData(props: { rotulo: string; obrigatorio?: boolean; valor: string; aoMudar: (v: string) => void; atalhos?: Array<{ rotulo: string; valor: string }>; minimo?: string }) {
  const { e, cores, escuro } = useTema();
  const [aberto, setAberto] = useState(false);
  const insets = useSafeAreaInsets();
  const erro = validarDataTela(props.valor, props.minimo);
  const invalida = !!erro;
  const [rascunho, setRascunho] = useState<Date | null>(null);

  function aoEscolher(evento: DateTimePickerEvent, data?: Date) {
    if (Platform.OS === 'android') {
      setAberto(false);
      if (evento.type === 'set' && data) props.aoMudar(dataParaTexto(data));
      return;
    }
    if (data) setRascunho(data);
  }

  return (
    <>
      <Rotulo texto={props.rotulo} obrigatorio={props.obrigatorio} />
      <View style={[e.campoData, invalida && { borderColor: cores.vermelhoTexto }]}>
        <TextInput
          style={e.campoDataInput}
          value={props.valor}
          onChangeText={(t) => props.aoMudar(mascararData(t))}
          placeholder="DD/MM/AAAA"
          placeholderTextColor={cores.placeholder}
          keyboardType="number-pad"
          maxLength={10}
          accessibilityLabel={props.rotulo}
        />
        <Pressable onPress={() => { setRascunho(textoParaData(props.valor) ?? new Date()); setAberto(true); }} accessibilityRole="button" accessibilityLabel={`Escolher ${props.rotulo} no calendário`} hitSlop={8} style={e.campoDataBotao}>
          <Icone nome="calendario" cor={cores.azul} tamanho={20} />
        </Pressable>
      </View>
      {invalida ? <Text style={e.avisoErro}>{erro}</Text> : <Text style={e.ajuda}>Formato DD/MM/AAAA.</Text>}
      {!!props.atalhos?.length && (
        <View style={e.atalhosLinha}>
          {props.atalhos.map((a) => (
            <Pressable key={a.rotulo} onPress={() => props.aoMudar(a.valor)} accessibilityRole="button" style={e.atalho}>
              <Text style={e.atalhoTexto}>{a.rotulo}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {aberto && Platform.OS === 'android' && (
        <DateTimePicker value={textoParaData(props.valor) ?? new Date()} mode="date" minimumDate={textoParaData(props.minimo ?? '') ?? undefined} onChange={aoEscolher} />
      )}
      {Platform.OS === 'ios' && (
        <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
          <Pressable style={e.modalFundo} onPress={() => setAberto(false)}>
            <Pressable style={[e.modalFolha, { paddingBottom: 16 + insets.bottom }]} onPress={() => undefined}>
              <Text style={e.modalTitulo}>{props.rotulo}</Text>
              <DateTimePicker value={rascunho ?? new Date()} mode="date" display="inline" minimumDate={textoParaData(props.minimo ?? '') ?? undefined} themeVariant={escuro ? 'dark' : 'light'} locale="pt-BR" onChange={aoEscolher} />
              <View style={{ paddingHorizontal: 18 }}>
                <Botao texto="Confirmar data" aoPressionar={() => { props.aoMudar(dataParaTexto(rascunho ?? new Date())); setAberto(false); }} />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </>
  );
}
