import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { criarEstilos, paletaClara, paletaEscura, type Estilos, type Paleta } from './tema';

export type ModoTema = 'sistema' | 'claro' | 'escuro';

type ValorTema = { modo: ModoTema; escuro: boolean; cores: Paleta; e: Estilos; definirModo: (modo: ModoTema) => void };

const estilosClaros = criarEstilos(paletaClara);
const estilosEscuros = criarEstilos(paletaEscura);

export const TemaContext = createContext<ValorTema>({ modo: 'claro', escuro: false, cores: paletaClara, e: estilosClaros, definirModo: () => undefined });

export const useTema = () => useContext(TemaContext);

function lerModoSalvo(): ModoTema {
  try {
    const salvo = Storage.getItemSync('tema');
    return salvo === 'claro' || salvo === 'escuro' || salvo === 'sistema' ? salvo : 'sistema';
  } catch {
    return 'sistema';
  }
}

/** Fornece cores e estilos do tema escolhido (claro, escuro ou automático) e guarda a preferência no aparelho. */
export function ProvedorTema({ children }: { children: React.ReactNode }) {
  const sistema = useColorScheme();
  const [modo, setModo] = useState<ModoTema>(lerModoSalvo);
  const definirModo = useCallback((novo: ModoTema) => {
    setModo(novo);
    try { Storage.setItemSync('tema', novo); } catch { /* preferência é opcional */ }
  }, []);
  const escuro = modo === 'escuro' || (modo === 'sistema' && sistema === 'dark');
  const valor = useMemo<ValorTema>(
    () => ({ modo, escuro, cores: escuro ? paletaEscura : paletaClara, e: escuro ? estilosEscuros : estilosClaros, definirModo }),
    [modo, escuro, definirModo],
  );
  return <TemaContext.Provider value={valor}>{children}</TemaContext.Provider>;
}
