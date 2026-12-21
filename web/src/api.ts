export type Sessao = {token:string; usuario:{id:string;nome:string;email:string;papel:string}; instituicao:{id:string;nome:string;tipo:string;limite_usuarios?:number;codigo_convite?:string|null}};
export type Registro = Record<string,unknown> & {id:string};
export const base = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3333' : 'https://techtag-api.onrender.com')).replace(/\/$/,'');
export class ApiError extends Error {
 constructor(public readonly status:number,message:string){super(message);this.name='ApiError'}
}
// Share only simultaneous reads; never cache completed data or share across tokens.
const inflight=new Map<string,Promise<unknown>>();
export function api<T>(path:string,token?:string,body?:unknown,method=body===undefined?'GET':'POST'):Promise<T>{
 if(method!=='GET'||body!==undefined){inflight.clear();return request<T>(path,token,body,method)}
 const key=JSON.stringify([token??null,path]);
 const pending=inflight.get(key);if(pending)return pending as Promise<T>;
 const task=request<T>(path,token,body,method);inflight.set(key,task);
 const done=()=>{if(inflight.get(key)===task)inflight.delete(key)};
 void task.then(done,done);
 return task;
}
async function request<T>(path:string, token:string|undefined,body:unknown,method:string):Promise<T>{
 const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),70000);
 try {const r=await fetch(base+path,{method,headers:{Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal}); if(r.status===204)return undefined as T; const data=await r.json().catch(()=>undefined); if(!r.ok)throw new ApiError(r.status,r.status===404?`${data?.erro||'Rota não encontrada na API. Confira se o servidor está atualizado.'} (HTTP 404 · ${method} ${path})`:data?.erro||`Erro HTTP ${r.status}`); if(data===undefined)throw new Error('Resposta inválida do servidor.'); return data as T;} finally {clearTimeout(timer);}
}
