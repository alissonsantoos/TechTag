// Store only the bearer token and its fixed deadline in the current tab.
export const SESSION_KEY='techtag-web-session';
export const EXPIRY_KEY='techtag-web-session-expiry';
const LEGACY_REMEMBER_KEY='techtag-web-remembered-session';
const SESSION_LIMIT=30*60_000;
type Stored={token:string;expiresAt:number};
function tokenDeadline(token:string):number{
 try{
  const part=token.split('.')[1];if(!part)return Infinity;
  const data=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')));
  return Math.min(Number.isFinite(data.iat)?data.iat*1000+SESSION_LIMIT:Infinity,Number.isFinite(data.exp)?data.exp*1000:Infinity);
 }catch{return Infinity}
}
function tabRecord():Stored|null{
 try{
  const token=sessionStorage.getItem(SESSION_KEY);if(!token)return null;
  const value=sessionStorage.getItem(EXPIRY_KEY);
  const expiresAt=Math.min(value===null?Date.now()+SESSION_LIMIT:Number(value),tokenDeadline(token));
  return {token,expiresAt};
 }catch{return null}
}
function writeTab(r:Stored){try{sessionStorage.setItem(SESSION_KEY,r.token);sessionStorage.setItem(EXPIRY_KEY,String(r.expiresAt))}catch{/* Storage may be unavailable. */}}
function clearTab(){try{sessionStorage.removeItem(SESSION_KEY);sessionStorage.removeItem(EXPIRY_KEY)}catch{/* Storage is optional. */}}
function clearLegacyRemembered(){try{localStorage.removeItem(LEGACY_REMEMBER_KEY)}catch{/* Storage is optional. */}}
export function readSessionToken():string|null{
 clearLegacyRemembered();
 const tab=tabRecord();
 if(tab&&Number.isFinite(tab.expiresAt)&&tab.expiresAt>Date.now()){writeTab(tab);return tab.token}
 clearTab();return null;
}
export function sessionExpiration(token:string):number{
 const tab=tabRecord();
 return Math.min(tab?.token===token?tab.expiresAt:Date.now()+SESSION_LIMIT,tokenDeadline(token));
}
export function persistSessionToken(token:string|null){
 clearLegacyRemembered();
 if(!token){clearTab();return}
 const tab=tabRecord();
 // F5 and profile updates never extend the deadline of the existing session.
 const expiresAt=Math.min(tab?.token===token?tab.expiresAt:Date.now()+SESSION_LIMIT,tokenDeadline(token));
 writeTab({token,expiresAt});
}
