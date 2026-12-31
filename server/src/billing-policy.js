import {createHash} from 'node:crypto';

// The exact displayed text is archived with every acceptance. Changing it requires a new version
// and production approval; approval is tied to the content hash, not just the version label.
export const policyVersion='2026-12-31-v2';
export const policyText=[
 "Termos de Contratação e Aviso de Privacidade",
 "Contrato de adesão para disponibilização de software em nuvem, com acesso pelo navegador e aplicativo móvel, conforme as funcionalidades do plano contratado.",
 "1. Identificação das partes e objeto",
 "1.1. PRESTADOR: {{PRESTADOR}}. Endereço comercial: {{ENDERECO}}. Canal de atendimento, cancelamento e privacidade: {{CONTATO}}.",
 "1.2. CONTRATANTE: pessoa física ou jurídica identificada no cadastro do TechTag, por si ou por seu representante autorizado. O administrador que realizar a contratação declara possuir poderes para contratar em nome da instituição e para cadastrar os usuários autorizados.",
 "1.3. O objeto é a concessão de acesso temporário e não exclusivo ao TechTag para organizar equipamentos próprios e locados, responsáveis, etiquetas QR Code, histórico e relatórios, além de contratos, documentos, equipe e inventário automático nos planos que os incluem. Serviços de implantação, personalização e treinamento somente integram a contratação quando expressamente acordados.",
 "2. Planos, recursos e vigência",
 "2.1. O preço em reais, os limites e as funcionalidades são apresentados antes da confirmação. A oferta em vigor no momento do aceite integra este contrato. O quadro abaixo registra os valores de referência atualmente previstos no TechTag.",
 "Planos de referência:\nPlano | Mensalidade | Equipamentos | Usuários | Contratos, docs., equipe e inventário de rede\nFree | R$ 0,00 | 20 | 1 | Não incluídos\nIndividual | R$ 29,90 | 150 | 1 | Não incluídos\nProfessional | R$ 79,90 | 500 | 4 | Incluídos\nEnterprise | R$ 199,90 | 3.000 | 15 | Incluídos",
 "2.2. O plano gratuito não gera cobrança. Períodos promocionais ou de avaliação, se ofertados, terão as condições exibidas na plataforma, sem cobrança não autorizada.",
 "3. Contratação, cobrança e renovação",
 "3.1. A contratação de plano pago ocorre mediante a escolha do plano, revisão do preço, informação dos dados de cobrança exigidos, aceite eletrônico e pagamento da cobrança Pix disponibilizada pelo Asaas. A cobrança será gerada mensalmente enquanto a recorrência estiver vigente.",
 "3.2. O Pix comum exige que o cliente pague cada cobrança no respectivo vencimento. O serviço não realiza débito automático, não coleta dados de cartão e não autoriza pagamentos sem a ação do cliente. A geração da cobrança não constitui confirmação do pagamento.",
 "3.3. O acesso pago será disponibilizado após a confirmação do pagamento pelo Asaas e a validação pelo TechTag. A assinatura vigora até a data de encerramento do período pago indicada em Minha assinatura. Cada nova cobrança quitada renova o acesso pelo período correspondente. Divergências de pagamento serão verificadas pelo atendimento.",
 "3.4. Se o pagamento de renovação não ocorrer, o acesso aos recursos pagos poderá ser restringido após o término do período contratado. O cliente poderá consultar sua assinatura e buscar atendimento para regularização, exportação de dados ou cancelamento. Não será presumida a quitação de cobrança pendente.",
 "3.5. Alterações de preços e condições para períodos futuros serão comunicadas de forma clara antes de sua aplicação. A continuidade em condições comerciais modificadas dependerá da manifestação do cliente quando exigida. O período já confirmado não terá seu preço alterado retroativamente.",
 "4. Cancelamento, troca de plano e reembolso",
 "4.1. O administrador pode solicitar o cancelamento da recorrência em Minha assinatura ou pelo canal de atendimento indicado na cláusula 1.1. O cancelamento encerra a geração de novas cobranças, assim que confirmado pelo Asaas, e preserva o acesso até o fim do período quitado, ressalvados estorno e outras restrições legalmente justificadas. A confirmação da solicitação e de seu resultado será disponibilizada ao cliente.",
 "4.2. Para contratar outro plano, encerre a recorrência anterior e escolha uma nova oferta. Se o plano pretendido tiver limites inferiores aos registros ou usuários existentes, será necessário adequar a utilização antes da ativação. A redução de capacidade não implica exclusão automática de dados.",
 "4.3. Nas relações de consumo, quando aplicável, o contratante poderá exercer o direito de arrependimento em até sete dias, contados na forma do art. 49 do Código de Defesa do Consumidor, mediante o próprio meio de contratação ou o canal de suporte. Os valores serão restituídos conforme a legislação aplicável. Cancelamento, estorno e reembolso serão tratados sem prejuízo dos demais direitos legais.",
 "4.4. A contestação de cobrança indevida poderá ser feita pelo canal de suporte. Valores, recibos e documentos fiscais serão tratados conforme a legislação aplicável. O TechTag não promete emissão automática de nota fiscal nesta versão.",
 "5. Responsabilidades e uso autorizado",
 "5.1. O PRESTADOR deve disponibilizar as funcionalidades anunciadas, manter medidas de segurança compatíveis com o serviço, tratar solicitações de suporte, informar indisponibilidades relevantes e corrigir falhas sob sua responsabilidade em prazo razoável. A indisponibilidade será avaliada conforme sua causa, extensão e impacto, observados os direitos aplicáveis.",
 "5.2. O CONTRATANTE deve manter informações verdadeiras, conceder acesso apenas a pessoas autorizadas, proteger senhas e códigos de integração, revisar as informações do inventário e comunicar imediatamente suspeitas de uso indevido. Cada perfil deve ser utilizado de acordo com suas permissões. O uso de conta compartilhada ou a transferência de credenciais a terceiros não autorizados é vedado.",
 "5.3. É proibido utilizar o sistema para acessar dados ou redes sem autorização, coletar informações desnecessárias, transmitir conteúdo ilícito, violar direitos de terceiros, realizar testes de segurança sem permissão ou interferir na integridade do serviço. A suspensão por abuso deverá ser proporcional e justificada, com comunicação quando possível.",
 "6. Inventário automático e integração com a rede",
 "6.1. Nos planos elegíveis, o TechTag Agent e o conector de Active Directory são recursos opcionais. Sua instalação e distribuição, inclusive por políticas de grupo (GPO), dependem da autorização dos responsáveis pelo ambiente de TI. O contratante define os computadores e unidades organizacionais que poderão ser inventariados.",
 "6.2. O agente coleta informações técnicas dos computadores, como hostname, domínio, fabricante, modelo, série, processador, RAM, discos, endereços IP e MAC e versão do Windows. O conector consulta contas de computadores habilitadas na unidade organizacional autorizada. A versão atual não coleta senhas, conteúdo de arquivos ou listas de usuários, nem executa comandos remotos recebidos da plataforma.",
 "6.3. A descoberta automática pode precisar de revisão de identificadores divergentes. A classificação de máquinas próprias ou locadas e seus vínculos patrimoniais, contratuais e de responsáveis permanecem sujeitos à conferência do administrador. O horário da última coleta não representa monitoramento de presença em tempo real.",
 "7. Disponibilidade, suporte e propriedade intelectual",
 "7.1. O funcionamento depende de conectividade, disponibilidade da infraestrutura de hospedagem e integrações. Manutenções e falhas podem causar interrupções. Não há percentual contratual de disponibilidade (SLA) nesta oferta, salvo compromisso específico apresentado e aceito em separado. O suporte é prestado pelo canal indicado na cláusula 1.1.",
 "7.2. A licença não transfere a propriedade intelectual do software, da marca ou de seus componentes. O contratante conserva os direitos que possui sobre os dados cadastrados. Autoriza o armazenamento, processamento e transmissão estritamente necessários à prestação e à segurança do serviço, nos limites destas condições.",
 "8. Aviso de privacidade e tratamento de dados",
 "8.1. O TechTag trata dados pessoais para prestação do serviço, autenticação, controle de acesso, gestão de assinaturas, atendimento e segurança. Entre os dados estão nome, e-mail, informações de conta e instituição, registros operacionais, documentos inseridos pelo cliente e dados técnicos de ativos. Para cobrança, nome, e-mail e CPF ou CNPJ são encaminhados ao Asaas, conforme necessário.",
 "8.2. Para cadastro, cobrança e gestão da própria relação comercial, o PRESTADOR atua como controlador dos tratamentos que determina. Em relação aos dados pessoais dos responsáveis por equipamentos, colaboradores e documentos inseridos por uma instituição, esta define as finalidades e instruções lícitas; o TechTag atua como operador quando trata tais dados em seu nome. A atribuição de responsabilidades seguirá a atividade efetivamente realizada.",
 "8.3. O tratamento observará as bases legais cabíveis da LGPD, incluindo execução de contrato, cumprimento de obrigação legal ou regulatória e legítimo interesse quando justificado e com as salvaguardas aplicáveis. O aceite destas condições registra ciência do aviso de privacidade; não constitui autorização genérica para tratamentos estranhos ao serviço.",
 "8.4. A infraestrutura utiliza Render para hospedagem da API e da Web, Supabase para o banco de dados e armazenamento quando configurado, Asaas para cobrança e EmailJS para comunicações de recuperação e suporte conforme a configuração. Quando necessário, serviços externos poderão processar dados fora do Brasil. Nessas operações, o PRESTADOR deverá adotar os mecanismos de transferência internacional e as salvaguardas previstas na LGPD e na regulamentação da ANPD.",
 "8.5. O compartilhamento será limitado aos dados necessários à finalidade e poderá ocorrer por exigência legal, ordem de autoridade competente ou exercício regular de direitos. O prestador não fica autorizado a comercializar os dados pessoais do contratante para finalidades alheias ao serviço.",
 "9. Segurança, direitos e incidentes",
 "9.1. O TechTag deverá adotar medidas técnicas e administrativas proporcionais aos riscos do tratamento, incluindo controle de acesso, autenticação, proteção da comunicação e da infraestrutura. A instituição deverá manter seus dispositivos e credenciais protegidos. Nenhuma medida individual elimina todos os riscos de segurança.",
 "9.2. O titular poderá solicitar, pelo canal de privacidade, confirmação do tratamento, acesso, correção, eliminação, anonimização, bloqueio, informação de compartilhamento, portabilidade e demais direitos previstos na LGPD, observadas as hipóteses legais e a verificação de identidade. Quando a instituição for controladora, o TechTag auxiliará no atendimento das solicitações pertinentes.",
 "9.3. Em caso de incidente de segurança envolvendo dados pessoais, as partes cooperarão na avaliação, contenção e mitigação, e o controlador responsável realizará as comunicações legalmente exigidas nos prazos regulamentares.",
 "10. Retenção, exportação e encerramento da conta",
 "10.1. Os dados serão tratados enquanto necessários às finalidades descritas, à execução do contrato e ao atendimento das obrigações legais. Dados de aceite, cobrança e eventuais disputas poderão ser conservados durante os períodos exigidos ou autorizados pela legislação. O encerramento de uma recorrência não equivale à exclusão automática da conta.",
 "10.2. O administrador poderá utilizar os recursos de exportação do sistema durante a vigência e solicitar suporte para obter seus dados ou encerrar definitivamente a conta. A identidade e os poderes do solicitante serão verificados antes da entrega ou exclusão. O procedimento, os prazos e os limites de retenção em cópias de segurança deverão ser informados ao cliente e aplicados de acordo com a política de retenção aprovada e a legislação. Política de retenção: {{RETENCAO}}.",
 "10.3. Encerrada a finalidade e inexistindo fundamento legal para conservação, os dados pessoais serão eliminados ou anonimizados, observados os prazos técnicos e a proteção das cópias de segurança. Solicitações de titulares e obrigações legais prevalecem nas hipóteses pertinentes.",
 "11. Alterações, responsabilidade e solução de conflitos",
 "11.1. O PRESTADOR poderá atualizar funcionalidades e condições gerais, comunicando previamente mudanças materiais. Mudanças de preço, obrigação de pagamento ou outras condições essenciais serão apresentadas para ciência e novo aceite quando necessário, sem prejudicar direitos já adquiridos.",
 "11.2. Cada parte responde por suas obrigações nos termos da legislação brasileira. Nenhuma cláusula exclui responsabilidade que a lei imponha, afasta garantias legais ou implica renúncia a direitos indisponíveis. Tentativas de solução amigável poderão ser encaminhadas ao suporte, sem impedir o acesso aos órgãos competentes ou ao Poder Judiciário.",
 "11.3. Aplica-se a legislação brasileira, inclusive o Código de Defesa do Consumidor nas relações em que for cabível e a Lei Geral de Proteção de Dados Pessoais. O foro será aquele competente conforme a legislação aplicável, preservadas as garantias de acesso à justiça.",
 "12. Aceite eletrônico e registro do contrato",
 "12.1. Antes de concluir a contratação, o administrador deverá ter acesso ao texto integral e à oferta. Ao selecionar o campo de aceite e confirmar o plano, manifesta concordância com as condições apresentadas. Nos planos pagos, concorda com a geração das cobranças mensais por Pix, nos valores informados.",
 "12.2. O TechTag registra o aceite com identificação da conta e instituição, plano, preço, data e hora do registro, versão do documento, texto aceito e identificador de integridade (hash). O registro permite verificar o conteúdo aprovado. A cópia das condições aceitas deverá ser disponibilizada ao contratante por meio da plataforma ou do atendimento.",
 "12.3. As versões aceitas anteriormente devem ser preservadas para comprovação. O aceite de documento eletrônico observará as condições legais relativas à autoria e à integridade, inclusive o art. 10, § 2º, da MP nº 2.200-2/2001."
].join('\n\n');
function legalDetails(env){
 return {
  PRESTADOR:env.TECHTAG_LEGAL_PROVIDER?.trim()||'',
  ENDERECO:env.TECHTAG_LEGAL_ADDRESS?.trim()||'',
  CONTATO:env.TECHTAG_SUPPORT_EMAIL?.trim()||'',
  RETENCAO:env.TECHTAG_DATA_RETENTION?.trim()||'',
 };
}
function legalComplete(env){
 const d=legalDetails(env);
 // Approval of the precise document remains mandatory. These fields are not proof of legal review.
 return d.PRESTADOR.length>=8&&d.ENDERECO.length>=10&&d.RETENCAO.length>=15&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.CONTATO);
}
export function billingDocument(env=process.env){
 const production=billingMode(env)==='production',details=legalDetails(env);
 const ready=legalComplete(env);
 const notice=production?'TechTag SaaS — termos de contratação'+(!ready?' | MINUTA NÃO APROVADA; contratação indisponível.':''):'TechTag SaaS — demonstração Sandbox. Minuta para revisão. Cobranças fictícias, sem obrigação de pagamento real. Informe apenas dados de teste.';
 const text=notice+'\nVersão '+policyVersion+'\n\n'+policyText.replace(/\{\{(PRESTADOR|ENDERECO|CONTATO|RETENCAO)\}\}/g,(_,field)=>details[field]||'[Pendente de confirmação antes da produção]');
 return {versao:policyVersion,hash:createHash('sha256').update(text).digest('hex'),texto:text};
}
export function billingMode(env=process.env){
 return env.ASAAS_BILLING_MODE||'legacy';
}
export function billingConfig(env=process.env){
 const mode=billingMode(env),production=mode==='production',sandbox=mode==='sandbox';
 const key=(production?env.ASAAS_PRODUCTION_API_KEY:env.ASAAS_API_KEY)?.trim()||'';
 const token=(production?env.ASAAS_PRODUCTION_WEBHOOK_TOKEN:env.ASAAS_WEBHOOK_TOKEN)?.trim()||'';
 const enabled=production?env.ASAAS_PRODUCTION_ENABLED==='true'&&env.TECHTAG_TERMS_APPROVED_HASH===billingDocument(env).hash&&legalComplete(env):sandbox&&env.ASAAS_SANDBOX_ENABLED==='true';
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
