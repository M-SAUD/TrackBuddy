$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$metadata = Get-Content -Raw -LiteralPath (Join-Path $repoRoot 'package.json') | ConvertFrom-Json
$makeDirectory = Join-Path $repoRoot 'out/make/squirrel.windows/x64'
$setup = @(Get-ChildItem -LiteralPath $makeDirectory -File -Filter '*Setup.exe')
$packages = @(Get-ChildItem -LiteralPath $makeDirectory -File -Filter '*-full.nupkg')
if ($setup.Count -ne 1 -or $setup[0].Length -eq 0 -or $packages.Count -ne 1) {
    throw 'Expected one non-empty Windows Setup executable and one full Squirrel package.'
}

$release = (Get-Content -Raw -LiteralPath (Join-Path $makeDirectory 'RELEASES')).Trim()
$package = $packages[0]
$packageSha1 = (Get-FileHash -LiteralPath $package.FullName -Algorithm SHA1).Hash
if ($release -ne "$packageSha1 $($package.Name) $($package.Length)") {
    throw 'Squirrel RELEASES does not match the full package name, length, or format checksum.'
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($package.FullName)
$temporaryExe = [System.IO.Path]::GetTempFileName()
try {
    $repositoryLicense = (Get-Content -Raw -LiteralPath (Join-Path $repoRoot 'LICENSE')) -replace '\r\n', "`n"
    $packageLicense = $archive.GetEntry('lib/net45/resources/LICENSE')
    $packageExe = $archive.GetEntry('lib/net45/arham-ledger.exe')
    if (!$packageLicense -or !$packageExe -or !$archive.GetEntry('lib/net45/resources/app.asar')) {
        throw 'The package is missing its license, desktop executable, or app archive.'
    }
    $reader = [System.IO.StreamReader]::new($packageLicense.Open())
    try {
        if (($reader.ReadToEnd() -replace '\r\n', "`n") -cne $repositoryLicense) {
            throw 'The packaged license differs from the repository license.'
        }
    } finally {
        $reader.Dispose()
    }

    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($packageExe, $temporaryExe, $true)
    Push-Location -LiteralPath $repoRoot
    try {
        @'
const assert = require('node:assert/strict');
const { FuseV1Options, FuseVersion, getCurrentFuseWire } = require('@electron/fuses');
const disabled = 0x30;
const enabled = 0x31;
getCurrentFuseWire(process.argv[2]).then(wire => {
  assert.equal(wire.version, FuseVersion.V1);
  for (const [name, expected] of Object.entries({
    RunAsNode: disabled,
    EnableNodeOptionsEnvironmentVariable: disabled,
    EnableNodeCliInspectArguments: disabled,
    EnableCookieEncryption: enabled,
    EnableEmbeddedAsarIntegrityValidation: enabled,
    OnlyLoadAppFromAsar: enabled,
  })) {
    assert.equal(wire[FuseV1Options[name]], expected, 'Unexpected release fuse: ' + name);
  }
}).catch(error => { console.error(error.message); process.exitCode = 1; });
'@ | node - $temporaryExe
        if ($LASTEXITCODE -ne 0) { throw 'The installer contains an executable with unexpected Electron fuses.' }
    } finally {
        Pop-Location
    }
} finally {
    $archive.Dispose()
    Remove-Item -LiteralPath $temporaryExe -ErrorAction SilentlyContinue
}

Write-Output "Verified Windows x64 package for version $($metadata.version)."
$installerSha256 = (Get-FileHash -LiteralPath $setup[0].FullName -Algorithm SHA256).Hash
Write-Output "$installerSha256  $($setup[0].Name)"
