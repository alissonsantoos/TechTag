# TechTag — inventário de rede Windows (piloto)

Disponível a administradores com assinatura ativa Professional ou Enterprise. O módulo fica em Gestão operacional > Ativos e patrimônio > Inventário automático. O aplicativo móvel permanece inalterado.

## Arquitetura

- O conector Active Directory lê exclusivamente contas de computador habilitadas de uma OU autorizada. Ele não executa varredura de rede nem coleta usuários ou senhas. Não indica que uma máquina está ligada.
- O Agent lê localmente hostname, domínio, fabricante, modelo, série, CPU, RAM, discos, versão do Windows, IP e MAC. Não executa comandos enviados pelo servidor, não abre portas, não captura arquivos ou conteúdo pessoal e não coleta software nesta versão.
- Ambos enviam os dados para https://techtag-api.onrender.com por HTTPS. A API usa credenciais independentes de login, vinculadas à instituição. O PostgreSQL no Supabase guarda a descoberta. O limite de dispositivos descobertos segue o limite de equipamentos do plano.
- Descobertas são registradas automaticamente, mesclando AD e Agent pelo domínio e hostname quando não houver conflito de identidade. Identificação única de cadastro existente por hostname/série gera vínculo; divergências exigem revisão. Não duplicamos um cadastro patrimonial, não alteramos contratos e não presumimos se a máquina é própria ou locada. Cadastre/classifique novos equipamentos pela tela de ativos e vincule no painel.
- Última coleta é um indicador de comunicação, não presença em tempo real. A tarefa roda ao iniciar e a cada hora.

## Piloto (duas máquinas)

1. Com autorização do administrador da rede, crie uma OU de teste contendo somente os dois computadores autorizados. Não use todo o domínio inicialmente.
2. Baixe os três scripts em [agent/windows](../agent/windows). Inspecione os scripts e assine-os com certificado de assinatura de código da organização quando a política exigir. Não desative a política de execução.
3. Na web, em Inventário automático > Instalação e integrações, crie um código Agent para 2 máquinas e baixe o arquivo techtag-enrollment.txt. O código dura 24 horas, tem limite de inscrições e não é a credencial permanente. Mantenha o arquivo acessível apenas aos computadores autorizados e aos administradores.
4. Em cada PC do piloto, use Windows PowerShell 5.1 como administrador na pasta dos scripts:

~~~powershell
.\Collect-TechTag.ps1 -Preview
.\Install-TechTagAgent.ps1 -EnrollmentCodeFile 'C:\TechTag-Piloto\techtag-enrollment.txt'
~~~

O primeiro comando apenas exibe a coleta local; não envia nada. A instalação cria uma credencial individual protegida por DPAPI e ACL restrita a SYSTEM e Administradores, em ProgramData\TechTag\Agent, e registra a tarefa TechTag-Agent. A API e o agente não requerem senha do domínio. O segredo não deve ser distribuído via GPO nem copiado junto com uma imagem de Windows.

5. No painel, confira cada máquina. Compare série, modelo e RAM com o equipamento. Repetir a coleta não cria outro registro. Revogue o código de instalação após o piloto e remova cópias do arquivo.
6. Para distribuir por GPO, após a validação, use uma GPO de início do computador (Configuração do Computador > Políticas > Configurações do Windows > Scripts > Inicialização), vinculada **somente à OU autorizada**, com os scripts assinados e o caminho UNC de um compartilhamento restrito às contas dos computadores piloto. Configure a permissão de leitura de compartilhamento e NTFS para esses computadores — não disponibilize o código em SYSVOL ou para todos os usuários. Execute o instalador com o parâmetro EnrollmentCodeFile apontando para esse arquivo. Não use Domain Admin nas estações. Retire a GPO de instalação e revogue o código após concluir a implantação. O instalador é idempotente para uma instalação registrada.

## Descoberta AD (opcional)

Use um Windows Server membro do domínio ou máquina de administração com RSAT Active Directory e módulo ActiveDirectory instalado. Não é necessário instalar no controlador de domínio. A conta de computador que executa a tarefa SYSTEM precisa ter somente a leitura necessária da OU autorizada. Confirme o acesso e política local com o administrador de AD.
 
Gere um código do tipo Conector Active Directory (uma inscrição). Substitua a OU de exemplo pela OU de teste real:

~~~powershell
.\Collect-TechTag.ps1 -Mode Directory -SearchBase 'OU=Piloto,DC=corp,DC=exemplo,DC=com' -Preview
.\Install-TechTagAgent.ps1 -Mode Directory -SearchBase 'OU=Piloto,DC=corp,DC=exemplo,DC=com' -EnrollmentCodeFile 'C:\TechTag-Piloto\techtag-directory.txt'
~~~

São consultadas até 3000 contas de computador habilitadas, paginadas em lotes de 50. Não há coleta remota de hardware pelo conector: para isso, instale Agent nas estações. Não encaminhe dados de outras organizações. Valide a coleta e o limite do plano antes de expandir.

## Operação e remoção

- Confira a tarefa em Agendador de Tarefas > Biblioteca > TechTag-Agent/TechTag-Directory.
- Permita saída HTTPS ao hostname da API; não exponha LDAP, WMI, SMB ou RDP à Internet.
- Se a identidade de uma máquina mudar ou for reinstalada, revise conflitos no painel; não reaproveite credenciais entre máquinas. A reassociação de uma identidade revogada precisa de procedimento administrativo (não automática).
- Para parar a coleta, revogue o cliente em Instalação e integrações e execute o script abaixo como administrador. Remova também a GPO de instalação, para evitar reinstalação.

~~~powershell
.\Uninstall-TechTagAgent.ps1
# Para o conector:
.\Uninstall-TechTagAgent.ps1 -Mode Directory
~~~

Revogação impede novas coletas; o inventário histórico permanece. Dados de rede podem conter identificadores de ativos: defina finalidade, acesso e retenção apropriados antes de distribuir para clientes. O piloto exige validação real em um domínio Windows antes de comercializar o módulo.
