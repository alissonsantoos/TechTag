// Only bearer tokens are stored; never persist passwords or user records.
export const SESSION_KEY='techtag-web-session';
export const EXPIRY_KEY='techtag-web-session-expiry';
export const REMEMBER_KEY='techtag-web-remembered-session';
const EIGHT_HOURS=8*60*60_000,SEVEN_DAYS=7*24*60*60_000;
type Stored={token:string;expiresAt:number};
function tokenExpiry(token:string):number|null{
 try{const part=token.split('.')[1];if(!part)return null;const data=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')));return Number.isFinite(data.exp)?data.exp*1000:null}catch{return null}
}
function tabRecord():Stored|null{
 try{const token=sessionStorage.getItem(SESSION_KEY);if(!token)return null;const value=sessionStorage.getItem(EXPIRY_KEY);const expiresAt=value===null?Math.min(Date.now()+EIGHT_HOURS,tokenExpiry(token)??Infinity):Number(value);return {token,expiresAt}}catch{return null}
}
function rememberedRecord():Stored|null{
 try{const raw=localStorage.getItem(REMEMBER_KEY);if(!raw)return null;const data=JSON.parse(raw);return typeof data.token==='string'&&Number.isFinite(data.expiresAt)?data:null}catch{return null}
}
function valid(record:Stored|null):boolean{return !!record&&Number.isFinite(record.expiresAt)&&record.expiresAt>Date.now()&&(tokenExpiry(record.token)??Infinity)>Date.now()}
function writeTab(r:Stored){try{sessionStorage.setItem(SESSION_KEY,r.token);sessionStorage.setItem(EXPIRY_KEY,String(r.expiresAt))}catch{/* Storage may be unavailable. */}}
function clearTab(){try{sessionStorage.removeItem(SESSION_KEY);sessionStorage.removeItem(EXPIRY_KEY)}catch{/* Storage is optional. */}}
function clearRemembered(token?:string|null){try{if(!token||rememberedRecord()?.token===token)localStorage.removeItem(REMEMBER_KEY)}catch{/* Storage is optional. */}}
export function readSessionToken():string|null{
 const tab=tabRecord(),remembered=rememberedRecord();
 if(tab&&valid(tab)){writeTab(tab);return tab.token}
 if(tab){clearTab();clearRemembered(tab.token);return null}
 if(remembered&&valid(remembered)){writeTab(remembered);return remembered.token}
 if(remembered)clearRemembered(remembered.token);
 return null;
}
export function sessionExpiration(token:string):number{
 const tab=tabRecord(),remembered=rememberedRecord();
 const local=tab?.token===token?tab.expiresAt:remembered?.token===token?remembered.expiresAt:Date.now()+EIGHT_HOURS;
 return Math.min(local,tokenExpiry(token)??Infinity);
}
export function persistSessionToken(token:string|null,remember?:boolean,previous?:string|null){
 if(!token){clearTab();clearRemembered(previous);return}
 const tab=tabRecord(),saved=rememberedRecord();
 // Restoring a token or updating the profile must never extend its original deadline.
 const existing=tab?.token===token?tab:saved?.token===token?saved:null;
 const record={token,expiresAt:existing?Math.min(existing.expiresAt,tokenExpiry(token)??Infinity):Math.min(Date.now()+(remember?SEVEN_DAYS:EIGHT_HOURS),tokenExpiry(token)??Infinity)};
 writeTab(record);
 try{if(remember===true)localStorage.setItem(REMEMBER_KEY,JSON.stringify(record));else if(remember===false||previous&&previous!==token)clearRemembered(previous)}catch{/* Use tab persistence if permanent storage is unavailable. */}
}
