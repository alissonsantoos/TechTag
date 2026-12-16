import {test} from 'node:test';
import assert from 'node:assert/strict';
import {paymentMatches} from '../src/payment-validation.js';
const q={pagamento_id:'pay_1',referencia:'ref_1',valor_centavos:2990};
const p={id:'pay_1',externalReference:'ref_1',value:29.90,status:'CONFIRMED'};
test('pagamento confirmado ou recebido',()=>{for(const status of ['CONFIRMED','RECEIVED'])assert.equal(paymentMatches({...p,status},q),true)});
for(const [key,value] of [['status','PENDING'],['status','REFUNDED'],['id','pay_2'],['externalReference','ref_2'],['value',29.89],['value',null]])test('rejeita '+key+' '+value,()=>assert.equal(paymentMatches({...p,[key]:value},q),false));
test('rejeita dados ausentes',()=>{assert.equal(paymentMatches(null,q),false);assert.equal(paymentMatches(p,null),false)});
