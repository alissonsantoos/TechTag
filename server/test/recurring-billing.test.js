import {test} from 'node:test';
import assert from 'node:assert/strict';
import {billingConfig,billingDocument,monthEnd,subscriptionMatches,paymentMatchesRecurring} from '../src/billing-policy.js';
test('real billing is fail closed, sandbox cannot supply real credentials, exact reviewed document required',()=>{
 const sandbox={ASAAS_BILLING_MODE:'sandbox',ASAAS_SANDBOX_ENABLED:'true',ASAAS_API_KEY:'fake_sandbox_key',ASAAS_WEBHOOK_TOKEN:'s'.repeat(32)};
 assert.equal(billingConfig({}).configured,false);
 assert.equal(billingConfig(sandbox).configured,true);
 const production={...sandbox,ASAAS_BILLING_MODE:'production',ASAAS_PRODUCTION_ENABLED:'true',ASAAS_PRODUCTION_API_KEY:'fake_production_key',ASAAS_PRODUCTION_WEBHOOK_TOKEN:'p'.repeat(32),TECHTAG_LEGAL_PROVIDER:'Empresa teste',TECHTAG_SUPPORT_EMAIL:'test@example.invalid'};
 assert.equal(billingConfig(production).configured,false);
 production.TECHTAG_TERMS_APPROVED_HASH=billingDocument(production).hash;
 assert.equal(billingConfig(production).configured,true);
 assert.equal(billingConfig({...production,ASAAS_PRODUCTION_API_KEY:sandbox.ASAAS_API_KEY}).configured,false);
 assert.equal(billingConfig({...production,ASAAS_PRODUCTION_API_KEY:'$aact_hmlg_mock'}).configured,false);
 assert.equal(billingConfig({...production,ASAAS_PRODUCTION_WEBHOOK_TOKEN:sandbox.ASAAS_WEBHOOK_TOKEN}).configured,false);
 assert.equal(billingConfig({...production,TECHTAG_LEGAL_PROVIDER:'Outro'}).configured,false);
 assert.equal(billingConfig({...production,ASAAS_PRODUCTION_ENABLED:'false'}).configured,false);
 assert.notEqual(billingDocument(production).hash,billingDocument(sandbox).hash);
});
test('calendar billing period and provider identity',()=>{
 assert.equal(monthEnd('2026-01-31'),'2026-02-28T03:00:00.000Z');
 assert.equal(monthEnd('2028-01-31'),'2028-02-29T03:00:00.000Z');
 assert.equal(monthEnd('2026-02-30'),null);
 const q={id:'ref',customer_id:'cus_test',subscription_id:'sub_test',valor_centavos:2990,primeiro_vencimento:'2026-01-01'};
 const sub={id:'sub_test',customer:'cus_test',cycle:'MONTHLY',externalReference:'ref',billingType:'PIX',value:29.9};
 assert.equal(subscriptionMatches(sub,q),true);for(const change of [{customer:'cus_wrong'},{value:0.01},{externalReference:'bad'},{cycle:'YEARLY'},{id:'sub_wrong'},{billingType:'BOLETO'}])assert.equal(subscriptionMatches({...sub,...change},q),false);
 const payment={id:'pay_test',subscription:'sub_test',customer:'cus_test',value:29.9,billingType:'PIX',dueDate:'2026-01-01'};
 assert.equal(paymentMatchesRecurring(payment,q),true);for(const change of [{subscription:'sub_wrong'},{customer:'cus_wrong'},{value:1},{dueDate:'2025-12-31'},{dueDate:'2026-02-30'},{billingType:'CREDIT_CARD'}])assert.equal(paymentMatchesRecurring({...payment,...change},q),false);
});
