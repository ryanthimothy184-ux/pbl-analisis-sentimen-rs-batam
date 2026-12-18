<#
.SYNOPSIS
  Menghentikan layanan FastAPI proyek Analisis Sentimen RS Batam.

.CONTOH
  .\scripts\stop-api.ps1            # port 8000
  .\scripts\stop-api.ps1 -Port 8001
#>
[CmdletBinding()]
param([int]$Port = 8000)

$ErrorActionPreference = "Stop"

$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if (-not $busy) {
    Write-Host "Tidak ada server yang listen di port $Port."
    exit 0
}

$daftar = $busy.OwningProcess | Select-Object -Unique
foreach ($procId in $daftar) {
    $nama = (Get-Process -Id $procId -ErrorAction SilentlyContinue).ProcessName
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    Write-Host "Dihentikan: PID $procId ($nama) di port $Port"
}
