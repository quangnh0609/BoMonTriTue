param([Parameter(Mandatory=$true)][string]$Query, [string]$OutputPath)
$ErrorActionPreference = 'Stop'
[xml]$config = Get-Content (Join-Path $PSScriptRoot '../../web.config')
$entry = $config.SelectSingleNode('//connectionStrings/add[@name="MyDbConn"]')
$parts = @{}
foreach ($part in $entry.GetAttribute('connectionString').Split(';')) {
    if ($part.Contains('=')) {
        $pair = $part.Split('=', 2)
        $parts[$pair[0].Trim().ToLowerInvariant()] = $pair[1].Trim()
    }
}
try {
    $env:SQLCMDPASSWORD = $parts['password']
    $arguments = @('-S', $parts['server'], '-U', $parts['user id'], '-d', $parts['database'], '-l', '10', '-b', '-r', '1', '-y', '0', '-w', '65535', '-Q', "SET NOCOUNT ON; $Query")
    if ($OutputPath) { $arguments += @('-o', $OutputPath, '-f', '65001') }
    & sqlcmd @arguments
    if ($LASTEXITCODE -ne 0) { throw 'SQL inspection failed.' }
} finally {
    Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
}
