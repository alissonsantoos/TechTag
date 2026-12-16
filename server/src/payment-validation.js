export function paymentMatches(payment,q){
 return !!payment && !!q && ['CONFIRMED','RECEIVED'].includes(payment.status)
 && typeof q.pagamento_id==='string' && q.pagamento_id.length>0
 && typeof q.referencia==='string' && q.referencia.length>0
 && payment.id===q.pagamento_id && payment.externalReference===q.referencia
 && Number.isSafeInteger(Number(q.valor_centavos)) && Number(q.valor_centavos)>0
 && Number.isFinite(Number(payment.value)) && Math.round(Number(payment.value)*100)===Number(q.valor_centavos);
}
