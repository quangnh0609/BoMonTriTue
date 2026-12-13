$ErrorActionPreference = 'Stop'
[xml]$config = Get-Content (Join-Path $PSScriptRoot '../../web.config')
$entry = $config.SelectSingleNode('//connectionStrings/add[@name="MyDbConn"]')
$parts = @{}
foreach ($part in $entry.GetAttribute('connectionString').Split(';')) {
    if ($part.Contains('=')) { $pair = $part.Split('=', 2); $parts[$pair[0].Trim().ToLowerInvariant()] = $pair[1].Trim() }
}
$server = $parts['server'].Split('\', 2)
$bytes = New-Object byte[] 48
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$values = @{
    AZURE_SQL_SERVER = $server[0]
    AZURE_SQL_DATABASE = $parts['database']
    AZURE_SQL_USER = $parts['user id']
    AZURE_SQL_PASSWORD = $parts['password']
    SESSION_SECRET = [Convert]::ToBase64String($bytes)
    APP_ORIGIN = 'http://localhost:3000'
    SQL_LOCAL_TRUST_CERTIFICATE = 'true'
}
if ($server.Count -gt 1) { $values.SQL_LOCAL_INSTANCE = $server[1] }
$lines = foreach ($item in $values.GetEnumerator()) { $item.Key + '=' + (ConvertTo-Json -InputObject ([string]$item.Value) -Compress) }
$target = Join-Path $PSScriptRoot '../.env.sqlserver.local'
if (Test-Path -LiteralPath $target) { throw '.env.sqlserver.local already exists; refusing overwrite.' }
[IO.File]::WriteAllText([IO.Path]::GetFullPath($target), ($lines -join "`n"), (New-Object Text.UTF8Encoding($false)))
Write-Output 'Prepared ignored .env.sqlserver.local for local testing only.'
