<#
.SYNOPSIS
  Authenticode-signs files with a code-signing certificate from the current user's store.

.DESCRIPTION
  Used by scripts/release-windows-signed.ps1 as Tauri's bundle.windows.signCommand: Tauri calls it
  once per file (the app exe, the uninstaller, the NSIS plugins, the setup.exe and the MSI).

  Environment:
    KIT_SIGN_THUMBPRINT     SHA-1 thumbprint of the code-signing certificate. Unset: a warning is
                            printed and nothing is signed (exit code 0).
    KIT_SIGN_TIMESTAMP_URL  RFC 3161 timestamp server (default http://time.certum.pl).
    KIT_SIGNTOOL            Full path to signtool.exe (default: PATH, then the newest Windows SDK).

  The Certum key lives in SimplySign's cloud: SimplySign Desktop must be running and logged in.

.EXAMPLE
  $env:KIT_SIGN_THUMBPRINT = '6BDC...'; ./scripts/sign.ps1 path\to\file.exe
#>
param(
    [Parameter(Mandatory = $true, ValueFromRemainingArguments = $true)]
    [string[]] $Path
)

$ErrorActionPreference = 'Stop'

$thumbprint = $env:KIT_SIGN_THUMBPRINT
if ([string]::IsNullOrWhiteSpace($thumbprint)) {
    Write-Warning "sign: KIT_SIGN_THUMBPRINT is not set; leaving unsigned: $($Path -join ', ')"
    exit 0
}

$timestampUrl = if ($env:KIT_SIGN_TIMESTAMP_URL) { $env:KIT_SIGN_TIMESTAMP_URL } else { 'http://time.certum.pl' }

function Find-SignTool {
    if ($env:KIT_SIGNTOOL) {
        if (-not (Test-Path $env:KIT_SIGNTOOL)) { throw "sign: KIT_SIGNTOOL not found: $env:KIT_SIGNTOOL" }
        return $env:KIT_SIGNTOOL
    }
    $onPath = Get-Command signtool.exe -ErrorAction SilentlyContinue
    if ($onPath) { return $onPath.Source }
    $hostArch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
    $kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
    $found = Get-ChildItem -Path $kits -Directory -Filter '10.*' -ErrorAction SilentlyContinue |
        Sort-Object { [version]$_.Name } -Descending |
        ForEach-Object { Join-Path $_.FullName "$hostArch\signtool.exe" } |
        Where-Object { Test-Path $_ } |
        Select-Object -First 1
    if (-not $found) { throw 'sign: signtool.exe not found (install the Windows SDK or set KIT_SIGNTOOL)' }
    return $found
}

$signtool = Find-SignTool
foreach ($file in $Path) {
    if (-not (Test-Path -LiteralPath $file)) { throw "sign: file not found: $file" }
    & $signtool sign /sha1 $thumbprint /fd SHA256 /tr $timestampUrl /td SHA256 /q $file
    if ($LASTEXITCODE -ne 0) { throw "sign: signtool failed ($LASTEXITCODE) for $file" }
    Write-Host "sign: signed $file"
}
