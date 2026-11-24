import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { EstilosApp } from '../types';
import { avaliarSenha } from '../utils/senha';

export function CampoSenha(props: {
  rotulo: string; valor: string; aoMudar: (v: string) => void; placeholder: string;
  novo?: boolean; estilos: EstilosApp; escuro: boolean; corPlaceholder: string; aoEnviar?: () => void;
}) {
  const { rotulo, valor, aoMudar, placeholder, novo, estilos, escuro, corPlaceholder, aoEnviar } = props;
  const [visivel, setVisivel] = useState(false);
  return (
    <>
      <Text style={[estilos.rotulo, escuro && estilos.textoClaro]}>{rotulo}</Text>
      <View style={estilos.senhaCaixa}>
        <TextInput
          style={estilos.senhaInput}
          value={valor}
          onChangeText={aoMudar}
          placeholder={placeholder}
          placeholderTextColor={corPlaceholder}
          secureTextEntry={!visivel}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={novo ? 'new-password' : 'current-password'}
          textContentType={novo ? 'newPassword' : 'password'}
          accessibilityLabel={rotulo}
          onSubmitEditing={aoEnviar}
        />
        <Pressable
          onPress={() => setVisivel((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visivel ? `Ocultar ${rotulo.toLowerCase()}` : `Mostrar ${rotulo.toLowerCase()}`}
          hitSlop={6}
          style={estilos.senhaToggle}
        >
          <Text style={estilos.senhaToggleTexto}>{visivel ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>
      </View>
    </>
  );
}

export function RequisitosSenha({ senha, estilos, escuro }: { senha: string; estilos: EstilosApp; escuro: boolean }) {
  if (!senha) return null;
  const { requisitos, nivel, pontos, valida } = avaliarSenha(senha);
  const cor = !valida ? (escuro ? '#FF9C93' : '#B42318') : nivel === 'Forte' ? (escuro ? '#7FDCA6' : '#11693C') : (escuro ? '#F5C26B' : '#8A5700');
  const largura = `${Math.max(8, Math.min(100, Math.round((pontos / 5) * 100)))}%` as `${number}%`;
  return (
    <View style={estilos.requisitosBloco} accessibilityLiveRegion="polite">
      <View style={estilos.forcaTrilha}><View style={[estilos.forcaBarra, { width: largura, backgroundColor: cor }]} /></View>
      <Text style={[estilos.forcaTexto, { color: cor }]}>Força da senha: {nivel}</Text>
      {requisitos.map((r) => (
        <View key={r.id} style={estilos.requisitoLinha}>
          <Text style={r.ok ? estilos.requisitoOk : estilos.requisitoPendente}>{r.ok ? '✓' : '○'}</Text>
          <Text style={r.ok ? estilos.requisitoOk : estilos.requisitoPendente}>{r.texto}</Text>
        </View>
      ))}
    </View>
  );
}

export function AvisoConfirmacao({ senha, confirmacao, estilos }: { senha: string; confirmacao: string; estilos: EstilosApp }) {
  if (!confirmacao) return null;
  const igual = senha === confirmacao;
  return (
    <Text style={igual ? estilos.avisoOk : estilos.avisoErro} accessibilityLiveRegion="polite">
      {igual ? '✓ As senhas coincidem.' : '✕ As senhas não coincidem.'}
    </Text>
  );
}

