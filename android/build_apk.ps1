# 一键构建：同步到 ASCII 路径 -> 烤入最新单文件 -> 编译 -> 复制 APK 回来
#
# 用法（在 D:\mingyue\文字修仙 下）：
#   powershell -ExecutionPolicy Bypass -File android\build_apk.ps1
#
# 为什么要绕一圈：
#   AGP 拒绝含非 ASCII 字符的项目路径（"文字修仙" 四个字就会报
#   Your project path contains non-ASCII characters），
#   所以真正编译发生在 D:\android-build\xuanheng。

$ErrorActionPreference = 'Stop'

$Root      = Split-Path -Parent $PSScriptRoot          # D:\mingyue\文字修仙
$Src       = Join-Path $Root 'android'
$Build     = 'D:\android-build\xuanheng'
$Toolchain = 'D:\android-toolchain'
$DistHtml  = Join-Path $Root 'dist\玄衡界.html'
$Node      = 'C:\Users\Administrator\nodejs\node.exe'
$Gradle    = Join-Path $Toolchain 'gradle-8.9\bin\gradle.bat'
$ApkOut    = Join-Path $Root '玄衡界.apk'

$env:JAVA_HOME        = Join-Path $Toolchain 'jdk-17.0.2'
$env:ANDROID_HOME     = Join-Path $Toolchain 'sdk'
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path             = "$env:JAVA_HOME\bin;$env:Path"

Write-Host '[1/4] 生成单文件（若 dist 缺失或想强制刷新，取消下一行注释）'
if (-not (Test-Path $DistHtml)) {
    if (-not (Test-Path $Node)) { throw "找不到 node：$Node" }
    & $Node (Join-Path $Root 'tools\build_single.mjs')
}
if (-not (Test-Path $DistHtml)) { throw "缺少单文件：$DistHtml" }

Write-Host '[2/4] 同步工程到 ASCII 路径'
if (Test-Path $Build) { Remove-Item $Build -Recurse -Force }
New-Item -ItemType Directory -Force -Path $Build | Out-Null
robocopy $Src $Build /E /XD .gradle build .idea /XF *.apk /NFL /NDL /NJH /NJS /NP | Out-Null

# app/build.gradle 里的 syncGameHtml 任务按 projectDir 相对找 ../../dist\玄衡界.html，
# 镜像里 $Build 对应 android 目录，所以镜像的上一级就是 D:\android-build，
# 把 dist 放到那里，gradle 任务才能命中（否则会报「找不到游戏本体」）。
$MirrorDist = Join-Path (Split-Path -Parent $Build) 'dist'
New-Item -ItemType Directory -Force -Path $MirrorDist | Out-Null
Copy-Item $DistHtml (Join-Path $MirrorDist '玄衡界.html') -Force

Write-Host '[3/4] 烤入最新游戏本体'
Copy-Item $DistHtml (Join-Path $Build 'app\src\main\assets\www\index.html') -Force
$html = Get-Content (Join-Path $Build 'app\src\main\assets\www\index.html') -Raw -Encoding UTF8
if ($html -match 'src="js/|href="css/') { throw '单文件里还残留外链，先修 build_single.mjs' }
Write-Host ("      assets = {0:N1} KB, 含「待沉淀」{1} 处" -f ((Get-Item (Join-Path $Build 'app\src\main\assets\www\index.html')).Length / 1KB), ([regex]::Matches($html, '待沉淀').Count))

Write-Host '[4/4] 编译'
Push-Location $Build
try {
    & $Gradle assembleDebug --no-daemon --console=plain
    if ($LASTEXITCODE -ne 0) { throw "gradle 失败（退出码 $LASTEXITCODE）" }
} finally {
    Pop-Location
}

$apk = Join-Path $Build 'app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $apk)) { throw "没找到产物：$apk" }
Copy-Item $apk $ApkOut -Force
$mb = [math]::Round((Get-Item $ApkOut).Length / 1MB, 2)
Write-Host ""
Write-Host ("完成：{0}  ({1} MB)" -f $ApkOut, $mb) -ForegroundColor Green
