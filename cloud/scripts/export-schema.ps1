param([string]$OutputPath = (Join-Path $PSScriptRoot '../database/schema.sql'))
$ErrorActionPreference = 'Stop'
$assemblyRoot = 'C:/Program Files/Microsoft SQL Server/150/Setup Bootstrap/SQL2019/x64'
foreach ($name in @('Microsoft.SqlServer.ConnectionInfo','Microsoft.SqlServer.Management.Sdk.Sfc','Microsoft.SqlServer.Smo','Microsoft.SqlServer.SqlEnum')) {
    [void][Reflection.Assembly]::LoadFrom((Join-Path $assemblyRoot ($name + '.dll')))
}
[xml]$config = Get-Content (Join-Path $PSScriptRoot '../../web.config')
$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder($config.SelectSingleNode('//connectionStrings/add[@name="MyDbConn"]').GetAttribute('connectionString'))
$connection = New-Object Microsoft.SqlServer.Management.Common.ServerConnection
$connection.ServerInstance = $builder.DataSource
$connection.LoginSecure = $false
$connection.Login = $builder.UserID
$connection.Password = $builder.Password
$server = New-Object Microsoft.SqlServer.Management.Smo.Server($connection)
try {
    $database = $server.Databases[$builder.InitialCatalog]
    $scripter = New-Object Microsoft.SqlServer.Management.Smo.Scripter($server)
    $scripter.Options.ScriptSchema = $true
    $scripter.Options.ScriptData = $false
    $scripter.Options.WithDependencies = $true
    $scripter.Options.DriAll = $true
    $scripter.Options.DriIncludeSystemNames = $true
    $scripter.Options.Indexes = $true
    $scripter.Options.Triggers = $true
    $scripter.Options.NoFileGroup = $true
    $scripter.Options.IncludeDatabaseContext = $false
    $scripter.Options.SchemaQualify = $true
    $scripter.Options.ScriptBatchTerminator = $true
    $urns = New-Object 'System.Collections.Generic.List[Microsoft.SqlServer.Management.Sdk.Sfc.Urn]'
    foreach ($collection in @($database.Tables,$database.Views,$database.UserDefinedFunctions,$database.StoredProcedures)) {
        foreach ($item in $collection) { if (!$item.IsSystemObject) { $urns.Add($item.Urn) } }
    }
    $script = $scripter.Script($urns.ToArray())
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($OutputPath))) | Out-Null
    [IO.File]::WriteAllText([IO.Path]::GetFullPath($OutputPath), ($script -join "`r`nGO`r`n"), (New-Object Text.UTF8Encoding($false)))
    Write-Output ('Exported schema only: ' + $urns.Count + ' objects.')
} finally { $connection.Disconnect() }
