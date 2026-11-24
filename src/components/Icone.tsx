import { useTema } from '../styles/TemaContext';
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

export type NomeIcone =
  | 'home' | 'monitor' | 'qr' | 'arquivo' | 'mais' | 'busca' | 'filtro' | 'sino' | 'menu' | 'direita' | 'esquerda' | 'baixo'
  | 'voltar' | 'usuario' | 'usuarios' | 'telefone' | 'email' | 'cadeado' | 'olho' | 'olhoFechado' | 'calendario' | 'copiar'
  | 'editar' | 'alerta' | 'info' | 'mais2' | 'check' | 'fechar' | 'raio' | 'sair' | 'engrenagem' | 'relogio' | 'ferramenta'
  | 'transferir' | 'predio' | 'etiqueta' | 'hash' | 'chip' | 'baixar' | 'lixeira' | 'cartaoContrato' | 'google' | 'lua' | 'banco';

type Props = { nome: NomeIcone; tamanho?: number; cor?: string; espessura?: number };

/** Ícones de traço simples (estilo Feather) desenhados com react-native-svg, sem depender de fontes. */
export function Icone({ nome, tamanho = 22, cor: corProp, espessura = 2 }: Props) {
  const { cores } = useTema();
  const cor = corProp ?? cores.azul;
  const tr = { stroke: cor, strokeWidth: espessura, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  let corpo: React.ReactNode = null;
  switch (nome) {
    case 'home': corpo = (<><Path {...tr} d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><Polyline {...tr} points="9 22 9 12 15 12 15 22" /></>); break;
    case 'monitor': corpo = (<><Rect {...tr} x="2" y="3" width="20" height="14" rx="2" /><Line {...tr} x1="8" y1="21" x2="16" y2="21" /><Line {...tr} x1="12" y1="17" x2="12" y2="21" /></>); break;
    case 'qr': corpo = (<><Rect {...tr} x="3" y="3" width="7" height="7" rx="1" /><Rect {...tr} x="14" y="3" width="7" height="7" rx="1" /><Rect {...tr} x="3" y="14" width="7" height="7" rx="1" /><Path {...tr} d="M14 14h3v3h-3z M20 14v.01 M20 17h1v4h-4v-1 M14 20v1" /></>); break;
    case 'arquivo': corpo = (<><Path {...tr} d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><Polyline {...tr} points="14 2 14 8 20 8" /><Line {...tr} x1="16" y1="13" x2="8" y2="13" /><Line {...tr} x1="16" y1="17" x2="8" y2="17" /></>); break;
    case 'cartaoContrato': corpo = (<><Rect {...tr} x="5" y="3" width="14" height="18" rx="2" /><Line {...tr} x1="9" y1="8" x2="15" y2="8" /><Line {...tr} x1="9" y1="12" x2="15" y2="12" /><Line {...tr} x1="9" y1="16" x2="13" y2="16" /></>); break;
    case 'mais': corpo = (<>{[5, 12, 19].flatMap((x) => [5, 12, 19].map((y) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill={cor} stroke={cor} strokeWidth={1} />))}</>); break;
    case 'busca': corpo = (<><Circle {...tr} cx="11" cy="11" r="8" /><Line {...tr} x1="21" y1="21" x2="16.65" y2="16.65" /></>); break;
    case 'filtro': corpo = (<Polygon {...tr} points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />); break;
    case 'sino': corpo = (<><Path {...tr} d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><Path {...tr} d="M13.73 21a2 2 0 0 1-3.46 0" /></>); break;
    case 'menu': corpo = (<><Line {...tr} x1="3" y1="6" x2="21" y2="6" /><Line {...tr} x1="3" y1="12" x2="21" y2="12" /><Line {...tr} x1="3" y1="18" x2="21" y2="18" /></>); break;
    case 'direita': corpo = (<Polyline {...tr} points="9 18 15 12 9 6" />); break;
    case 'esquerda': corpo = (<Polyline {...tr} points="15 18 9 12 15 6" />); break;
    case 'baixo': corpo = (<Polyline {...tr} points="6 9 12 15 18 9" />); break;
    case 'voltar': corpo = (<><Line {...tr} x1="19" y1="12" x2="5" y2="12" /><Polyline {...tr} points="12 19 5 12 12 5" /></>); break;
    case 'usuario': corpo = (<><Path {...tr} d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><Circle {...tr} cx="12" cy="7" r="4" /></>); break;
    case 'usuarios': corpo = (<><Path {...tr} d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><Circle {...tr} cx="9" cy="7" r="4" /><Path {...tr} d="M23 21v-2a4 4 0 0 0-3-3.87" /><Path {...tr} d="M16 3.13a4 4 0 0 1 0 7.75" /></>); break;
    case 'telefone': corpo = (<Path {...tr} d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />); break;
    case 'email': corpo = (<><Path {...tr} d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><Polyline {...tr} points="22,6 12,13 2,6" /></>); break;
    case 'cadeado': corpo = (<><Rect {...tr} x="3" y="11" width="18" height="11" rx="2" /><Path {...tr} d="M7 11V7a5 5 0 0 1 10 0v4" /></>); break;
    case 'olho': corpo = (<><Path {...tr} d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><Circle {...tr} cx="12" cy="12" r="3" /></>); break;
    case 'olhoFechado': corpo = (<><Path {...tr} d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><Line {...tr} x1="1" y1="1" x2="23" y2="23" /></>); break;
    case 'calendario': corpo = (<><Rect {...tr} x="3" y="4" width="18" height="18" rx="2" /><Line {...tr} x1="16" y1="2" x2="16" y2="6" /><Line {...tr} x1="8" y1="2" x2="8" y2="6" /><Line {...tr} x1="3" y1="10" x2="21" y2="10" /></>); break;
    case 'copiar': corpo = (<><Rect {...tr} x="9" y="9" width="13" height="13" rx="2" /><Path {...tr} d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>); break;
    case 'editar': corpo = (<Path {...tr} d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />); break;
    case 'alerta': corpo = (<><Path {...tr} d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><Line {...tr} x1="12" y1="9" x2="12" y2="13" /><Line {...tr} x1="12" y1="17" x2="12.01" y2="17" /></>); break;
    case 'info': corpo = (<><Circle {...tr} cx="12" cy="12" r="10" /><Line {...tr} x1="12" y1="16" x2="12" y2="12" /><Line {...tr} x1="12" y1="8" x2="12.01" y2="8" /></>); break;
    case 'mais2': corpo = (<><Line {...tr} x1="12" y1="5" x2="12" y2="19" /><Line {...tr} x1="5" y1="12" x2="19" y2="12" /></>); break;
    case 'check': corpo = (<Polyline {...tr} points="20 6 9 17 4 12" />); break;
    case 'fechar': corpo = (<><Line {...tr} x1="18" y1="6" x2="6" y2="18" /><Line {...tr} x1="6" y1="6" x2="18" y2="18" /></>); break;
    case 'raio': corpo = (<Polygon {...tr} points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />); break;
    case 'sair': corpo = (<><Path {...tr} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><Polyline {...tr} points="16 17 21 12 16 7" /><Line {...tr} x1="21" y1="12" x2="9" y2="12" /></>); break;
    case 'engrenagem': corpo = (<><Circle {...tr} cx="12" cy="12" r="3" /><Path {...tr} d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></>); break;
    case 'relogio': corpo = (<><Circle {...tr} cx="12" cy="12" r="10" /><Polyline {...tr} points="12 6 12 12 16 14" /></>); break;
    case 'ferramenta': corpo = (<Path {...tr} d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />); break;
    case 'transferir': corpo = (<><Polyline {...tr} points="17 1 21 5 17 9" /><Path {...tr} d="M3 11V9a4 4 0 0 1 4-4h14" /><Polyline {...tr} points="7 23 3 19 7 15" /><Path {...tr} d="M21 13v2a4 4 0 0 1-4 4H3" /></>); break;
    case 'predio': corpo = (<><Path {...tr} d="M3 21h18" /><Path {...tr} d="M5 21V7l8-4v18" /><Path {...tr} d="M19 21V11l-6-4" /><Line {...tr} x1="9" y1="9" x2="9" y2="9.01" /><Line {...tr} x1="9" y1="13" x2="9" y2="13.01" /><Line {...tr} x1="9" y1="17" x2="9" y2="17.01" /></>); break;
    case 'etiqueta': corpo = (<><Path {...tr} d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><Line {...tr} x1="7" y1="7" x2="7.01" y2="7" /></>); break;
    case 'hash': corpo = (<><Line {...tr} x1="4" y1="9" x2="20" y2="9" /><Line {...tr} x1="4" y1="15" x2="20" y2="15" /><Line {...tr} x1="10" y1="3" x2="8" y2="21" /><Line {...tr} x1="16" y1="3" x2="14" y2="21" /></>); break;
    case 'chip': corpo = (<><Rect {...tr} x="4" y="4" width="16" height="16" rx="2" /><Rect {...tr} x="9" y="9" width="6" height="6" /><Line {...tr} x1="9" y1="1" x2="9" y2="4" /><Line {...tr} x1="15" y1="1" x2="15" y2="4" /><Line {...tr} x1="9" y1="20" x2="9" y2="23" /><Line {...tr} x1="15" y1="20" x2="15" y2="23" /></>); break;
    case 'baixar': corpo = (<><Path {...tr} d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><Polyline {...tr} points="7 10 12 15 17 10" /><Line {...tr} x1="12" y1="15" x2="12" y2="3" /></>); break;
    case 'lixeira': corpo = (<><Polyline {...tr} points="3 6 5 6 21 6" /><Path {...tr} d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><Path {...tr} d="M10 11v6M14 11v6" /><Path {...tr} d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>); break;
    case 'lua': corpo = (<Path {...tr} d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />); break;
    case 'banco': corpo = (<><Path {...tr} d="M4 6c0-1.66 3.58-3 8-3s8 1.34 8 3-3.58 3-8 3-8-1.34-8-3z" /><Path {...tr} d="M4 6v6c0 1.66 3.58 3 8 3s8-1.34 8-3V6" /><Path {...tr} d="M4 12v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" /></>); break;
    case 'google': corpo = (<><Path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.9a5.05 5.05 0 0 1-2.19 3.31v2.75h3.54c2.07-1.91 3.25-4.72 3.25-8.09z" /><Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.54-2.75c-.98.66-2.23 1.06-3.74 1.06-2.87 0-5.3-1.94-6.17-4.55H2.18v2.84A11 11 0 0 0 12 23z" /><Path fill="#FBBC05" d="M5.83 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.65-2.84z" /><Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.65 2.84C6.7 7.32 9.13 5.38 12 5.38z" /></>); break;
  }
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24">
      {corpo}
    </Svg>
  );
}
