import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITE_SESSAO_MS, iniciarPrazoSessao, limitarPrazoSessao, sessaoVigente, tokenExpiraEm } from '../src/services/session.ts';
const agora = 1800000000000;
const token = (exp) => 'e30.' + Buffer.from(JSON.stringify({ exp, nome:'José' })).toString('base64url') + '.signature';
test('Sessão mobile, online ou offline, tem limite de 30 minutos', () => {
  assert.equal(LIMITE_SESSAO_MS, 1800000);
  const prazo=iniciarPrazoSessao(agora);
  assert.equal(prazo, agora+1800000);
  assert.equal(sessaoVigente(prazo, prazo-1),true);
  assert.equal(sessaoVigente(prazo, prazo),false);
  assert.equal(sessaoVigente(prazo, prazo+60000),false);
  assert.equal(sessaoVigente(0, agora),false);
});
test('JWT de uma versão antiga não concede uma sessão maior', () => {
  assert.equal(iniciarPrazoSessao(agora,token(agora/1000+604800)),agora+1800000);
  assert.equal(iniciarPrazoSessao(agora,token(agora/1000+900)),agora+900000);
  assert.equal(iniciarPrazoSessao(agora,token(agora/1000-1)),agora-1000);
  assert.equal(tokenExpiraEm('invalido'),null);
});
test('Reautenticação em segundo plano não reinicia o relógio do login offline', () => {
  const prazo=iniciarPrazoSessao(agora);
  assert.equal(limitarPrazoSessao(prazo,token(agora/1000+2500)),prazo);
  assert.equal(limitarPrazoSessao(prazo,token(agora/1000+1200)),agora+1200000);
  assert.equal(sessaoVigente(limitarPrazoSessao(prazo,token(agora/1000+2500)),prazo+1),false);
});
