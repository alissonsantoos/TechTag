import {test} from 'node:test';
import assert from 'node:assert/strict';
import {acessoAtivo} from '../src/saas.js';
test('assinatura ativa sem vencimento',()=>assert.equal(acessoAtivo({status:'ativa',expira_em:null},100),true));
test('avaliação vigente',()=>assert.equal(acessoAtivo({status:'avaliacao',expira_em:new Date(200)},100),true));
test('vencimento inclusivo',()=>assert.equal(acessoAtivo({status:'avaliacao',expira_em:new Date(100)},100),false));
test('suspensa, cancelada e ausente',()=>{for(const a of [null,{status:'suspensa'},{status:'cancelada'}])assert.equal(acessoAtivo(a,100),false)});
