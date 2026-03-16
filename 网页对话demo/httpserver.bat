@echo off
:: 一键安装 Node.js + http-server 并启动服务器
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

echo 正在检查是否已安装 Node.js...
where node >nul 2>&1
if %errorlevel% equ 0 (
    echo Node.js 已安装，版本: 
    node --version
) else (
    echo Node.js 未安装，正在下载...
    powershell -Command "Invoke-WebRequest 'https://nodejs.org/dist/latest/node.exe' -OutFile 'node.exe'"
    echo 安装 Node.js...
    start "" /wait node.exe /silent
    del node.exe
    echo Node.js 安装完成。
)

echo 正在安装 http-server...
npm install -g http-server

echo 正在启动 HTTP 服务器...
http-server -p 8000
timeout /t 2 /nobreak >nul
start http://localhost:8000/index.html
pause