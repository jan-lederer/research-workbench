[CmdletBinding()]
param(
    [ValidateSet('windows', 'linux', 'macos')][string]$Platform = 'windows',
    [string]$Target,
    [string]$Bundles,
    [switch]$SkipInstall,
    [switch]$CheckOnly,
    [switch]$Help
)
$ErrorActionPreference = 'Stop'
$BuildArguments = @((Join-Path $PSScriptRoot 'build.mjs'), $Platform)
if ($Target) { $BuildArguments += @('--target', $Target) }
if ($Bundles) { $BuildArguments += @('--bundles', $Bundles) }
if ($SkipInstall) { $BuildArguments += '--skip-install' }
if ($CheckOnly) { $BuildArguments += '--check-only' }
if ($Help) { $BuildArguments = @((Join-Path $PSScriptRoot 'build.mjs'), '--help') }
& node @BuildArguments
exit $LASTEXITCODE
