param(
    [Parameter(Mandatory=$true)][string]$ZipPath,
    [switch]$ValidateOnly
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$zip = (Resolve-Path -LiteralPath $ZipPath).Path
if ([IO.Path]::GetExtension($zip) -ne '.zip') { throw 'Expected an export ZIP.' }
$id = (Get-Date -Format 'yyyyMMddHHmmss') + '_' + [Guid]::NewGuid().ToString('N').Substring(0,8)
$target = Join-Path $project "migration\private\refresh-$id"
[void][IO.Directory]::CreateDirectory($target)
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($zip)
try {
    $prefix = [IO.Path]::GetFullPath($target) + [IO.Path]::DirectorySeparatorChar
    foreach ($entry in $archive.Entries) {
        $destination = [IO.Path]::GetFullPath((Join-Path $target $entry.FullName))
        if (!$destination.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe path in ZIP.' }
    }
} finally { $archive.Dispose() }
[IO.Compression.ZipFile]::ExtractToDirectory($zip, $target)
$bundles = @(Get-ChildItem -LiteralPath $target -Filter export-info.json -Recurse -File)
if ($bundles.Count -ne 1) { throw 'Expected exactly one portable export package.' }
$bundle = $bundles[0].DirectoryName
$info = Get-Content -LiteralPath $bundles[0].FullName -Raw | ConvertFrom-Json
if ($info.format -ne 'bmt-neon-portable-v1') { throw 'Unsupported export format.' }
foreach ($required in @('source-columns.json','relational-metadata.json','sqlserver-export/manifest.json','expected-reports/manifest.json')) {
    if (!(Test-Path -LiteralPath (Join-Path $bundle $required))) { throw "Missing $required" }
}
if ($ValidateOnly) { Write-Host "ZIP structure valid. Extracted privately to $bundle. No Neon connection or data changes performed."; return }
$envFile = Join-Path $project '.env.neon.local'
if (!(Test-Path -LiteralPath $envFile)) { throw 'Missing private .env.neon.local connection file.' }
$previousBundle = $env:EXPORT_BUNDLE_DIR
$previousSchema = $env:MIGRATION_SCHEMA
$previousReplace = $env:REPLACE_SCHEMA
Push-Location $project
try {
    $env:REPLACE_SCHEMA = $null
    Write-Host '1. Tao ban moi tren Neon'
    Write-Host '2. Ghi de ban hien co tren Neon'
    do { $mode = Read-Host 'Chon 1 hoac 2' } while ($mode -notin @('1','2'))
    $replaceTarget = $null
    $newSchema = $null
    if ($mode -eq '1') {
        do {
            $newSchema = (Read-Host 'Nhap ten schema moi (vi du bmt_20261214)').Trim()
            $validName = $newSchema -cmatch '^bmt(?:_[a-z0-9_]{1,59})?$' -and $newSchema -cnotmatch '^bmt_(archive_|fixture$)'
            if (!$validName) { Write-Host 'Ten phai bat dau bang bmt_, dung chu thuong a-z, so, dau _, toi da 63 ky tu. Khong dung bmt_archive_* hoac bmt_fixture.' }
        } while (!$validName)
    }
    if ($mode -eq '2') {
        $rawTargets = & node "--env-file=$envFile" scripts/neon-import-targets.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Cannot list Neon targets.' }
        $targets = @(($rawTargets -join "`n") | ConvertFrom-Json)
        if (!$targets.Count) { throw 'No managed Neon schema available to replace.' }
        for ($i=0; $i -lt $targets.Count; $i++) {
            Write-Host "$($i+1). $($targets[$i].database) / $($targets[$i].schema)"
        }
        $choice = 0
        do {
            $answer = Read-Host 'Chon so cua schema can ghi de'
            $valid = [int]::TryParse($answer, [ref]$choice)
        } while (!$valid -or $choice -lt 1 -or $choice -gt $targets.Count)
        $replaceTarget = $targets[$choice-1].schema
        Write-Host "Se thay du lieu cua $replaceTarget bang noi dung ZIP. Hay tam dung nhap lieu web den khi hoan tat."
        $confirmation = Read-Host "Nhap dung ten $replaceTarget de xac nhan (Enter de huy)"
        if ($confirmation -cne $replaceTarget) { Write-Host 'Da huy. Neon khong thay doi.'; return }
    }
    $env:EXPORT_BUNDLE_DIR = $bundle
    Write-Host 'Import se tu ap dung toi uu load DB va cap nhat thong ke truy van cho schema dich.'
    $env:MIGRATION_SCHEMA = if ($newSchema) { $newSchema } else { "bmt_refresh_$id" }
    & node "--env-file=$envFile" scripts/import-neon.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Import failed. Current website database is unchanged.' }
    & node "--env-file=$envFile" scripts/verify-portable-neon.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Verification failed. Do not activate this snapshot. Current website database is unchanged.' }
    if ($replaceTarget) {
        $env:MIGRATION_SCHEMA = $replaceTarget
        $env:REPLACE_SCHEMA = $replaceTarget
        & node "--env-file=$envFile" scripts/import-neon.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Replacement failed and rolled back. Previous target remains intact.' }
        $env:REPLACE_SCHEMA = $null
        & node "--env-file=$envFile" scripts/verify-portable-neon.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Replacement committed but final verification failed. Keep website input paused and inspect verification output.' }
    }
    Write-Host "SUCCESS: uploaded, load-optimized and verified $($env:MIGRATION_SCHEMA)."
    if ($replaceTarget) {
        Write-Host 'Selected schema replaced. A website using that schema now reads the imported data. Previous data archive and staging snapshot retained.'
    } else {
        Write-Host 'Current website database remains unchanged. Activate this snapshot separately after pausing website input.'
    }
    Write-Host "Verification: $(Join-Path $bundle 'neon-verification.json')"
} finally {
    $env:EXPORT_BUNDLE_DIR = $previousBundle
    $env:MIGRATION_SCHEMA = $previousSchema
    $env:REPLACE_SCHEMA = $previousReplace
    Pop-Location
}
