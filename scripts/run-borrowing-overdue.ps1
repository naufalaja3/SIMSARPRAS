
$ErrorActionPreference = "Stop"

$ProjectUrl = "http://localhost:3000/api/cron/borrowing-overdue"

# Membaca CRON_SECRET dari file .env
$EnvFile = "C:\magang\simsarpras\.env"

if (-not (Test-Path $EnvFile)) {
    Write-Error "File .env tidak ditemukan."
    exit 1
}

$SecretLine = Get-Content $EnvFile |
    Where-Object { $_ -match '^\s*CRON_SECRET\s*=' } |
    Select-Object -First 1

if (-not $SecretLine) {
    Write-Error "CRON_SECRET tidak ditemukan di .env."
    exit 1
}

$Secret = ($SecretLine -replace '^\s*CRON_SECRET\s*=\s*', '').Trim().Trim('"').Trim("'")

if ([string]::IsNullOrWhiteSpace($Secret)) {
    Write-Error "CRON_SECRET kosong."
    exit 1
}

try {
    $Response = Invoke-RestMethod `
        -Uri $ProjectUrl `
        -Method POST `
        -Headers @{ Authorization = "Bearer $Secret" }

    Write-Output "Pemeriksaan peminjaman berhasil."
    Write-Output ($Response | ConvertTo-Json -Depth 5)

    exit 0
}
catch {
    Write-Error "Scheduler gagal dijalankan: $($_.Exception.Message)"
    exit 1
}
