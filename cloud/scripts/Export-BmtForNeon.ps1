# Windows PowerShell 5.1+. Reads SQL Server directly; no Node.js or LocalDB needed.
# Run on the machine that has the newest database. Does not change source data.
param(
    [Parameter(Mandatory=$true)][string]$Server,
    [string]$Database = 'BoMonTriTue',
    [string]$User,
    [System.Security.SecureString]$SqlPassword,
    [string]$OutputDirectory = (Join-Path ([Environment]::GetFolderPath('Desktop')) ('BMT-Neon-Export-' + (Get-Date -Format yyyyMMdd-HHmmss))),
    [string]$ZipName,
    [switch]$SkipReports,
    [switch]$SkipZip
)
$ErrorActionPreference = 'Stop'
if ($ZipName) {
    if ($ZipName -notmatch '^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.zip$' -or $ZipName.Length -gt 120) {
        throw 'ZipName must be a filename ending in .zip, using letters, numbers, underscores, dots or hyphens (max 120 characters).'
    }
}
Add-Type -AssemblyName System.Data
$outputRoot = [IO.Path]::GetFullPath($OutputDirectory)
$zipDestination = if ($ZipName) { Join-Path (Split-Path $outputRoot -Parent) $ZipName } else { $outputRoot+'.zip' }
if (!$SkipZip -and (Test-Path -LiteralPath $zipDestination)) { throw 'ZIP already exists; choose another name.' }
if (Test-Path -LiteralPath $outputRoot) { throw 'Output directory already exists; choose a new directory to preserve the previous export.' }
$utf8 = New-Object Text.UTF8Encoding($false)
[void][IO.Directory]::CreateDirectory($outputRoot)
foreach ($folder in @('sqlserver-export','modules','expected-reports')) { [void][IO.Directory]::CreateDirectory((Join-Path $outputRoot $folder)) }
$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$builder['Data Source'] = $Server
$builder['Initial Catalog'] = $Database
$builder['Connect Timeout'] = 30
$builder['Encrypt'] = $true
# The source may use a self-signed local certificate. This is not used for Neon.
$builder['TrustServerCertificate'] = $true
if ($User) {
    $secret = if ($SqlPassword) { $SqlPassword } else { Read-Host ('SQL password for '+$User) -AsSecureString }
    $builder['User ID'] = $User
    $builder['Password'] = (New-Object Net.NetworkCredential('', $secret)).Password
} else { $builder['Integrated Security'] = $true }
$connection = New-Object System.Data.SqlClient.SqlConnection($builder.ConnectionString)
$transaction = $null
function Quote-Identifier([string]$Value) { return '['+$Value.Replace(']',']]')+']' }
function New-Command([string]$Statement) {
    $command = $connection.CreateCommand()
    $command.CommandText = $Statement
    $command.CommandTimeout = 300
    if ($script:transaction) { $command.Transaction = $script:transaction }
    return $command
}
function Read-Rows([string]$Statement) {
    $command = New-Command $Statement
    $reader = $command.ExecuteReader()
    $rows = New-Object 'System.Collections.Generic.List[object]'
    try {
        while ($reader.Read()) {
            $item = [ordered]@{}
            for ($i=0; $i -lt $reader.FieldCount; $i++) {
                $item[$reader.GetName($i)] = if ($reader.IsDBNull($i)) { $null } else { $reader.GetValue($i) }
            }
            $rows.Add([pscustomobject]$item)
        }
    } finally { $reader.Dispose(); $command.Dispose() }
    return $rows.ToArray()
}
function Write-Json([string]$RelativePath, $Value) {
    $json = ConvertTo-Json -InputObject $Value -Depth 30
    [IO.File]::WriteAllText((Join-Path $outputRoot $RelativePath),$json,$utf8)
}
function Write-JsonLines([string]$Statement,[string]$RelativePath) {
    $command = New-Command $Statement
    $reader = $command.ExecuteReader()
    $writer = New-Object IO.StreamWriter((Join-Path $outputRoot $RelativePath),$false,$utf8)
    $count = 0
    try {
        while ($reader.Read()) { $writer.WriteLine($reader.GetString(0)); $count++ }
    } finally { $writer.Dispose(); $reader.Dispose(); $command.Dispose() }
    return $count
}
try {
    $connection.Open()
    $info = @(Read-Rows "SET NOCOUNT ON; SELECT DB_NAME() database_name,CONVERT(varchar(32),SERVERPROPERTY('ProductVersion')) server_version,CONVERT(varchar(33),GETDATE(),126) source_business_time,CONVERT(varchar(33),GETUTCDATE(),126) source_utc_time")
    Write-Output ('Connected: database={0}, SQL Server={1}' -f $info[0].database_name,$info[0].server_version)
    $tables = @(Read-Rows "SELECT s.name schema_name,t.name table_name FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id WHERE t.is_ms_shipped=0 ORDER BY s.name,t.name")
    if (!$tables.Count) { throw 'No application tables found.' }
    if (!($tables | Where-Object { $_.schema_name -eq 'dbo' -and $_.table_name -eq 'bet_ticket' })) { throw 'This database does not contain dbo.bet_ticket; check the selected source database.' }
    $transaction = $connection.BeginTransaction([System.Data.IsolationLevel]::Serializable)
    # Lock all source tables before reading rows, so all files form one snapshot.
    foreach ($table in $tables) {
        $qualified = (Quote-Identifier $table.schema_name)+'.'+(Quote-Identifier $table.table_name)
        [void]@(Read-Rows "SELECT COUNT_BIG(*) n FROM $qualified WITH (TABLOCK,HOLDLOCK)")
    }
    $columns = @(Read-Rows "SELECT s.name schema_name,t.name table_name,c.name,ty.name type,c.max_length,c.precision,c.scale,c.is_nullable,c.is_identity,c.collation_name,dc.definition default_definition FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id JOIN sys.columns c ON t.object_id=c.object_id JOIN sys.types ty ON c.user_type_id=ty.user_type_id LEFT JOIN sys.default_constraints dc ON c.default_object_id=dc.object_id WHERE t.is_ms_shipped=0 ORDER BY s.name,t.name,c.column_id")
    Write-Json 'source-columns.json' $columns
    $indexes = @(Read-Rows "SELECT s.name schema_name,t.name table_name,i.name,i.is_unique,i.is_primary_key,i.type_desc,c.name column_name,ic.key_ordinal,ic.is_descending_key,ic.is_included_column FROM sys.tables t JOIN sys.schemas s ON s.schema_id=t.schema_id JOIN sys.indexes i ON t.object_id=i.object_id JOIN sys.index_columns ic ON i.object_id=ic.object_id AND i.index_id=ic.index_id JOIN sys.columns c ON ic.object_id=c.object_id AND ic.column_id=c.column_id WHERE t.is_ms_shipped=0 AND i.index_id>0 ORDER BY s.name,t.name,i.index_id,ic.key_ordinal")
    $fks = @(Read-Rows "SELECT fk.name,OBJECT_SCHEMA_NAME(fkc.parent_object_id) schema_name,OBJECT_NAME(fkc.parent_object_id) table_name,pc.name column_name,OBJECT_SCHEMA_NAME(fkc.referenced_object_id) referenced_schema,OBJECT_NAME(fkc.referenced_object_id) referenced_table,rc.name referenced_column,fk.delete_referential_action_desc,fk.update_referential_action_desc FROM sys.foreign_key_columns fkc JOIN sys.foreign_keys fk ON fkc.constraint_object_id=fk.object_id JOIN sys.tables t ON t.object_id=fkc.parent_object_id AND t.is_ms_shipped=0 JOIN sys.columns pc ON pc.object_id=fkc.parent_object_id AND pc.column_id=fkc.parent_column_id JOIN sys.columns rc ON rc.object_id=fkc.referenced_object_id AND rc.column_id=fkc.referenced_column_id")
    $checks = @(Read-Rows "SELECT cc.name,OBJECT_SCHEMA_NAME(cc.parent_object_id) schema_name,OBJECT_NAME(cc.parent_object_id) table_name,cc.definition FROM sys.check_constraints cc JOIN sys.tables t ON t.object_id=cc.parent_object_id WHERE t.is_ms_shipped=0")
    $identities = @(Read-Rows "SELECT OBJECT_SCHEMA_NAME(c.object_id) schema_name,OBJECT_NAME(c.object_id) table_name,c.name,CONVERT(varchar(64),seed_value) seed_value,CONVERT(varchar(64),increment_value) increment_value,CONVERT(varchar(64),last_value) last_value FROM sys.identity_columns c JOIN sys.tables t ON t.object_id=c.object_id WHERE t.is_ms_shipped=0")
    Write-Json 'relational-metadata.json' @{ indexes=$indexes; fks=$fks; checks=$checks; identities=$identities }
    $modules = @(Read-Rows "SELECT s.name schema_name,o.name,o.type,m.definition FROM sys.objects o JOIN sys.schemas s ON s.schema_id=o.schema_id JOIN sys.sql_modules m ON m.object_id=o.object_id WHERE o.is_ms_shipped=0 AND o.type IN('P','V','FN','IF','TF','TR') ORDER BY s.name,o.name")
    if ($modules | Where-Object { !$_.definition }) { throw 'A SQL module is encrypted or cannot be read; VIEW DEFINITION permission is required.' }
    Write-Json 'source-modules.json' $modules
    foreach ($module in $modules) {
        $name = $module.schema_name+'__'+$module.name
        if ($name.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0) { throw 'A SQL module name cannot be written safely as a file.' }
        [IO.File]::WriteAllText((Join-Path $outputRoot ('modules\'+$name+'.sql')),$module.definition,$utf8)
    }
    $manifestTables = New-Object 'System.Collections.Generic.List[object]'
    foreach ($table in $tables) {
        $key = if ($table.schema_name -eq 'dbo') { $table.table_name } else { $table.schema_name+'__'+$table.table_name }
        if ($key.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0) { throw 'A table name cannot be written safely as a file.' }
        $qualified = (Quote-Identifier $table.schema_name)+'.'+(Quote-Identifier $table.table_name)
        $definitions = @($columns | Where-Object { $_.schema_name -eq $table.schema_name -and $_.table_name -eq $table.table_name })
        $expressions = foreach ($column in $definitions) {
            $name = Quote-Identifier $column.name
            $reference = 'src.'+$name
            if ($column.type -in @('numeric','decimal','money','smallmoney','bigint')) { "CONVERT(varchar(100),$reference) AS $name" }
            elseif ($column.type -in @('datetime','datetime2','smalldatetime','date','time','datetimeoffset')) { "CONVERT(varchar(50),$reference,126) AS $name" }
            elseif ($column.type -in @('char','nchar')) { "RTRIM($reference) AS $name" }
            else { "$reference AS $name" }
        }
        $select = $expressions -join ','
        $relative = 'sqlserver-export\'+$key+'.jsonl'
        $count = Write-JsonLines "SELECT (SELECT $select FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) jsonline FROM $qualified src" $relative
        $hash = (Get-FileHash -LiteralPath (Join-Path $outputRoot $relative) -Algorithm SHA256).Hash.ToLowerInvariant()
        $manifestTables.Add([pscustomobject]@{ name=$table.table_name; schema=$table.schema_name; file=$key+'.jsonl'; rows=$count; sha256=$hash })
        Write-Output ('{0}: {1} rows exported' -f $qualified,$count)
    }
    $transaction.Commit(); $transaction.Dispose(); $transaction=$null
    $manifest = @{ source=('SQL Server / '+$Database); exportedAt=[DateTime]::UtcNow.ToString('o'); tables=$manifestTables.ToArray() }
    Write-Json 'sqlserver-export\manifest.json' $manifest
    # Reports run after releasing table locks. Keep source input paused until done
    # if these report fixtures are to match the exported data exactly.
    $reportResults = New-Object 'System.Collections.Generic.List[object]'
    if (!$SkipReports) {
        $users = @(Read-Rows 'SELECT id FROM dbo.userinfo2 ORDER BY id')
        $cases = New-Object 'System.Collections.Generic.List[object]'
        foreach ($account in $users) { $cases.Add([pscustomobject]@{ user_id=[int]$account.id; type='0' }) }
        $cases.Add([pscustomobject]@{user_id=0;type='1'});$cases.Add([pscustomobject]@{user_id=-1;type='1'})
        $index = 0
        foreach ($case in $cases) {
            $index++
            $relative = 'expected-reports\report-'+$index.ToString('000')+'.jsonl'
            $payload = "SELECT (SELECT r.systotal,r.user_id,r.match,r.code,r.ticket,r.result,CONVERT(varchar(100),r.money) money,CONVERT(varchar(100),r.money_win) money_win,CONVERT(varchar(100),r.balance) balance,CONVERT(varchar(100),r.fee) fee,CONVERT(varchar(100),r.rate_win) rate_win,CONVERT(varchar(100),r.count_of_ticket) count_of_ticket,CONVERT(varchar(100),r.count_of_win) count_of_win,CONVERT(varchar(100),r.rate_of_win) rate_of_win,CONVERT(varchar(100),r.result_home) result_home,CONVERT(varchar(100),r.result_way) result_way,CONVERT(varchar(100),r.result_dif) result_dif FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) jsonline FROM #result r"
            $escaped = $payload.Replace("'","''")
            try {
                $count = Write-JsonLines ("SET NOCOUNT ON; EXEC dbo.bet_ticket_result @user_id="+$case.user_id+",@match=N'',@season=N'',@type='"+$case.type+"',@clear='2',@result='2',@df=NULL,@dt=NULL,@zcInssert=N'"+$escaped+"'") $relative
                $reportResults.Add([pscustomobject]@{user_id=$case.user_id;type=$case.type;file=('report-'+$index.ToString('000')+'.jsonl');rows=$count;sha256=(Get-FileHash -LiteralPath (Join-Path $outputRoot $relative) -Algorithm SHA256).Hash.ToLowerInvariant();status='ok'})
                Write-Output ('Report {0}/{1}: {2} rows exported' -f $index,$cases.Count,$count)
            } catch {
                $reportResults.Add([pscustomobject]@{user_id=$case.user_id;type=$case.type;status='failed';reason=$_.Exception.GetType().Name})
                Write-Warning ('Report '+$index+' failed; table data is exported, but this report needs review.')
            }
        }
    }
    Write-Json 'expected-reports\manifest.json' $reportResults.ToArray()
    Write-Json 'export-info.json' @{ format='bmt-neon-portable-v1'; database=$Database; serverVersion=$info[0].server_version; sourceBusinessTime=$info[0].source_business_time; sourceUtcTime=$info[0].source_utc_time; exportedAt=$manifest.exportedAt; tableCount=$tables.Count; moduleCount=$modules.Count; reportCount=$reportResults.Count; containsPrivateData=$true }
    if (!$SkipZip) {
        $archive = $zipDestination
        Compress-Archive -LiteralPath $outputRoot -DestinationPath $archive -CompressionLevel Optimal
        Write-Output ('Completed ZIP: '+$archive)
    } else { Write-Output ('Completed export directory: '+$outputRoot) }
    Write-Output 'Keep this package private. It contains account and ticket data. No SQL connection password is included.'
} catch {
    if ($transaction) { try { $transaction.Rollback() } catch {} }
    throw
} finally { $connection.Dispose() }
