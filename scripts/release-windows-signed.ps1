<#
.SYNOPSIS
  Builds the Windows installers on this machine, Authenticode-signed with the Certum cloud
  certificate, and replaces the unsigned Windows assets of the tag's draft GitHub release.

.DESCRIPTION
  The certificate's key lives in Certum's SimplySign cloud and is unlocked from SimplySign Desktop
  with a code from the maintainer's phone, so signing cannot run in CI. A `v*` tag still runs
  release.yml as before (all platforms, unsigned Windows installers, draft release); this script
  then, on the tagged commit:

    1. checks: version matches the tag, HEAD is the tag, clean tree, the draft has the Windows
       installers, the certificate is in Cert:\CurrentUser\My, and one canary signature, so a
       locked SimplySign session fails before the long build;
    2. runs `tauri build --bundles nsis,msi` with a config overlay whose bundle.windows.signCommand
       is scripts/sign.ps1: Tauri signs the app exe, the uninstaller, the NSIS plugins, the
       setup.exe and the MSI;
    3. verifies the setup.exe and the MSI, and every exe/dll inside them (unpacked with 7-Zip and
       `msiexec /a`): valid signature, our certificate, timestamp present; and the 25 MB budget;
    4. uploads both over the draft's unsigned copies (same asset names as release.yml).

  Publishing the draft stays manual: packaging.yml renders the winget manifest from the MSI's
  sha256 at publish time, so the signed files must be in the draft before it is published.

  -NoUpload builds and verifies only; such a dry run warns (instead of failing) when HEAD is not
  the tag or the tree is not clean.

  Prerequisites: PowerShell 7, Rust stable (MSVC), Node + pnpm, the Windows SDK (signtool), 7-Zip
  (`winget install 7zip.7zip`), the GitHub CLI logged in with write access, SimplySign Desktop
  running and logged in.

.EXAMPLE
  ./scripts/release-windows-signed.ps1
  ./scripts/release-windows-signed.ps1 -NoUpload
