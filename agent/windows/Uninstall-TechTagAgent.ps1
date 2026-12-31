#requires -Version 5.1
#requires -RunAsAdministrator
[CmdletBinding()]
param([ValidateSet('Agent','Directory')][string]$Mode='Agent')
$ErrorActionPreference='Stop'
$task=Get-ScheduledTask -TaskName "TechTag-$Mode" -ErrorAction SilentlyContinue
if($task){Stop-ScheduledTask -TaskName "TechTag-$Mode" -ErrorAction SilentlyContinue;Unregister-ScheduledTask -TaskName "TechTag-$Mode" -Confirm:$false}
$path=Join-Path (Join-Path $env:ProgramData 'TechTag') $Mode
if(Test-Path -LiteralPath $path){
 if((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Pasta invalida.'}
 Remove-Item -LiteralPath $path -Recurse -Force
}
Write-Host 'Desinstalado. Revogue a integracao no painel TechTag.'
