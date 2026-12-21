// Validate the provider's identity and value before recovering or changing a payment.
export function paymentIdentityMatches(payment,q){
 return !!payment && !!q
 && typeof payment.id==='string' && payment.id.length>0
 && (!q.pagamento_id||payment.id===q.pagamento_id)
 && typeof q.referencia==='string' && q.referencia.length>0
 && payment.externalReference===q.referencia
 && Number.isSafeInteger(Number(q.valor_centavos)) && Number(q.valor_centavos)>0
 && payment.value!==null && payment.value!==undefined
 && Number.isFinite(Number(payment.value)) && Math.round(Number(payment.value)*100)===Number(q.valor_centavos);
}
export function paymentMatches(payment,q){
 return paymentIdentityMatches(payment,q)
 && typeof q.pagamento_id==='string' && q.pagamento_id.length>0
 && payment.deleted!==true && ['CONFIRMED','RECEIVED'].includes(payment.status);
}