#>
#requires -Version 7
param(
    [string] $Tag,
    [string] $Thumbprint,
    [switch] $NoUpload
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$desktopDir = Join-Path $root 'apps\desktop'
$tauriDir = Join-Path $desktopDir 'src-tauri'
$tauriConf = Get-Content (Join-Path $tauriDir 'tauri.conf.json') -Raw | ConvertFrom-Json
$version = $tauriConf.version
if (-not $Tag) { $Tag = "v$version" }
$cargoTarget = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { Join-Path $tauriDir 'target' }
$bundleDir = Join-Path $cargoTarget 'release\bundle'
$codeSigningOid = '1.3.6.1.5.5.7.3.3'
$sizeBudget = 25MB   # docs/01-requirements.md › Boyut, also checked in release.yml

function Write-Step([string] $Text) { Write-Host "==> $Text" -ForegroundColor Cyan }

function Invoke-Checked([string] $Step, [scriptblock] $Command) {
    $global:LASTEXITCODE = 0
    $out = & $Command
    if ($LASTEXITCODE -ne 0) { throw "$Step failed (exit code $LASTEXITCODE)" }
    $out
}

function Test-OurSignature([string] $File, [string] $ExpectedThumbprint) {
    if (-not (Test-Path -LiteralPath $File)) { throw "verify: file not found: $File" }
    $sig = Get-AuthenticodeSignature -LiteralPath $File
    if ($sig.Status -ne 'Valid') { throw "verify: $File signature is $($sig.Status): $($sig.StatusMessage)" }
    if ($sig.SignerCertificate.Thumbprint -ne $ExpectedThumbprint) {
        throw "verify: $File is signed by $($sig.SignerCertificate.Subject), not by the release certificate"
    }
    if (-not $sig.TimeStamperCertificate) { throw "verify: $File has no timestamp" }
    Write-Host "  ok  $File"
}

function Test-AllInside([string] $Dir, [string] $Label, [string] $ExpectedThumbprint) {
    $files = @(Get-ChildItem -LiteralPath $Dir -Recurse -File -Include *.exe, *.dll)
    if (-not ($files | Where-Object Extension -eq '.exe')) { throw "verify: no exe found inside $Label" }
    foreach ($f in $files) { Test-OurSignature $f.FullName $ExpectedThumbprint }
    Write-Host "  $($files.Count) files inside $Label checked"
}

$envSet = [Collections.Generic.List[string]]::new()
$tempDirs = [Collections.Generic.List[string]]::new()
Push-Location $root
try {
    # --- 1. Checks --------------------------------------------------------------------------------
    Write-Step "checks for $Tag"

    if ($Tag -ne "v$version") { throw "tag $Tag does not match tauri.conf.json version $version" }
    function Assert-ReleaseTree([string] $Problem) {
        if ($NoUpload) { Write-Warning "$Problem (dry run: building the current tree)" } else { throw $Problem }
    }
    $head = Invoke-Checked 'git rev-parse HEAD' { git -C $root rev-parse HEAD }
    $global:LASTEXITCODE = 0
    $tagCommit = git -C $root rev-parse --verify --quiet "$Tag^{commit}"
    if ($LASTEXITCODE -ne 0 -or -not $tagCommit) { Assert-ReleaseTree "tag $Tag does not exist locally; run: git fetch --tags" }
    elseif ($tagCommit -ne $head) { Assert-ReleaseTree "HEAD ($head) is not the commit of $Tag ($tagCommit); run: git checkout $Tag" }
    # Changed tracked files, and untracked files where the build picks them up; untracked notes
    # elsewhere (tasks/, promo/) do not matter.
    $dirty = @(Invoke-Checked 'git status' { git -C $root status --porcelain } | Where-Object {
            $_ -notlike '`?`? *' -or $_ -match '^\?\? (apps|packages|tools-spec|scripts)/'
        })
    if ($dirty) { Assert-ReleaseTree "working tree differs from the tag; a signed release must match it exactly:`n$($dirty -join "`n")" }

    $assetSetup = "Kotilo.Kit_$($version)_x64-setup.exe"
    $assetMsi = "Kotilo.Kit_$($version)_x64_en-US.msi"
    if (-not $NoUpload) {
        $release = Invoke-Checked 'gh release view' { gh release view $Tag --json isDraft,assets } | ConvertFrom-Json
        if (-not $release.isDraft) { throw "release $Tag is already published; signed assets go into the draft before publishing" }
        $names = @($release.assets | ForEach-Object name)
        foreach ($n in @($assetSetup, $assetMsi)) {
            if ($names -notcontains $n) { throw "draft $Tag has no $n yet; wait for the Release workflow to finish" }
        }
    }

    if (-not (Get-Command pwsh -ErrorAction SilentlyContinue)) {
        throw 'signing needs PowerShell 7 (pwsh) on PATH: winget install Microsoft.PowerShell'
    }
    $sevenZip = (Get-Command 7z -ErrorAction SilentlyContinue).Source
    if (-not $sevenZip) { $sevenZip = Join-Path $env:ProgramFiles '7-Zip\7z.exe' }
    if (-not (Test-Path $sevenZip)) { throw '7-Zip is needed to check the files inside the installer: winget install 7zip.7zip' }

    if (-not $Thumbprint) { $Thumbprint = $env:KIT_SIGN_THUMBPRINT }
    if (-not $Thumbprint) {
        $now = Get-Date
        $certs = @(Get-ChildItem Cert:\CurrentUser\My | Where-Object {
                $_.HasPrivateKey -and $_.NotAfter -gt $now -and $_.NotBefore -le $now -and
                ($_.EnhancedKeyUsageList | Where-Object { $_.ObjectId -eq $codeSigningOid }) -and
                $_.Subject -like '*Open Source Developer*'
            })
        if ($certs.Count -eq 0) {
            throw 'no valid Open Source Developer code-signing certificate in Cert:\CurrentUser\My; is SimplySign Desktop running and logged in?'
        }
        if ($certs.Count -gt 1) {
            throw "several code-signing certificates found; pass -Thumbprint:`n$(($certs | ForEach-Object { "$($_.Thumbprint)  $($_.Subject)  until $($_.NotAfter)" }) -join "`n")"
        }
        $Thumbprint = $certs[0].Thumbprint
    }
    # certmgr copies thumbprints with invisible marks (U+200E); keep only hex digits.
    $Thumbprint = $Thumbprint.ToUpperInvariant() -replace '[^0-9A-F]', ''
    $cert = Get-Item "Cert:\CurrentUser\My\$Thumbprint" -ErrorAction SilentlyContinue
    if (-not $cert) { throw "certificate $Thumbprint not found in Cert:\CurrentUser\My" }
    Write-Host "  certificate: $($cert.Subject), valid until $($cert.NotAfter)"

    if ($env:KIT_SIGN_THUMBPRINT -ne $Thumbprint) {
        $env:KIT_SIGN_THUMBPRINT = $Thumbprint
        $envSet.Add('KIT_SIGN_THUMBPRINT')
    }
    if (-not $env:KIT_SIGN_TIMESTAMP_URL) {
        $env:KIT_SIGN_TIMESTAMP_URL = 'http://time.certum.pl'
        $envSet.Add('KIT_SIGN_TIMESTAMP_URL')
    }
    $signScript = Join-Path $root 'scripts\sign.ps1'

    # Canary: one signature on a throwaway script of our own, so a logged-out SimplySign session
    # shows up now and not after the Rust build.
    Write-Step 'canary signature (SimplySign may ask for the code from your phone)'
    $canaryDir = Join-Path ([IO.Path]::GetTempPath()) 'kotilo-kit-sign-canary'
    New-Item -ItemType Directory -Force $canaryDir | Out-Null
    $tempDirs.Add($canaryDir)
    $canary = Join-Path $canaryDir 'canary.ps1'
    [IO.File]::WriteAllText($canary, "# Kotilo Kit signing canary $(Get-Date -Format o)`r`n")
    Invoke-Checked 'canary signature' { pwsh -NoProfile -NonInteractive -File $signScript $canary }
    Test-OurSignature $canary $Thumbprint

    # --- 2. Signed build ----------------------------------------------------------------------------
    Write-Step 'install dependencies'
    Invoke-Checked 'pnpm install' { pnpm install --frozen-lockfile }

    Write-Step 'build (signed): tauri build --bundles nsis,msi'
    # PowerShell 7, not Windows PowerShell, and no `-ExecutionPolicy Bypass` (endpoint security tools
    # flag it): PowerShell 7 defaults to RemoteSigned, which runs a local script.
    $overlay = [ordered]@{
        bundle = [ordered]@{
            windows = [ordered]@{
                signCommand = [ordered]@{
                    cmd  = 'pwsh'
                    args = @('-NoProfile', '-NonInteractive', '-File', $signScript, '%1')
                }
            }
        }
    }
    $overlayDir = Join-Path ([IO.Path]::GetTempPath()) 'kotilo-kit-sign-overlay'
    New-Item -ItemType Directory -Force $overlayDir | Out-Null
    $tempDirs.Add($overlayDir)
    $overlayPath = Join-Path $overlayDir 'tauri.sign.json'
    [IO.File]::WriteAllText($overlayPath, ($overlay | ConvertTo-Json -Depth 6))

    # Old bundles of another version must not be picked up below.
    if (Test-Path $bundleDir) { Remove-Item $bundleDir -Recurse -Force }
    Push-Location $desktopDir
    try {
        Invoke-Checked 'tauri build' { pnpm tauri build --bundles 'nsis,msi' --config $overlayPath }
    } finally { Pop-Location }

    # --- 3. Verify ----------------------------------------------------------------------------------
    Write-Step 'verify'
    $setup = Join-Path $bundleDir "nsis\Kotilo Kit_$($version)_x64-setup.exe"
    $msi = Join-Path $bundleDir "msi\Kotilo Kit_$($version)_x64_en-US.msi"
    foreach ($f in @($setup, $msi)) {
        Test-OurSignature $f $Thumbprint
        $size = (Get-Item -LiteralPath $f).Length
        if ($size -gt $sizeBudget) { throw "verify: $f is $([math]::Round($size / 1MB, 1)) MB, larger than 25 MB" }
        Write-Host "  $([math]::Round($size / 1MB, 1)) MB  $f"
    }

    # What ships is what counts: Tauri signs copies (target\release\*.exe stays unsigned), so unpack
    # both installers and check every exe/dll in them, the NSIS plugins included.
    $unpackNsis = Join-Path ([IO.Path]::GetTempPath()) 'kotilo-kit-verify-nsis'
    $unpackMsi = Join-Path ([IO.Path]::GetTempPath()) 'kotilo-kit-verify-msi'
    foreach ($d in @($unpackNsis, $unpackMsi)) {
        Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue
        $tempDirs.Add($d)
    }
    Invoke-Checked 'unpack setup.exe' { & $sevenZip x -y -bso0 -bsp0 "-o$unpackNsis" $setup }
    Test-AllInside $unpackNsis 'setup.exe' $Thumbprint
    # Administrative install: extracts the MSI's files without installing anything.
    $p = Start-Process msiexec.exe -ArgumentList @('/a', "`"$msi`"", '/qn', "TARGETDIR=`"$unpackMsi`"") -Wait -PassThru
    if ($p.ExitCode -ne 0) { throw "msiexec /a failed (exit code $($p.ExitCode))" }
    Test-AllInside $unpackMsi 'the MSI' $Thumbprint

    # --- 4. Upload ----------------------------------------------------------------------------------
    if ($NoUpload) {
        Write-Step 'done (-NoUpload): signed installers'
        Write-Host "  $setup"
        Write-Host "  $msi"
        return
    }

    Write-Step "upload to draft $Tag"
    $work = Join-Path ([IO.Path]::GetTempPath()) 'kotilo-kit-signed-upload'
    Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Force $work | Out-Null
    $tempDirs.Add($work)
    # Same names as release.yml: GitHub turns the space in "Kotilo Kit" into a dot.
    Copy-Item -LiteralPath $setup (Join-Path $work $assetSetup)
    Copy-Item -LiteralPath $msi (Join-Path $work $assetMsi)
    Invoke-Checked 'gh release upload' { gh release upload $Tag (Join-Path $work $assetSetup) (Join-Path $work $assetMsi) --clobber }

    Write-Step "done: $Tag draft now has the signed Windows installers"
    Write-Host "  Check the draft, then publish it: gh release edit $Tag --draft=false"
} finally {
    foreach ($name in $envSet) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
    foreach ($d in $tempDirs) { Remove-Item $d -Recurse -Force -ErrorAction SilentlyContinue }
    Pop-Location
}
