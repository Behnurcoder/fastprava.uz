# FastPrava: project-local PostgreSQL for development (Windows).
#
#   powershell -ExecutionPolicy Bypass -File scripts\local_postgres.ps1
#
# Uses the installed PostgreSQL binaries but keeps its own data directory in
# .pgdata (git-ignored) on port 5433, so no password of the system PostgreSQL
# service is needed. First run: creates the cluster, the fastprava_db database,
# writes DATABASE_URL into .env, applies migrations and imports the demo data
# from backend\db.sqlite3. Later runs only start the server if it is stopped.
# run_servers.bat / run_servers.ps1 call this script automatically.

param(
    [int]$Port = 5433,
    [string]$DbName = "fastprava_db",
    [string]$DbUser = "fastprava"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root ".pgdata"
$envFile = Join-Path $root ".env"
$backend = Join-Path $root "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

$pgBin = (Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\pg_ctl.exe" -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending | Select-Object -First 1).DirectoryName
if (-not $pgBin) { throw "PostgreSQL topilmadi (C:\Program Files\PostgreSQL\<versiya>\bin)." }
$pgCtl = Join-Path $pgBin "pg_ctl.exe"

$firstRun = -not (Test-Path (Join-Path $data "PG_VERSION"))
$password = $null

if ($firstRun) {
    Write-Host "[db] yangi lokal PostgreSQL klasteri yaratilmoqda: $data"
    $chars = [char[]]'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $password = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })

    $pwFile = [IO.Path]::GetTempFileName()
    try {
        [IO.File]::WriteAllText($pwFile, $password)
        & (Join-Path $pgBin "initdb.exe") -D $data -U $DbUser "--pwfile=$pwFile" -A scram-sha-256 -E UTF8 --locale=C | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "initdb bajarilmadi" }
    } finally {
        Remove-Item $pwFile -Force -ErrorAction SilentlyContinue
    }
}

& $pgCtl status -D $data *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "[db] PostgreSQL ishga tushirilmoqda (port $Port)..."
    # Start pg_ctl via ShellExecute in a hidden window: the server process must
    # not inherit this console's pipes, otherwise the script never returns.
    $log = Join-Path $data "server.log"
    $psi = New-Object Diagnostics.ProcessStartInfo
    $psi.FileName = $pgCtl
    $psi.Arguments = "start -D `"$data`" -o `"-p $Port -c listen_addresses=localhost`" -l `"$log`" -w"
    $psi.UseShellExecute = $true
    $psi.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $proc = [Diagnostics.Process]::Start($psi)
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) { throw "PostgreSQL ishga tushmadi: $log ni ko'ring" }
} else {
    Write-Host "[db] PostgreSQL allaqachon ishlayapti (port $Port)."
}

if ($firstRun) {
    $env:PGPASSWORD = $password
    & (Join-Path $pgBin "createdb.exe") -h localhost -p $Port -U $DbUser -E UTF8 $DbName
    Remove-Item Env:PGPASSWORD
    if ($LASTEXITCODE -ne 0) { throw "createdb bajarilmadi" }

    $databaseUrl = "postgresql://${DbUser}:${password}@localhost:${Port}/${DbName}"
    $lines = @()
    if (Test-Path $envFile) {
        foreach ($line in Get-Content $envFile -Encoding UTF8) {
            if ($line -match '^\s*DATABASE_URL=') {
                if ($line.Trim() -ne 'DATABASE_URL=') { $lines += "# (hosting) $line" }
            } else {
                $lines += $line
            }
        }
    }
    $lines += "DATABASE_URL=$databaseUrl"
    [IO.File]::WriteAllLines($envFile, [string[]]$lines, (New-Object Text.UTF8Encoding($false)))
    Write-Host "[db] .env yangilandi: DATABASE_URL -> localhost:$Port/$DbName"

    if (Test-Path $python) {
        Push-Location $backend
        try {
            Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
            $env:AUTO_MIGRATE = "0"
            & $python manage.py migrate --noinput
            if ($LASTEXITCODE -ne 0) { throw "migrate bajarilmadi" }
            $seed = Join-Path $backend "db.sqlite3"
            if (Test-Path $seed) { & $python manage.py import_sqlite $seed --if-empty }
        } finally {
            Pop-Location
        }
    }
    Write-Host "[db] Tayyor."
}
