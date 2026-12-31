# Local-only alias: http://app.northwindpay.com -> 127.0.0.1:5001
# The 5001 gateway (lab/northwindpay/gateway.py) serves the Northwind Payments
# mirror for Host app.northwindpay.com, and WebSecBench for 127.0.0.1:5001.
# Requires an elevated PowerShell (it edits the hosts file and adds a netsh portproxy rule).
# Usage: powershell -ExecutionPolicy Bypass -File demo\local_alias.ps1 -Action install|remove|status
param(
    [ValidateSet("install", "remove", "status")]
    [string]$Action = "status"
)

$ErrorActionPreference = "Stop"
$Domain   = "app.northwindpay.com"
$Hosts    = Join-Path $env:SystemRoot "System32\drivers\etc\hosts"
$Marker   = "# WebSecBench local alias"
$Listen   = 80
$Connect  = 5001

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    (New-Object Security.Principal.WindowsPrincipal($id)).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-HostsMatch {
    if (-not (Test-Path $Hosts)) { return @() }
    @(Get-Content -Path $Hosts -Encoding ASCII | Where-Object {
        $_ -match "(^|\s)$([regex]::Escape($Domain))(\s|$)" -or $_ -eq $Marker
    })
}

function Get-ProxyRule {
    @(netsh interface portproxy show v4tov4 | Where-Object {
        $_ -match "^\s*127\.0\.0\.1\s+$Listen\s+127\.0\.0\.1\s+$Connect\s*$"
    })
}

if ($Action -eq "status") {
    $h = Get-HostsMatch
    $p = Get-ProxyRule
    Write-Output ("hosts entry : " + $(if ($h.Count) { $h -join " | " } else { "missing" }))
    Write-Output ("portproxy   : " + $(if ($p.Count) { "$Listen -> $Connect present" } else { "missing" }))
    exit 0
}

if (-not (Test-Admin)) {
    Write-Error "Cần quyền Administrator. Chạy lại bằng PowerShell với quyền quản trị."
    exit 1
}

if ($Action -eq "install") {
    $backup = Join-Path $PSScriptRoot ("hosts.backup." + (Get-Date -Format "yyyyMMdd-HHmmss"))
    Copy-Item -Path $Hosts -Destination $backup -Force

    $current = @(Get-Content -Path $Hosts -Encoding ASCII)
    $kept = @($current | Where-Object {
        -not ($_ -match "(^|\s)$([regex]::Escape($Domain))(\s|$)" -or $_ -eq $Marker)
    })
    $new = @($kept) + @("", "$Marker", "127.0.0.1`t$Domain")
    Set-Content -Path $Hosts -Value $new -Encoding ASCII

    netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=$Listen 2>$null | Out-Null
    netsh interface portproxy add v4tov4 listenaddress=127.0.0.1 listenport=$Listen connectaddress=127.0.0.1 connectport=$Connect | Out-Null
    ipconfig /flushdns | Out-Null

    Write-Output "Installed: http://$Domain -> http://127.0.0.1:$Connect"
    Write-Output "Hosts backup: $backup"
}

if ($Action -eq "remove") {
    $current = @(Get-Content -Path $Hosts -Encoding ASCII)
    $kept = @($current | Where-Object {
        -not ($_ -match "(^|\s)$([regex]::Escape($Domain))(\s|$)" -or $_ -eq $Marker)
    })
    Set-Content -Path $Hosts -Value $kept -Encoding ASCII
    netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=$Listen 2>$null | Out-Null
    ipconfig /flushdns | Out-Null
    Write-Output "Removed local alias for $Domain"
}
