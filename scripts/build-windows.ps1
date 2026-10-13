<#
.SYNOPSIS
Build the Windows NSIS and MSI installers using the project's Tauri CLI.
.EXAMPLE
.\scripts\build-windows.ps1
.EXAMPLE
.\scripts\build-windows.ps1 -Target aarch64-pc-windows-msvc -SkipInstall
#>
[CmdletBinding()]
param(
    [string]$Target,
    [switch]$SkipInstall,
    [switch]$CheckOnly,
    [switch]$Help
)
$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error 'Node.js 22+ is required. Install it and add node to PATH.'
    exit 1
}
$BuildArguments = @((Join-Path $PSScriptRoot 'build-installers.mjs'), 'windows')
if ($Target) { $BuildArguments += @('--target', $Target) }
if ($SkipInstall) { $BuildArguments += '--skip-install' }
if ($CheckOnly) { $BuildArguments += '--check-only' }
if ($Help) { $BuildArguments += '--help' }
& node @BuildArguments
exit $LASTEXITCODE
