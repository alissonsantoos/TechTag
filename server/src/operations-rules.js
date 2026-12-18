// ISO dates are validated without relying on locale or JavaScript's date normalization.
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.slice(0,4)==='0000') return false;
  const d = new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===value;
}
export function remainingValue(acquisition, cost, life, residual, asOf) {
  if (![cost,life,residual].every(Number.isSafeInteger) || life<1 || cost<0 || residual<0 || residual>cost || !validDate(acquisition) || !validDate(asOf)) return null;
  const a=new Date(acquisition+'T00:00:00Z'), b=new Date(asOf+'T00:00:00Z');
  let months=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth();
  if(b.getUTCDate()<a.getUTCDate()) months--;
  return Math.round(cost-(cost-residual)*Math.min(life,Math.max(0,months))/life);
}
export function canTransition(category,state,action,isAdmin,isRecipient) {
  if (state!=='aberto') return false;
  if (category==='termo') return action==='aceitar' ? isRecipient : action==='arquivar'&&isAdmin;
  return isAdmin && (action==='arquivar'||(action==='concluir'&&['manutencao','aditivo','inventario'].includes(category)));
}
