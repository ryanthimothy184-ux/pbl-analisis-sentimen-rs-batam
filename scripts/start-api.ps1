<#
.SYNOPSIS
  Menjalankan layanan FastAPI (api/) proyek Analisis Sentimen RS Batam.

.CONTOH
  .\scripts\start-api.ps1                 # http://127.0.0.1:8000
  .\scripts\start-api.ps1 -Port 8001      # port lain
  .\scripts\start-api.ps1 -Reload         # auto-restart saat kode berubah
#>
[CmdletBinding()]
param(
    [int]$Port = 8000,
    [string]$HostAddr = "127.0.0.1",
    [switch]$Reload
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir  # skrip ada di scripts/, root repo satu level di atas
Set-Location $root
Write-Host "Repo : $root"

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
    Write-Host "Python tidak ditemukan di PATH. Pasang Python lalu buka terminal baru." -ForegroundColor Red
    exit 1
}

& python -c "import fastapi, uvicorn, sklearn, Sastrawi" 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Dependensi belum lengkap. Jalankan dulu:" -ForegroundColor Yellow
    Write-Host "  python -m pip install -r api/requirements.txt"
    exit 1
}

$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    $procId = ($busy | Select-Object -First 1).OwningProcess
    $nama = (Get-Process -Id $procId -ErrorAction SilentlyContinue).ProcessName
    Write-Host "Port $Port sudah dipakai PID $procId ($nama)." -ForegroundColor Red
    Write-Host "Hentikan : .\scripts\stop-api.ps1 -Port $Port"
    Write-Host "Port lain: .\scripts\start-api.ps1 -Port 8001"
    exit 1
}

$uvicornArgs = @("-m", "uvicorn", "api.main:app", "--host", $HostAddr, "--port", "$Port")
if ($Reload) { $uvicornArgs += "--reload" }

Write-Host "Menjalankan API di http://${HostAddr}:$Port ..." -ForegroundColor Green
Write-Host "Dokumentasi: http://${HostAddr}:$Port/docs  (Ctrl+C untuk berhenti)"
& python @uvicornArgs
