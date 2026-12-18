<#
  TechTag - inventory snapshot of the local Windows device.
  Run only on company-managed machines with authorization.
  No network scanning, secrets, user files or automatic upload.
  Use -OutputDirectory to choose an authorized destination.
#>
param([string]$OutputDirectory = "$env:PUBLIC\Documents\TechTag-Inventario")
$ErrorActionPreference = 'Stop'
$system = Get-CimInstance -ClassName Win32_ComputerSystem
$bios = Get-CimInstance -ClassName Win32_BIOS
$os = Get-CimInstance -ClassName Win32_OperatingSystem
$info = @{
  hostname = [string]$env:COMPUTERNAME
  serie = [string]$bios.SerialNumber
  fabricante = [string]$system.Manufacturer
  modelo = [string]$system.Model
  sistema = [string]$os.Caption
  observacoes = "Coletado localmente em $(Get-Date -Format o)"
}
New-Item -Path $OutputDirectory -ItemType Directory -Force | Out-Null
$file = Join-Path $OutputDirectory ("TechTag-{0}.json" -f $env:COMPUTERNAME)
$info | ConvertTo-Json -Depth 3 | Set-Content -Path $file -Encoding UTF8
Write-Output $file
