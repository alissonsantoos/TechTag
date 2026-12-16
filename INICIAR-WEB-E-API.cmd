@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Node.js nao encontrado. & pause & exit /b 1)
if not exist "server\.env" (echo Configure server\.env antes de iniciar. & pause & exit /b 1)
if not exist "web\.env" echo VITE_API_URL=http://localhost:3333>"web\.env"
node -e "const net=require('net'); Promise.all([3333,5173].map(port=>new Promise((ok,fail)=>{const s=net.createServer();s.once('error',fail);s.listen(port,()=>s.close(ok))}))).catch(e=>{console.error('Porta ocupada ou indisponivel:',e.message);process.exitCode=1})"
if errorlevel 1 goto erro
pushd server
call npm.cmd ci
if errorlevel 1 (popd & goto erro)
popd
pushd web
call npm.cmd install
if errorlevel 1 (popd & goto erro)
popd
start "TechTag API" /D "%~dp0server" cmd /k "npm.cmd run dev"
start "TechTag Web" /D "%~dp0web" cmd /k "npm.cmd run dev -- --port 5173 --strictPort"
echo Web: http://localhost:5173
echo API: http://localhost:3333/health
exit /b 0
:erro
echo Falha na inicializacao. Confira a mensagem acima.
pause
exit /b 1
