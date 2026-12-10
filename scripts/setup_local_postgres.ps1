# FastPrava: one-time local PostgreSQL setup (Windows).
#
#   powershell -ExecutionPolicy Bypass -File scripts\setup_local_postgres.ps1
#
# 1. creates the "fastprava" role (random password) and the "fastprava_db"
#    database on the local PostgreSQL server (asks for the postgres password),
# 2. writes DATABASE_URL into the repo-root .env (the previous DATABASE_URL is
#    kept there as a comment),
# 3. applies migrations and copies the demo data from backend\db.sqlite3 into
#    the new database when it is still empty.

param(
    [string]$PgBin = "",
    [string]$DbHost = "localhost",
    [int]$Port = 5432,
    [string]$Superuser = "postgres",
    [string]$DbName = "fastprava_db",
    [string]$DbUser = "fastprava"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"
$backend = Join-Path $root "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

if (-not $PgBin) {
    $candidate = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\psql.exe" -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1
    if (-not $candidate) { throw "psql.exe topilmadi. -PgBin bilan PostgreSQL bin papkasini bering." }
    $PgBin = $candidate.DirectoryName
}
$psql = Join-Path $PgBin "psql.exe"
if (-not (Test-Path $python)) { throw "backend\.venv topilmadi. Avval: cd backend; py -3.12 -m venv .venv; .venv\Scripts\pip install -r ..\requirements.txt" }

$secure = Read-Host "PostgreSQL '$Superuser' foydalanuvchisi paroli" -AsSecureString
$env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

# Alphanumeric password: safe inside a URL without escaping.
$chars = [char[]]'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$dbPassword = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })

function Invoke-Psql([string]$sql, [string]$database = "postgres") {
    $output = & $psql -h $DbHost -p $Port -U $Superuser -d $database -v ON_ERROR_STOP=1 -tAc $sql
    if ($LASTEXITCODE -ne 0) { throw "psql xatosi: $sql" }
    return $output
}

$roleExists = Invoke-Psql "SELECT 1 FROM pg_roles WHERE rolname = '$DbUser'"
if ($roleExists) {
    Invoke-Psql "ALTER ROLE $DbUser WITH LOGIN CREATEDB PASSWORD '$dbPassword'" | Out-Null
    Write-Host "Rol '$DbUser' yangilandi (yangi parol)."
} else {
    Invoke-Psql "CREATE ROLE $DbUser WITH LOGIN CREATEDB PASSWORD '$dbPassword'" | Out-Null
    Write-Host "Rol '$DbUser' yaratildi."
}

$dbExists = Invoke-Psql "SELECT 1 FROM pg_database WHERE datname = '$DbName'"
if (-not $dbExists) {
    Invoke-Psql "CREATE DATABASE $DbName OWNER $DbUser ENCODING 'UTF8'" | Out-Null
    Write-Host "Baza '$DbName' yaratildi."
} else {
    Write-Host "Baza '$DbName' allaqachon bor."
}
Remove-Item Env:PGPASSWORD

$databaseUrl = "postgresql://${DbUser}:${dbPassword}@${DbHost}:${Port}/${DbName}"
$lines = @()
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile -Encoding UTF8) {
        if ($line -match '^\s*DATABASE_URL=') {
            if ($line.Trim() -ne 'DATABASE_URL=') { $lines += "# (oldingi) $line" }
        } else {
            $lines += $line
        }
    }
}
$lines += "DATABASE_URL=$databaseUrl"
[IO.File]::WriteAllLines($envFile, [string[]]$lines, (New-Object Text.UTF8Encoding($false)))
Write-Host ".env yangilandi: DATABASE_URL -> ${DbHost}:${Port}/${DbName}"

Push-Location $backend
try {
    $env:AUTO_MIGRATE = "0"
    & $python manage.py migrate --noinput
    if ($LASTEXITCODE -ne 0) { throw "migrate bajarilmadi" }
    $seed = Join-Path $backend "db.sqlite3"
    if (Test-Path $seed) {
        & $python manage.py import_sqlite $seed --if-empty
    }
} finally {
    Pop-Location
}
Write-Host "Tayyor. Ishga tushirish: run_servers.bat"
