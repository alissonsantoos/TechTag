import {useEffect,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {requisicaoApi,TEMPO_LONGO_MS} from '../services/api';
import {useTema} from '../styles/TemaContext';
import {Botao} from './ui';
type Item={id:string;recurso:string;hostname?:string;numero?:string;nome?:string;excluido_em:string;excluido_por?:string};
export function LixeiraMobile({aoRestaurar}:{aoRestaurar:()=>Promise<void>}){
 const {e}=useTema();const [rows,setRows]=useState<Item[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function load(){setBusy(true);setError('');try{setRows(await requisicaoApi<Item[]>('/api/lixeira',{},TEMPO_LONGO_MS))}catch(e){setError(e instanceof Error?e.message:'Falha ao carregar')}finally{setBusy(false)}}
 useEffect(()=>{void load()},[]);
 function restore(item:Item){Alert.alert('Restaurar registro','Deseja restaurar este registro?',[{text:'Cancelar',style:'cancel'},{text:'Restaurar',onPress:()=>{void (async()=>{setBusy(true);try{await requisicaoApi('/api/lixeira/'+encodeURIComponent(item.recurso)+'/'+encodeURIComponent(item.id)+'/restaurar',{method:'POST'});await aoRestaurar();await load()}catch(e){setError(e instanceof Error?e.message:'Falha ao restaurar')}finally{setBusy(false)}})()}}])}
 return <View><Text style={e.ajuda}>Registros excluídos no servidor. É necessária conexão com a internet.</Text>{error?<Text style={e.ajuda}>{error}</Text>:null}<Botao texto={busy?'Aguarde…':'Atualizar'} aoPressionar={()=>{if(!busy)void load()}}/>{!busy&&!error&&!rows.length?<Text style={e.ajuda}>Lixeira vazia.</Text>:null}{rows.map(item=><View key={item.recurso+item.id} style={e.cartao}><Text style={e.linhaTitulo}>{item.hostname||item.numero||item.nome||'Registro'}</Text><Text style={e.ajuda}>{item.recurso} · {new Date(item.excluido_em).toLocaleString('pt-BR')}</Text><Botao texto="Restaurar" aoPressionar={()=>{if(!busy)restore(item)}}/></View>)}</View>
}
