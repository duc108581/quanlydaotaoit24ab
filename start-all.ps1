$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$nestDirectory = Join-Path $root 'nest-backend'
$nestEnvPath = Join-Path $nestDirectory '.env'
$settings = @{}

if (-not (Test-Path -LiteralPath (Join-Path $root 'mvnw.cmd'))) {
    throw "Spring Boot Maven wrapper not found under $root"
}
if (-not (Test-Path -LiteralPath (Join-Path $nestDirectory 'package.json'))) {
    throw "NestJS package.json not found under $nestDirectory"
}
if (-not (Test-Path -LiteralPath $nestEnvPath)) {
    throw "NestJS .env not found: $nestEnvPath"
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    throw 'Java is not on PATH. Install/select a JDK before starting Spring Boot.'
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw 'npm is not on PATH. Install Node.js before starting NestJS.'
}

foreach ($line in Get-Content -LiteralPath $nestEnvPath) {
    if ($line -match '^\s*(#|$)') {
        continue
    }

    $parts = $line -split '=', 2
    if ($parts.Count -ne 2) {
        continue
    }

    $key = $parts[0].Trim()
    $value = $parts[1].Trim()
    if (($value.StartsWith('"') -and $value.EndsWith('"')) -or
        ($value.StartsWith("'") -and $value.EndsWith("'"))) {
        $value = $value.Substring(1, $value.Length - 2)
    }
    $settings[$key] = $value
}

$requiredSettings = @('JWT_SECRET', 'DB_SERVER', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME')
$missingSettings = @($requiredSettings | Where-Object {
    -not $settings.ContainsKey($_) -or [string]::IsNullOrWhiteSpace($settings[$_])
})
if ($missingSettings.Count -gt 0) {
    throw "Missing settings in nest-backend/.env: $($missingSettings -join ', ')"
}

$placeholderSettings = @($requiredSettings | Where-Object {
    $settings.ContainsKey($_) -and $settings[$_] -match '^replace-with-'
})
if ($placeholderSettings.Count -gt 0) {
    throw "Replace placeholder values in nest-backend/.env for: $($placeholderSettings -join ', '). Do not put credentials in this script."
}
if ($settings['DB_NAME'] -ne 'QuanLyDaoTao_V2') {
    throw 'DB_NAME in nest-backend/.env must be QuanLyDaoTao_V2.'
}
if ($settings['JWT_SECRET'].Length -lt 32) {
    throw 'JWT_SECRET in nest-backend/.env must contain at least 32 characters.'
}

$dbPort = 0
if (-not [int]::TryParse($settings['DB_PORT'], [ref]$dbPort) -or $dbPort -lt 1 -or $dbPort -gt 65535) {
    throw 'DB_PORT in nest-backend/.env must be a valid TCP port.'
}
if ($settings['DB_SERVER'] -match '[;`r`n]') {
    throw 'DB_SERVER in nest-backend/.env contains unsupported characters.'
}

$encrypt = if ($settings['DB_ENCRYPT'] -match '^(?i:true|1|yes)$') { 'true' } else { 'false' }
$trustCertificate = if ($settings['DB_TRUST_SERVER_CERTIFICATE'] -match '^(?i:true|1|yes)$') { 'true' } else { 'false' }
$jdbcUrl = "jdbc:sqlserver://$($settings['DB_SERVER']):$dbPort;databaseName=$($settings['DB_NAME']);encrypt=$encrypt;trustServerCertificate=$trustCertificate"

$springVariables = @(
    'JWT_SECRET',
    'SPRING_DATASOURCE_URL',
    'SPRING_DATASOURCE_USERNAME',
    'SPRING_DATASOURCE_PASSWORD'
)
$originalValues = @{}
foreach ($name in $springVariables) {
    $originalValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

try {
    [Environment]::SetEnvironmentVariable('JWT_SECRET', $settings['JWT_SECRET'], 'Process')
    [Environment]::SetEnvironmentVariable('SPRING_DATASOURCE_URL', $jdbcUrl, 'Process')
    [Environment]::SetEnvironmentVariable('SPRING_DATASOURCE_USERNAME', $settings['DB_USER'], 'Process')
    [Environment]::SetEnvironmentVariable('SPRING_DATASOURCE_PASSWORD', $settings['DB_PASSWORD'], 'Process')

    Write-Host 'Starting Spring Boot in a new PowerShell window...' -ForegroundColor Green
    $spring = Start-Process -FilePath 'powershell.exe' `
        -WorkingDirectory $root `
        -ArgumentList @('-NoExit', '-Command', '& .\mvnw.cmd spring-boot:run') `
        -PassThru
}
finally {
    foreach ($name in $springVariables) {
        [Environment]::SetEnvironmentVariable($name, $originalValues[$name], 'Process')
    }
}

Write-Host 'Starting NestJS in a new PowerShell window...' -ForegroundColor Green
$nest = Start-Process -FilePath 'powershell.exe' `
    -WorkingDirectory $nestDirectory `
    -ArgumentList @('-NoExit', '-Command', 'npm run start:dev') `
    -PassThru

Write-Host "Launch commands sent. Spring PID: $($spring.Id); NestJS PID: $($nest.Id)." -ForegroundColor Cyan
Write-Host 'Wait for both startup logs, then check http://localhost:8080 and http://localhost:3000.' -ForegroundColor Yellow
