@echo off
setlocal
cd /d "%~dp0"
for %%I in ("%~dp0.") do set "PROJECT=%%~fI"
set "TEMP=%PROJECT%\.codex-work\tmp"
set "TMP=%TEMP%"
set "TMPDIR=%TEMP%"
set "XDG_CACHE_HOME=%PROJECT%\.codex-work\cache"
set "PIP_CACHE_DIR=%XDG_CACHE_HOME%\pip"
set "UV_CACHE_DIR=%XDG_CACHE_HOME%\uv"
set "npm_config_cache=%XDG_CACHE_HOME%\npm"
set "NODE_COMPILE_CACHE=%XDG_CACHE_HOME%\node-compile-cache"
set "NODE=node"
if exist "%~dp0runtime\node.exe" set "NODE=%~dp0runtime\node.exe"
echo Preparing local SEO report...
"%NODE%" "%~dp0daily.cjs" %*
exit /b %errorlevel%
endlocal
