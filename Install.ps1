[CmdletBinding()]
param(
    [switch]$SearchConsole,
    [switch]$SkipBrowser
)

$ErrorActionPreference = 'Stop'
$studioRoot = $PSScriptRoot
$studioWork = Join-Path $studioRoot '.codex-work'
$studioTemp = Join-Path $studioWork 'tmp'
$studioCache = Join-Path $studioWork 'cache'
New-Item -ItemType Directory -Force -Path $studioTemp, $studioCache | Out-Null

$env:TEMP = $studioTemp
$env:TMP = $studioTemp
$env:TMPDIR = $studioTemp
$env:XDG_CACHE_HOME = $studioCache
$env:npm_config_cache = Join-Path $studioCache 'npm'
$env:PIP_CACHE_DIR = Join-Path $studioCache 'pip'
$env:UV_CACHE_DIR = Join-Path $studioCache 'uv'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $studioCache 'playwright'
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PYTHONUTF8 = '1'

function Invoke-StudioInstallStep {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Executable exited with code $LASTEXITCODE."
    }
}

Push-Location -LiteralPath $studioRoot
try {
    $studioNode = (Get-Command node.exe).Source
    $studioNpm = (Get-Command npm.cmd).Source
    Invoke-StudioInstallStep $studioNode @('-e', 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || major === 22 && minor < 19) { console.error("Install Node.js 22.19 or later."); process.exit(1); }')

    # Next SEO is rendered directly with React. This checkout does not require the Next.js framework.
    Invoke-StudioInstallStep $studioNpm @('ci', '--legacy-peer-deps', '--ignore-scripts', '--no-audit', '--no-fund')
    Invoke-StudioInstallStep $studioNpm @('ci', '--prefix', 'integrations', '--ignore-scripts', '--no-audit', '--no-fund')
    if (!$SkipBrowser) {
        Invoke-StudioInstallStep $studioNode @('.\node_modules\playwright-core\cli.js', 'install', 'chromium')
    }

    if ($SearchConsole) {
        $systemPython = (Get-Command python.exe).Source
        Invoke-StudioInstallStep $systemPython @('-m', 'venv', 'runtime/gsc')
        $studioPython = Join-Path $studioRoot 'runtime/gsc/Scripts/python.exe'
        Invoke-StudioInstallStep $studioPython @('-m', 'pip', 'install', '--disable-pip-version-check', 'mcp-search-console==0.6.0')

        $inventory = '{"name":"inventory"}' | & $studioPython '.\gsc.py'
        if ($LASTEXITCODE -ne 0 -or !$inventory) {
            throw 'The Search Console bridge could not report its capabilities.'
        }
        $inventoryJson = $inventory | ConvertFrom-Json
        if ($inventoryJson.error -or !$inventoryJson.tools) {
            throw 'The Search Console bridge could not report its capabilities.'
        }
        New-Item -ItemType Directory -Force -Path (Join-Path $studioRoot 'data') | Out-Null
        [IO.File]::WriteAllText((Join-Path $studioRoot 'data/gsc-tools.json'), [string]$inventory)
    }

    Write-Output 'Setup finished. To open SEO Studio, run .\Start.cmd.'
} finally {
    Pop-Location
}
