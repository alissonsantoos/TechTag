import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';

const root='http://127.0.0.1:4173';
const serve=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
const data=[
  {id:'1',hostname:'NOTE-001',status:'em_uso',tipo_equipamento:'Notebook',tipo:'Proprio'},
  {id:'2',hostname:'NOTE-002',status:'em_uso',tipo_equipamento:'Notebook',tipo:'Proprio'},
  {id:'3',hostname:'PC-003',status:'estoque',tipo_equipamento:'Desktop',tipo:'Proprio'},
  {id:'4',hostname:'PC-004',status:'manutencao',tipo_equipamento:'Desktop',tipo:'Locado',empresa_locadora:'Locadora teste',patrimonio:'',serie:'SN-04'},
  {id:'5',hostname:'MON-005',status:'baixado',tipo_equipamento:'Monitor',tipo:'Proprio'}
];
const summary={manutencoes_abertas:1,licencas_alerta:2,garantias_alerta:3,termos_pendentes:1,atrasados:2,aquisicoes_centavos:'245000',manutencao_centavos:'18000',localizacoes:[{localizacao:'Laboratório 01',total:3},{localizacao:'Administração',total:2}]};
try{
 for(let i=0;i<50;i++){try{if((await fetch(root)).ok)break}catch{}if(i===49)throw Error('Preview não iniciou');await delay(100)}
 await mkdir('test-output',{recursive:true});
 browser=await chromium.launch({headless:true});
 async function login(role,rows,contracts,width=1440,owner=false){
  const page=await browser.newPage({viewport:{width,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const state={logins:0,checks:0,authStatus:200,subscriptionStatus:200,paths:[],delayEquipment:0,invoice:null,paymentConfigured:true,plan:'professional',active:true,planExpiry:null,paymentOutcome:'release',terms:null,acceptances:[]};
  const profile={usuario:{id:role,nome:'Usuário de teste',email:'ci@example.com',papel:role},instituicao:{id:'demo',nome:'Instituição de teste',tipo:'profissional'}};
  const inventory=rows.map(r=>({...r,resultado:null,conferido_em:null,observacoes:null}));
  await page.route('**/api/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   state.paths.push(path);
   if(path==='/api/equipamentos'&&state.delayEquipment)await delay(state.delayEquipment);
   let body=[],status=200;
   if(path==='/api/auth/login'){state.logins++;assert.equal(route.request().postDataJSON().sessao,'web');body={token:'simulado',...profile}}
   else if(path==='/api/auth/me'){state.checks++;assert.equal(route.request().headers().authorization,'Bearer simulado');status=state.authStatus;body=status===200?profile:{erro:status===401?'Sessão inválida':'Servidor indisponível'}}
   else if(path==='/api/saas/assinatura'){status=state.subscriptionStatus;body=status===200?{ativa:state.active,assinatura:{codigo:state.plan,nome:state.plan==='enterprise'?'Enterprise':'Professional',status:'ativa',contratos:contracts,documentos:contracts,limite_equipamentos:state.plan==='enterprise'?3000:500,limite_usuarios:state.plan==='enterprise'?15:4,expira_em:state.planExpiry},uso:{equipamentos:rows.length,usuarios:1}}:{erro:status===401?'Token expirado':'Servidor indisponível'}}
   else if(path==='/api/saas/planos')body=[{codigo:'professional',nome:'Professional',preco_centavos:7990,limite_equipamentos:500,limite_usuarios:4,contratos:true,documentos:true,equipe:true},{codigo:'enterprise',nome:'Enterprise',preco_centavos:19990,limite_equipamentos:3000,limite_usuarios:15,contratos:true,documentos:true,equipe:true}];
   else if(path==='/api/saas/pagamentos')body=[];
   else if(path==='/api/saas/checkout/status')body={ambiente:'sandbox',configurado:state.paymentConfigured,motivo:state.paymentConfigured?null:'credencial_ausente',...(state.terms?{recorrente:true,termos:state.terms}:{})};
   else if(path==='/api/saas/aceites')body={itens:state.acceptances,mais:false};
   else if(path.startsWith('/api/saas/aceites/'))body={...state.acceptances.find(a=>a.id===path.split('/').at(-1)),documento:'Texto original do aceite'};

   else if(path==='/api/saas/checkout')body=state.invoice;
   else if(path==='/api/saas/checkout/confirmar'||path==='/api/saas/checkout/cancelar'){
    if(state.paymentOutcome==='confirmed'&&path.endsWith('/confirmar')){state.plan=state.invoice?.plano_codigo||state.plan;state.active=true;state.planExpiry=new Date(Date.now()+30*86400000).toISOString();state.invoice=null;body={ativa:true}}
    else{state.invoice=null;body={ativa:false,liberada:true,mensagem:'Você já pode escolher outro plano.'}}
   }
   else if(path==='/api/platform/access')body={allowed:owner};
   else if(path==='/api/platform/financeiro'){const params=new URL(route.request().url()).searchParams;const env=params.get('ambiente'),mes=params.get('mes');body={ambiente:env,mes,configurado:env==='sandbox',ambiente_integracao:'sandbox',atualizado_em:new Date().toISOString(),indicadores:{recebido_centavos:env==='production'?2990:7990,em_aberto_centavos:7990,vencido_centavos:2990,clientes_em_dia:1,clientes_em_atraso:1,clientes_aguardando:0,clientes_revisao:0,acessos_vencidos:1,conciliacao_pendente:0,ultima_conciliacao:new Date().toISOString()},evolucao:[{mes,valor_centavos:env==='production'?2990:7990}]};}
   else if(path==='/api/platform/financeiro/clientes'){const env=new URL(route.request().url()).searchParams.get('ambiente');body={itens:[{id:'company',nome:'Empresa financeira',plano_codigo:'professional',plano_nome:'Professional',plano_cobranca:'professional',assinatura_status:'ativa',expira_em:'2020-01-01T00:00:00Z',recorrencia_id:'rec',recorrencia_status:'ativa',financeiro_conciliado_em:new Date().toISOString(),gerenciavel:env==='sandbox',em_aberto_centavos:7990,vencido_centavos:2990,recebido_mes_centavos:0,ultimo_pagamento:null,proximo_vencimento:'2020-01-01',financeiro:'atraso',acesso:'vencido'}],mais:false};}
   else if(path==='/api/platform/financeiro/cobrancas'){const params=new URL(route.request().url()).searchParams;assert.equal(params.get('filtro'),'vencida');body={itens:[{pagamento_id:'pay_test',instituicao:'Empresa financeira',plano_codigo:'professional',valor_centavos:2990,vencimento:'2020-01-01',confirmado_em:null,observado_em:new Date().toISOString(),situacao:'vencida',origem:'recorrencia'}],mais:false};}
   else if(path==='/api/platform/resumo')body={instituicoes:1,usuarios:1,usuarios_ativos:1,bloqueados:0,arquivados:0,equipamentos:0,assinaturas_ativas:1,avaliacoes:0,pendentes:0,vencidas:0,planos:[{codigo:'professional',nome:'Professional',total:1}]};
   else if(path==='/api/platform/instituicoes')body=[{id:'company',nome:'Empresa',tipo:'profissional',plano_codigo:'professional',plano_nome:'Professional',status:'ativa',usuarios:1,equipamentos:0,limite_usuarios:4,limite_equipamentos:500,expira_em:null,cobranca_aberta:false}];
   else if(path==='/api/platform/instituicoes/company'||path==='/api/platform/instituicoes/company/assinatura'){assert.equal(route.request().method(),'PATCH');body={ok:true};}
   else if(path==='/api/platform/recorrencias')body=[{id:'rec',instituicao:'Empresa',ambiente:'sandbox',plano_codigo:'professional',valor_centavos:7990,status:'ativa',subscription_id:'sub_test',periodo_pago_ate:null,recebido_centavos:7990,gerenciavel:true}];
   else if(path==='/api/platform/recorrencias/rec/acao'){assert.equal(route.request().postDataJSON().acao,'verificar');body={ativa:true};}
   else if(path==='/api/platform/usuarios')body={itens:[{id:'member',nome:'Cliente teste',email:'cliente@example.invalid',papel:'membro',ativo:true,excluido_em:null,instituicao:'Empresa',plano_codigo:'professional',assinatura_status:'ativa',proprietario:false}],mais:false};
   else if(path.startsWith('/api/platform/usuarios/')){assert.equal(route.request().method(),'PATCH');assert.equal(route.request().postDataJSON().acao,'editar');body={ok:true};}
   else if(path==='/api/platform/auditoria')body=[];
   else if(path==='/api/equipamentos')body=rows;
   else if(path==='/api/equipamentos/importacao'){
    assert.equal(new URL(route.request().url()).searchParams.get('modo'),'inventario');const payload=route.request().postDataJSON();
    body=payload.map(r=>{assert.equal(r.atualizar,false);return {id:r.id,result:r.data.hostname==='PC-004'?'Já cadastrado':'Importado'}});
    assert.equal(payload[1].data.patrimonio,'N-100');
   }
   else if(path==='/api/operacoes/inventario/cadastro')body=inventory;
   else if(path==='/api/operacoes/inventario/conferir'){
     const payload=route.request().postDataJSON();const found=inventory.find(x=>x.id===payload.equipamento_id);
     assert.ok(found);assert.equal(found.tipo,'Locado');assert.equal(payload.resultado,'conferido');
     found.resultado=payload.resultado;found.conferido_em=new Date().toISOString();found.observacoes=payload.observacoes;body={id:payload.id};
   }
   else if(path==='/api/operacoes/resumo')body=summary;
   else if(path==='/api/operacoes/catalogo')body={itens:[],mais:false};
   else if(path==='/api/operacoes')body={itens:[],mais:false};
   await route.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,POST,PATCH,OPTIONS'},body:JSON.stringify(body)});
  });
  await page.goto(root);
  await page.getByLabel('E-mail',{exact:true}).fill('ci@example.com');
  await page.locator('input[type=password]').fill('senha12345');
  assert.equal(await page.getByRole('checkbox',{name:/Manter conectado/}).count(),0);
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.getByRole('heading',{name:owner?'Visão geral':'Situação dos ativos'}).waitFor();
  return {page,errors,state};
 }
 const {page,errors,state}=await login('admin',data,true);
 // Initial dashboard uses one equipment read and does not download reports that are not open.
 assert.equal(state.paths.filter(p=>p==='/api/equipamentos').length,1);
 for(const path of ['/api/responsaveis','/api/historico','/api/contratos/documentos/relatorio'])assert.ok(!state.paths.includes(path),`Requisição desnecessária: ${path}`);
 // A new deployment / browser refresh must restore the token without resubmitting credentials.
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),'simulado');
 const defaultExpiry=await page.evaluate(()=>Number(sessionStorage.getItem('techtag-web-session-expiry')));
 assert.ok(defaultExpiry-Date.now()>29*60000&&defaultExpiry-Date.now()<=30*60000);assert.equal(await page.evaluate(()=>localStorage.getItem('techtag-web-remembered-session')),null);
 await page.reload();
 await page.getByRole('heading',{name:'Situação dos ativos'}).waitFor();
 assert.equal(state.logins,1);
 assert.equal(state.checks,1);
 assert.equal(await page.evaluate(()=>Number(sessionStorage.getItem('techtag-web-session-expiry'))),defaultExpiry);
 assert.equal(await page.getByRole('heading',{name:'Bem-vindo de volta'}).count(),0);
 // A temporary API failure must preserve the token and offer a retry.
 state.authStatus=503;
 await page.reload();
 await page.getByRole('heading',{name:'Não foi possível conectar'}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),'simulado');
 state.authStatus=200;
 await page.getByRole('button',{name:'Tentar novamente'}).click();
 await page.getByRole('heading',{name:'Situação dos ativos'}).waitFor();
 assert.equal(state.logins,1);
 await page.getByRole('heading',{name:'Ativos por categoria'}).waitFor();
 await page.locator('.chart-category-list').getByText('Notebook',{exact:true}).waitFor();
 assert.match(await page.locator('.chart-donut-center').innerText(),/5/);
 assert.match(await page.locator('.chart-legend').innerText(),/Baixados\s+1\s+20%/);
 assert.match(await page.locator('.chart-category-list').innerText(),/Notebook\s+2/);
 assert.equal(await page.getByText('Onde deseja trabalhar?').count(),0);
 assert.equal(await page.getByRole('heading',{name:'Indicadores operacionais'}).count(),0);
 await page.screenshot({path:'test-output/dashboard.png',fullPage:true});
 await page.getByRole('button',{name:'Gestão operacional',exact:true}).click();
 await page.getByRole('heading',{name:'Ativos e patrimônio'}).waitFor();
 // Reopening a module must never render the dashboard or a checkout/login intermediate.
 await page.addInitScript(()=>{window.techTagUnexpected=[];new MutationObserver(()=>{for(const el of document.querySelectorAll('h1,h2'))if(/^(Visão geral|Bem-vindo de volta|Acesso restrito)$/.test(el.textContent||''))window.techTagUnexpected.push(el.textContent)}).observe(document,{subtree:true,childList:true})});
 await page.reload();
 await page.getByRole('heading',{name:'Ativos e patrimônio'}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.techTagUnexpected),[]);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('techtag-web-page')),'operacoes');
 assert.equal(await page.getByRole('heading',{name:'Indicadores operacionais'}).count(),0);
 await page.getByRole('searchbox',{name:'Buscar módulo'}).fill('licencas');
 await page.getByRole('button',{name:'Licenças de software',exact:true}).waitFor();
 assert.equal(await page.locator('.op-module-view').getByRole('button',{name:'Equipamentos',exact:true}).count(),0);
 await page.getByRole('button',{name:'Limpar busca de módulos'}).click();
 await page.locator('.op-module-view').getByRole('button',{name:'Equipamentos',exact:true}).waitFor();
 await page.screenshot({path:'test-output/gestao.png',fullPage:true});
 await page.getByRole('button',{name:'Indicadores',exact:true}).click();
 await page.getByText('Prazos em atraso',{exact:true}).waitFor();
 await page.reload();
 await page.getByText('Prazos em atraso',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.techTagUnexpected),[]);
 assert.equal(await page.getByRole('heading',{name:'Contratos e documentos'}).count(),0);
 assert.match(await page.locator('.op-costs').innerText(),/2\.450,00/);
 assert.match(await page.locator('.op-priority').innerText(),/Prazos em atraso[\s\S]*2/);
 assert.equal(await page.locator('.op-demand').count(),4);
 assert.match(await page.locator('.op-location-list').innerText(),/Laboratório 01/);
 await page.screenshot({path:'test-output/indicadores.png',fullPage:true});
 await page.getByRole('button',{name:'Abrir módulo: Manutenções abertas'}).click();
 await page.getByText('Ainda não há registros',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Novo registro',exact:true}).click();
 await page.getByRole('form',{name:'Novo registro'}).waitFor();
 assert.ok(await page.getByLabel('Título',{exact:true}).isVisible());
 await page.screenshot({path:'test-output/manutencao.png',fullPage:true});
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'← Gestão operacional'}).click();
 await page.getByRole('button',{name:/Conferência de inventário/}).click();
 await page.getByRole('heading',{name:'Inventário de equipamentos'}).waitFor();
 await page.getByText('5 de 5 equipamentos',{exact:true}).waitFor();
 await page.reload();
 await page.getByRole('heading',{name:'Inventário de equipamentos'}).waitFor();
 await page.getByText('5 de 5 equipamentos',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.techTagUnexpected),[]);
 assert.ok(await page.getByRole('row').filter({hasText:'PC-004'}).getByText('Locado',{exact:true}).isVisible());
 await page.getByLabel('Filtrar propriedade').selectOption('Locado');
 await page.getByText('1 de 5 equipamentos',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Conferir NOTE-001'}).count(),0);
 await page.getByRole('button',{name:'Conferir PC-004'}).click();
 await page.getByRole('form',{name:'Registrar conferência'}).waitFor();
 await page.getByRole('button',{name:'Registrar conferência',exact:true}).click();
 await page.getByText('Conferência registrada para PC-004.').waitFor();
 await page.getByRole('row').filter({hasText:'PC-004'}).getByText('Conferido',{exact:true}).waitFor();
 await page.screenshot({path:'test-output/inventario.png',fullPage:true});
 const csvPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Exportar CSV',exact:true}).click();
 assert.equal((await csvPromise).suggestedFilename(),'TechTag-inventario.csv');
 const excelPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Exportar Excel',exact:true}).click();
 assert.equal((await excelPromise).suggestedFilename(),'TechTag-inventario.xlsx');
 await page.getByRole('button',{name:'Importar equipamentos',exact:true}).click();
 await page.getByLabel('Arquivos de equipamentos').setInputFiles({name:'inventario.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{hostname:'PC-004'},{hostname:'NOVO',tipo:'Proprio',tipo_equipamento:'Desktop',patrimonio:'N-100'}]))});
 await page.getByRole('button',{name:'Processar 2 registros'}).click();
 await page.getByText('2 registros · 1 cadastrados · 1 já cadastrados · 0 pendentes · 0 para revisar',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Fechar',exact:true}).last().click();
 await page.getByRole('button',{name:'Histórico de conferências'}).click();
 await page.getByRole('heading',{name:'Registros de conferência'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Novo registro',exact:true}).count(),0);
 // Logout removes the token, including across refresh.
 await page.getByRole('button',{name:'Sair',exact:true}).click();
 await page.getByRole('dialog',{name:'Confirmar ação'}).getByRole('button',{name:'Confirmar',exact:true}).click();
 await page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),null);
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('techtag-web-page')),null);
 await page.reload();
 await page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 assert.deepEqual(errors,[]);
 await page.close();
 // An orphan without an invoice URL can be reconciled and no longer blocks plan selection.
 const checkout=await login('admin',data,true);
 checkout.state.invoice={url:null,plano_codigo:'enterprise'};
 checkout.state.paymentConfigured=false;
 await checkout.page.getByRole('button',{name:'Minha assinatura',exact:true}).click();
 await checkout.page.getByRole('heading',{name:'Contratação pendente — Enterprise'}).waitFor();
 const enterprise=checkout.page.locator('.plan-card').filter({has:checkout.page.getByRole('heading',{name:'Enterprise',exact:true})}).getByRole('button');
 await checkout.page.getByText('Pagamentos temporariamente indisponíveis',{exact:true}).waitFor();
 assert.ok(await enterprise.isDisabled());
 assert.ok(await checkout.page.getByRole('button',{name:'Verificar pagamento'}).isDisabled());
 assert.ok(await checkout.page.getByRole('button',{name:'Cancelar contratação pendente'}).isDisabled());
 assert.ok(!checkout.state.paths.includes('/api/saas/checkout/confirmar'));
 await checkout.page.screenshot({path:'test-output/assinatura-indisponivel.png',fullPage:true});
 checkout.state.paymentConfigured=true;
 await checkout.page.getByRole('button',{name:'Atualizar disponibilidade'}).click();
 await checkout.page.getByText('Pagamento de teste configurado',{exact:true}).waitFor();
 assert.ok(await checkout.page.getByRole('button',{name:'Verificar pagamento'}).isEnabled());
 await checkout.page.getByRole('button',{name:'Verificar pagamento'}).click();
 await checkout.page.getByText('Você já pode escolher outro plano.',{exact:true}).waitFor();
 await enterprise.click();
 await checkout.page.getByRole('heading',{name:'Confirmar Enterprise'}).waitFor();
 assert.ok(await checkout.page.getByRole('button',{name:'Continuar para pagamento'}).isDisabled());
 await checkout.page.getByLabel('CPF/CNPJ de teste').fill('00000000000');
 assert.ok(await checkout.page.getByRole('button',{name:'Continuar para pagamento'}).isEnabled());
 await checkout.page.screenshot({path:'test-output/assinatura-confirmacao.png',fullPage:true});
 assert.deepEqual(checkout.errors,[]);
 await checkout.page.close();
 // Recurring checkout requires the current version and permits downloading the immutable receipt.
 const terms=await login('admin',data,true);
 terms.state.terms={versao:'2026-12-31-v2',hash:'hash-test',texto:'Termos completos de teste'};
 terms.state.acceptances=[{id:'aceite-test',instituicao_id:'demo',usuario_id:'admin',ambiente:'sandbox',plano_codigo:'professional',valor_centavos:7990,versao:'v1',documento_hash:'anterior',aceito_em:'2026-12-01T12:00:00Z'}];
 await terms.page.getByRole('button',{name:'Minha assinatura',exact:true}).click();
 await terms.page.getByText('Recorrência de teste disponível',{exact:true}).waitFor();
 await terms.page.locator('.plan-card').filter({has:terms.page.getByRole('heading',{name:'Enterprise',exact:true})}).getByRole('button').click();
 await terms.page.getByLabel('CPF/CNPJ de teste').fill('00000000000');
 const continueButton=terms.page.getByRole('button',{name:'Continuar para pagamento'});
 assert.ok(await continueButton.isDisabled());
 await terms.page.getByText('Ler os termos completos',{exact:true}).click();
 await terms.page.getByText('Termos completos de teste',{exact:true}).waitFor();
 const downloadTerms=terms.page.waitForEvent('download');
 await terms.page.getByRole('button',{name:'Baixar termos',exact:true}).click();
 assert.equal((await downloadTerms).suggestedFilename(),'TechTag-Termos-2026-12-31-v2.txt');
 await terms.page.getByRole('checkbox',{name:/Li e aceito os Termos/}).check();
 assert.ok(await continueButton.isEnabled());
 terms.state.terms={...terms.state.terms,hash:'hash-new'};
 await terms.page.getByRole('button',{name:'Atualizar disponibilidade'}).click();
 await terms.page.getByRole('button',{name:'Atualizar disponibilidade'}).waitFor();
 await terms.page.waitForFunction(()=>!document.querySelector('.billing-terms-accept input').checked);
 assert.ok(await continueButton.isDisabled());
 const downloadReceipt=terms.page.waitForEvent('download');
 await terms.page.getByRole('button',{name:'Baixar aceite',exact:true}).click();
 assert.equal((await downloadReceipt).suggestedFilename(),'TechTag-Aceite-aceite-test.txt');
 assert.deepEqual(terms.errors,[]);
 await terms.page.close();
 // A remembered session from the prior release must not restore an indefinite login.
 const remembered=await login('admin',data,true);
 await remembered.page.evaluate(()=>{localStorage.setItem('techtag-web-remembered-session',JSON.stringify({token:'simulado',expiresAt:Date.now()+7*86400000}));sessionStorage.clear()});
 await remembered.page.reload();
 await remembered.page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 assert.equal(await remembered.page.evaluate(()=>localStorage.getItem('techtag-web-remembered-session')),null);
 assert.equal(remembered.state.logins,1);
 await remembered.page.close();
 // Old long-lived JWTs cannot restore a Web session older than thirty minutes.
 const legacy=await login('admin',data,true);
 await legacy.page.evaluate(()=>{
  const iat=Math.floor(Date.now()/1000)-31*60;
  sessionStorage.setItem('techtag-web-session','e30.'+btoa(JSON.stringify({iat,exp:iat+7*86400}))+'.signature');
  sessionStorage.setItem('techtag-web-session-expiry',String(Date.now()+7*86400000));
 });
 await legacy.page.reload();
 await legacy.page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 assert.equal(await legacy.page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),null);
 await legacy.page.close();
 // Expiring locally does not ask the API for a fresh session or leave protected content visible.
 const timed=await login('admin',data,true);
 await timed.page.evaluate(()=>sessionStorage.setItem('techtag-web-session-expiry',String(Date.now()-1000)));
 await timed.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await timed.page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 await timed.page.getByText('Sua sessão expirou pelo tempo de acesso. Entre novamente.').waitFor();
 assert.equal(await timed.page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),null);
 await timed.page.close();
 // Automatic polling reconciles a real pending attempt in the mock without creating or cancelling a charge.
 const automatic=await login('admin',data,true);
 automatic.state.invoice={url:'https://sandbox.asaas.com/i/test',plano_codigo:'enterprise'};
 automatic.state.paymentOutcome='confirmed';
 await automatic.page.clock.install();
 await automatic.page.getByRole('button',{name:'Minha assinatura',exact:true}).click();
 await automatic.page.getByRole('heading',{name:'Contratação pendente — Enterprise'}).waitFor();
 await automatic.page.clock.fastForward(26000);
 await automatic.page.locator('.plan-card.current-plan').getByRole('heading',{name:'Enterprise',exact:true}).waitFor();
 assert.equal(automatic.state.paths.filter(p=>p==='/api/saas/checkout/confirmar').length,1);
 assert.ok(!automatic.state.paths.includes('/api/saas/checkout/cancelar'));
 assert.deepEqual(automatic.errors,[]);
 await automatic.page.close();
 // Expired plans retain access to billing (not to equipment), including renewing the same plan.
 const renewal=await login('admin',data,true);
 renewal.state.active=false;renewal.state.planExpiry='2020-01-01T00:00:00Z';
 await renewal.page.reload();
 await renewal.page.getByRole('heading',{name:'Regularize sua assinatura'}).waitFor();
 await renewal.page.getByRole('button',{name:'Renovar plano',exact:true}).waitFor();
 assert.ok(await renewal.page.getByRole('button',{name:'Renovar plano',exact:true}).isEnabled());
 await renewal.page.close();
 // An actually invalid session must be rejected by the API.
 const expired=await login('admin',data,true);
 expired.state.authStatus=401;
 await expired.page.reload();
 await expired.page.getByRole('heading',{name:'Bem-vindo de volta'}).waitFor();
 await expired.page.getByText('Sua sessão expirou ou foi encerrada. Entre novamente.').waitFor();
 assert.equal(await expired.page.evaluate(()=>sessionStorage.getItem('techtag-web-session')),null);
 await expired.page.close();
 const mobileAdmin=await login('admin',data,false,390);
 await mobileAdmin.page.getByRole('button',{name:'Abrir menu'}).click();
 await mobileAdmin.page.getByRole('button',{name:'Gestão operacional',exact:true}).click();
 await mobileAdmin.page.getByRole('heading',{name:'Ativos e patrimônio'}).waitFor();
 await mobileAdmin.page.getByRole('button',{name:'Conferência de inventário',exact:true}).waitFor();
 assert.ok(await mobileAdmin.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Módulos: sem rolagem horizontal em 390px');
 const twoCols=await mobileAdmin.page.locator('.op-group-v2 .op-links').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 assert.equal(twoCols,2);
 await mobileAdmin.page.screenshot({path:'test-output/modulos-mobile.png',fullPage:true});
 await mobileAdmin.page.getByRole('button',{name:'Indicadores',exact:true}).click();
 await mobileAdmin.page.getByText('Prazos em atraso',{exact:true}).waitFor();
 assert.ok(await mobileAdmin.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Indicadores: sem rolagem horizontal em 390px');
 await mobileAdmin.page.screenshot({path:'test-output/indicadores-mobile.png',fullPage:true});
 await mobileAdmin.page.getByRole('button',{name:'Alternar tema'}).click();
 assert.equal(await mobileAdmin.page.locator('html').getAttribute('data-theme'),'dark');
 await mobileAdmin.page.setViewportSize({width:320,height:850});
 const overflow=await mobileAdmin.page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:window.innerWidth,elements:[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>window.innerWidth+1&&getComputedStyle(el).position!=='fixed').slice(0,10).map(el=>({tag:el.tagName,class:el.className?.baseVal||el.className,right:el.getBoundingClientRect().right}))}));
 assert.ok(overflow.width<=overflow.viewport+1,'Indicadores em 320px com tema escuro: '+JSON.stringify(overflow));
 await mobileAdmin.page.screenshot({path:'test-output/indicadores-mobile-dark.png',fullPage:true});
 await mobileAdmin.page.getByRole('button',{name:'Módulos',exact:true}).click();
 assert.ok(await mobileAdmin.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Módulos em 320px com tema escuro');
 assert.deepEqual(mobileAdmin.errors,[]);
 await mobileAdmin.page.close();
 const member=await login('membro',[],false,390);
 await member.page.getByText('Nenhum equipamento cadastrado.',{exact:true}).waitFor();
 await member.page.getByRole('button',{name:'Abrir menu'}).click();
 await member.page.getByRole('button',{name:'Gestão operacional',exact:true}).click();
 await member.page.getByRole('heading',{name:'Ativos e patrimônio'}).waitFor();
 assert.equal(await member.page.getByRole('button',{name:'Indicadores',exact:true}).count(),0);
 assert.match(await member.page.locator('.op-link-locked').innerText(),/Não incluído no plano atual/);
 assert.ok(await member.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'A página de gestão deve caber na largura móvel');
 await member.page.screenshot({path:'test-output/gestao-mobile.png',fullPage:true});
 assert.deepEqual(member.errors,[]);
 await member.page.close();
 const owner=await login('admin',[],true,390,true);
 await owner.page.getByText('Distribuição dos planos',{exact:true}).waitFor();
 assert.ok(await owner.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Usuários',exact:true}).click();
 await owner.page.getByText('Cliente teste',{exact:true}).waitFor();
 assert.ok(!owner.state.paths.includes('/api/saas/assinatura'),'Owner não depende de assinatura');
 assert.ok(!owner.state.paths.includes('/api/equipamentos'),'Owner não carrega dados de cliente');
 await owner.page.getByRole('button',{name:'Editar',exact:true}).click();
 await owner.page.getByLabel('Nome',{exact:true}).fill('Cliente editado');
 await owner.page.getByRole('button',{name:'Salvar usuário'}).click();
 await owner.page.getByText('Alteração registrada com sucesso.').waitFor();
 await owner.page.reload();await owner.page.getByRole('heading',{name:'Usuários',exact:true}).waitFor();
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Instituições',exact:true}).click();
 await owner.page.getByRole('button',{name:'Editar',exact:true}).click();
 await owner.page.getByLabel('Nome da instituição',{exact:true}).fill('Empresa atualizada');
 await owner.page.getByRole('button',{name:'Salvar instituição'}).click();
 await owner.page.getByText('Instituição atualizada.').waitFor();
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Assinaturas',exact:true}).click();
 await owner.page.getByRole('button',{name:'Editar',exact:true}).click();
 await owner.page.getByLabel('Plano',{exact:true}).selectOption('enterprise');
 await owner.page.getByRole('button',{name:'Salvar assinatura'}).click();
 await owner.page.getByText('Assinatura atualizada.').waitFor();
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Financeiro e aceites',exact:true}).click();
 await owner.page.getByRole('button',{name:'Verificar',exact:true}).click();
 await owner.page.getByText('Pagamento confirmado; consulte a validade atual.').waitFor();
 await owner.page.getByRole('button',{name:'Alternar tema'}).click();
 assert.equal(await owner.page.locator('html').getAttribute('data-theme'),'dark');
 assert.ok(await owner.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Painel financeiro',exact:true}).click();
 await owner.page.getByText('Empresa financeira',{exact:true}).waitFor();
 await owner.page.getByRole('heading',{name:'Recebimentos confirmados'}).waitFor();
 assert.ok(await owner.page.getByRole('button',{name:'Verificar Asaas'}).isDisabled());
 await owner.page.getByRole('button',{name:'Sandbox',exact:true}).click();
 await owner.page.getByText('Simulação · sem dinheiro real',{exact:true}).waitFor();
 await owner.page.getByRole('button',{name:'Verificar Asaas'}).click();
 await owner.page.getByText('Consulta concluída. Confira a situação atualizada.').waitFor();
 await owner.page.locator('.finance-stats article').filter({hasText:'Em atraso'}).getByRole('button',{name:'Consultar'}).click();
 await owner.page.getByText('Empresa financeira',{exact:true}).waitFor();
 assert.equal(await owner.page.getByRole('button',{name:'Extrato de cobranças'}).getAttribute('aria-pressed'),'true');
 const financeCsv=owner.page.waitForEvent('download');await owner.page.getByRole('button',{name:'CSV da página'}).click();assert.match((await financeCsv).suggestedFilename(),/TechTag-Financeiro-sandbox-/);
 assert.ok(await owner.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Financeiro mobile sem rolagem horizontal');
 await owner.page.screenshot({path:'test-output/financeiro-mobile-dark.png',fullPage:true});
 await owner.page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await owner.page.getByRole('button',{name:'Auditoria',exact:true}).click();
 await owner.page.getByRole('heading',{name:'Auditoria administrativa'}).waitFor();
 assert.deepEqual(owner.errors,[]);await owner.page.close();
 console.log('Web UI validada: gráficos, indicadores separados, navegação, formulário, permissões e largura móvel.');
}finally{if(browser)await browser.close();serve.kill()}
