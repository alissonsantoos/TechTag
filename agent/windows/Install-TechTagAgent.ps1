#requires -Version 5.1
#requires -RunAsAdministrator
[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$EnrollmentCodeFile,
 [ValidateSet('Agent','Directory')][string]$Mode='Agent',
 [string]$SearchBase
)
$ErrorActionPreference='Stop'
$api='https://techtag-api.onrender.com'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Security
if ($Mode -eq 'Directory') {
 if (-not $SearchBase) { throw 'Informe a OU autorizada em -SearchBase.' }
 Import-Module ActiveDirectory -ErrorAction Stop
 Get-ADOrganizationalUnit -Identity $SearchBase -ErrorAction Stop | Out-Null
}
if (-not (Get-CimInstance Win32_ComputerSystem).PartOfDomain) {throw 'O computador precisa estar ingressado no dominio.'}
$root=Join-Path $env:ProgramData 'TechTag'
$dir=Join-Path $root $Mode
foreach($p in @($root,$dir)){
 if(Test-Path -LiteralPath $p){
  if((Get-Item -LiteralPath $p -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Pasta de instalacao invalida.'}
 }else{New-Item -Path $p -ItemType Directory | Out-Null}
 $acl=New-Object System.Security.AccessControl.DirectorySecurity
 $acl.SetAccessRuleProtection($true,$false)
 foreach($sid in @('S-1-5-18','S-1-5-32-544')){
  $identity=New-Object System.Security.Principal.SecurityIdentifier($sid)
  $rule=New-Object System.Security.AccessControl.FileSystemAccessRule($identity,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
  $acl.AddAccessRule($rule)
 }
 Set-Acl -LiteralPath $p -AclObject $acl
}
$configPath=Join-Path $dir 'config.json'
$secretPath=Join-Path $dir 'credential.bin'
$source=Join-Path $PSScriptRoot 'Collect-TechTag.ps1'
if(-not(Test-Path -LiteralPath $source)){throw 'Copie os scripts para a mesma pasta.'}
if(Test-Path -LiteralPath $configPath){
 $config=Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
 if($config.mode -ne $Mode -or $config.searchBase -ne $SearchBase){throw 'Instalacao existente com outra configuracao. Revise antes de reinstalar.'}
 if(-not(Test-Path -LiteralPath $secretPath)){throw 'Credencial local ausente. Revogue a instalacao anterior.'}
}else{
 $bytes=New-Object byte[] 32
 $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
 try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
 $secret='tt_dev_'+[BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
 $protected=[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($secret),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine)
 [IO.File]::WriteAllBytes($secretPath,$protected)
 $config=[pscustomobject]@{installationId=[guid]::NewGuid().ToString();mode=$Mode;searchBase=$SearchBase;registered=$false}
 $config | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
}
if(-not $config.registered){
 $code=(Get-Content -LiteralPath $EnrollmentCodeFile -Raw).Trim()
 if($code -cnotmatch '^tt_enr_[a-f0-9]{64}$'){throw 'Codigo de instalacao invalido.'}
 $secret=[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secretPath),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine))
 $payload=@{instalacao_id=$config.installationId;segredo=$secret;nome=($env:COMPUTERNAME+' / '+$Mode)} | ConvertTo-Json -Compress
 try{
  $r=Invoke-RestMethod -Uri "$api/api/rede/inscrever" -Method Post -Headers @{Authorization="Bearer $code"} -ContentType 'application/json' -Body $payload -TimeoutSec 90
  if(-not $r.ok){throw 'Resposta invalida.'}
 }catch{throw 'Inscricao nao concluida. Verifique o codigo, a assinatura e a conexao HTTPS; repita com o mesmo arquivo.'}
 $config.registered=$true
 $config | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
}
Copy-Item -LiteralPath $source -Destination (Join-Path $dir 'Collect-TechTag.ps1') -Force
$script=Join-Path $dir 'Collect-TechTag.ps1'
$action=New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument ('-NoProfile -NonInteractive -File "'+$script+'" -Mode '+$Mode)
$hourly=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Hours 1)
$startup=New-ScheduledTaskTrigger -AtStartup
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
$principal=New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName "TechTag-$Mode" -Action $action -Trigger @($hourly,$startup) -Settings $settings -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName "TechTag-$Mode"
Write-Host "TechTag-$Mode instalado. Confira a primeira coleta no painel web."
