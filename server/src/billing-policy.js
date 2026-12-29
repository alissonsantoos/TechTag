import {createHash} from 'node:crypto';

// The exact displayed text is archived with every acceptance. Changing it requires a new version
// and production approval; approval is tied to the content hash, not just the version label.
export const policyVersion='2026-12-29-v1';
export const policyText=[
 'TechTag — condições comerciais e aviso de tratamento de dados',
 'O TechTag disponibiliza gestão de ativos de TI conforme os recursos e limites do plano escolhido. O administrador declara ter autorização para contratar em nome da instituição.',
 'O plano gratuito não gera cobrança. O plano pago gera uma cobrança mensal por Pix no Asaas pelo valor exibido nesta contratação. Pix comum exige pagamento a cada vencimento; não há débito automático. O acesso pago é liberado somente após confirmação do pagamento pelo Asaas e termina ao final do período pago se não houver renovação.',
 'O administrador pode cancelar a geração de novas cobranças na área Minha assinatura. O cancelamento não apaga pagamentos confirmados nem extingue direitos legais a reembolso; o acesso pago permanece até o fim do período já pago, salvo estorno ou bloqueio justificado. Para trocar o plano, encerre antes a recorrência anterior.',
 'O cliente é responsável pela exatidão dos dados informados e pelo acesso autorizado de sua equipe. Não insira dados pessoais desnecessários no inventário. Os dados da conta, da instituição e do uso do sistema são tratados para disponibilizar o serviço, segurança, suporte e cumprimento de obrigações legais. Para a cobrança, nome, e-mail e CPF/CNPJ são enviados ao Asaas; o TechTag não recebe dados de cartão. Registros do aceite e de cobrança são mantidos para comprovação e atendimento de obrigações aplicáveis.',
 'Solicitações sobre privacidade, cancelamento, contestação e direitos de titulares devem ser encaminhadas ao responsável pelo TechTag pelo canal de suporte informado na contratação. Aplicam-se os direitos previstos na legislação brasileira, inclusive aqueles que não podem ser afastados por contrato.',
].join('\n\n');
export function billingDocument(env=process.env){
 const production=billingMode(env)==='production',provider=env.TECHTAG_LEGAL_PROVIDER?.trim()||'',contact=env.TECHTAG_SUPPORT_EMAIL?.trim()||'';
 const text=policyText+(production?'\n\nPrestador: '+provider+'\nContato de suporte e privacidade: '+contact:'\n\nDemonstração Sandbox: cobranças fictícias, sem contrato de cobrança real. Informe apenas dados de teste.');
 return {versao:policyVersion,hash:createHash('sha256').update(text).digest('hex'),texto:text};
}
export function billingMode(env=process.env){
 return env.ASAAS_BILLING_MODE||'legacy';
}
export function billingConfig(env=process.env){
 const mode=billingMode(env),production=mode==='production',sandbox=mode==='sandbox';
 const key=(production?env.ASAAS_PRODUCTION_API_KEY:env.ASAAS_API_KEY)?.trim()||'';
 const token=(production?env.ASAAS_PRODUCTION_WEBHOOK_TOKEN:env.ASAAS_WEBHOOK_TOKEN)?.trim()||'';
 const enabled=production?env.ASAAS_PRODUCTION_ENABLED==='true'&&env.TECHTAG_TERMS_APPROVED_HASH===billingDocument(env).hash&&!!env.TECHTAG_LEGAL_PROVIDER?.trim()&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.TECHTAG_SUPPORT_EMAIL?.trim()||''):sandbox&&env.ASAAS_SANDBOX_ENABLED==='true';
 // Require dedicated production credentials and prevent known Sandbox keys from being reused.
 const distinct=!production||(key!==env.ASAAS_API_KEY?.trim()&&token!==env.ASAAS_WEBHOOK_TOKEN?.trim()&&!key.startsWith('$aact_hmlg_'));
 const configured=Boolean(enabled&&distinct&&key&&(!production||token.length>=32));
 return {mode,production,sandbox,configured,key,token,endpoint:production?'https://api.asaas.com/v3':'https://api-sandbox.asaas.com/v3'};
}
export function monthEnd(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const d=new Date(date+'T03:00:00.000Z');
 if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)return null;
 const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));return d.toISOString();
}
export const paidStatuses=new Set(['CONFIRMED','RECEIVED']);
export const adverseStatuses=new Set(['REFUNDED','REFUND_REQUESTED','REFUND_IN_PROGRESS','CHARGEBACK_REQUESTED','CHARGEBACK_DISPUTE','AWAITING_CHARGEBACK_REVERSAL']);
export function subscriptionMatches(s,q){
 return !!s&&typeof s.id==='string'&&s.id.startsWith('sub_')&&(!q.subscription_id||s.id===q.subscription_id)&&s.customer===q.customer_id&&s.externalReference===q.id&&s.cycle==='MONTHLY'&&s.billingType==='PIX'&&Math.round(Number(s.value)*100)===q.valor_centavos;
}
export function paymentMatchesRecurring(p,q){
 const end=monthEnd(p?.dueDate);
 const first=typeof q.primeiro_vencimento==='string'?q.primeiro_vencimento.slice(0,10):new Date(q.primeiro_vencimento).toISOString().slice(0,10);
 return !!end&&p.dueDate>=first&&typeof p.id==='string'&&p.id.length>0&&p.subscription===q.subscription_id&&p.customer===q.customer_id&&p.billingType==='PIX'&&Math.round(Number(p.value)*100)===q.valor_centavos;
}
