@echo off
cd /d "%~dp0"
echo 正在启动服务器...
:: 添加 --no-cache 参数禁止缓存
start "" cmd /k "npx http-server -p 8080 -c-1"
timeout /t 5 /nobreak >nul
echo 正在打开网页...
start http://localhost:8080/index.html