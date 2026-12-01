$path = $args[0];
if (-not $path -or -not (Test-Path -LiteralPath $path -PathType Container)) {
    throw 'Provide the installed original game folder: npm.cmd run import:win -- "C:\Games\Little Big Adventure 2"'
}
$path = (Resolve-Path -LiteralPath $path).Path
Set-Location (Join-Path $PSScriptRoot '../..')

npm.cmd run unpack -- "$path"
if (-not $?) {throw "Failed to unpack"}

npm.cmd run convert -- "$path" music 128 128
if (-not $?) {throw "Failed to convert music"}

npm.cmd run convert -- "$path" samples 128
if (-not $?) {throw "Failed to convert samples"}

npm.cmd run convert -- "$path" voice 128
if (-not $?) {throw "Failed to convert voices"}

npm.cmd run convert -- "$path" video
if (-not $?) {throw "Failed to convert video"}
