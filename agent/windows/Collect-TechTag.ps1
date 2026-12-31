#requires -Version 5.1
[CmdletBinding()]
param([ValidateSet('Agent','Directory')][string]$Mode='Agent',[switch]$Preview,[string]$SearchBase)
$ErrorActionPreference='Stop'
$api='https://techtag-api.onrender.com'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
function Short([object]$v){$s=([string]$v).Trim();if($s.Length -gt 200){return $s.Substring(0,200)};return $s}
if(-not $Preview){
 Add-Type -AssemblyName System.Security
 $dir=Join-Path (Join-Path $env:ProgramData 'TechTag') $Mode
 $config=Get-Content -LiteralPath (Join-Path $dir 'config.json') -Raw | ConvertFrom-Json
 if(-not $config.registered -or $config.mode -ne $Mode){throw 'Instalacao nao registrada.'}
 $SearchBase=$config.searchBase
 $secret=[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes((Join-Path $dir 'credential.bin')),$null,[Security.Cryptography.DataProtectionScope]::LocalMachine))
}
function Send-Inventory([object[]]$items){
 if($items.Count -eq 0){return}
 $payload=@{dispositivos=@($items)} | ConvertTo-Json -Depth 6 -Compress
 if($Preview){Write-Output $payload;return}
 try{
  $r=Invoke-RestMethod -Uri "$api/api/rede/coletar" -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{Authorization="Bearer $secret"} -Body ([Text.Encoding]::UTF8.GetBytes($payload)) -TimeoutSec 90
  $r.resultados | Group-Object resultado | ForEach-Object {Write-Output ($_.Name+': '+$_.Count)}
 }catch{throw 'Coleta nao enviada. Verifique a integracao no painel e a conexao HTTPS.'}
}
if($Mode -eq 'Directory'){
 if(-not $SearchBase){throw 'Informe uma OU autorizada.'}
 Import-Module ActiveDirectory -ErrorAction Stop
 $domain=(Get-ADDomain).DNSRoot.ToLowerInvariant()
 $items=@(Get-ADComputer -SearchBase $SearchBase -LDAPFilter '(&(objectCategory=computer)(!(userAccountControl:1.2.840.113556.1.4.803:=2)))' -Properties DNSHostName,OperatingSystem,ObjectGUID -ResultPageSize 50 -ResultSetSize 3000 | ForEach-Object {
  $computer=$_.Name
  if($_.DNSHostName){$computer=$_.DNSHostName.Split('.')[0]}
  if($computer -match '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$'){
   @{hostname=$computer.ToLowerInvariant();dominio=$domain;ad_guid=$_.ObjectGUID.ToString();os=(Short $_.OperatingSystem)}
  }
 })
 for($i=0;$i -lt $items.Count;$i+=50){
  $end=[Math]::Min($i+49,$items.Count-1)
  Send-Inventory -items @($items[$i..$end])
 }
}else{
 $cs=Get-CimInstance Win32_ComputerSystem
 if(-not $cs.PartOfDomain -and -not $Preview){throw 'Computador fora do dominio.'}
 $bios=Get-CimInstance Win32_BIOS
 $os=Get-CimInstance Win32_OperatingSystem
 $cpu=@(Get-CimInstance Win32_Processor | Select-Object -ExpandProperty Name)
 $disks=@(Get-CimInstance Win32_DiskDrive | Select-Object -First 32 | ForEach-Object {@{nome=(Short $_.Model);gb=[Math]::Round([double]$_.Size/1GB,2)}})
 $adapters=@(Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled = True')
 $ips=@($adapters | ForEach-Object {$_.IPAddress} | ForEach-Object { $parsed=$null;if([Net.IPAddress]::TryParse($_,[ref]$parsed)){ $parsed.ToString().Split('%')[0] }} | Select-Object -Unique -First 32)
 $macs=@($adapters | ForEach-Object {$_.MACAddress} | Where-Object {$_ -match '^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$'} | Select-Object -Unique -First 32)
 $item=@{hostname=$env:COMPUTERNAME.ToLowerInvariant();dominio=$cs.Domain.ToLowerInvariant();serie=(Short $bios.SerialNumber);marca=(Short $cs.Manufacturer);modelo=(Short $cs.Model);processador=(Short ($cpu -join ', '));ram_mib=[int]([Math]::Round($cs.TotalPhysicalMemory/1MB));os=(Short $os.Caption);versao=(Short $os.Version);discos=$disks;ips=$ips;macs=$macs}
 Send-Inventory -items @($item)
}
