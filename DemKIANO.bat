@echo off
rem DemKIANO: bam dup de cai du moi thu can thiet roi chay. Khong can quyen quan tri.
rem Phan lenh that nam sau dong danh dau o cuoi, viet bang PowerShell co san cua Windows.
setlocal
title DemKIANO
chcp 65001 >nul
set "DK_BAT=%~f0"
rem PowerShell 7 de lai bien nay lam PowerShell cua Windows khong tim thay lenh cua chinh no
set "PSModulePath="
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:DK_BAT,[Text.Encoding]::UTF8); & ([scriptblock]::Create($t.Substring($t.LastIndexOf('#PS#'))))"
if errorlevel 1 if not defined DEMKIANO_THU pause
exit /b %errorlevel%
#PS#
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch { }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
function Bao($t) { Write-Host "[$(Get-Date -Format HH:mm:ss)] $t" }
$repo = 'ducanhlv142/DemKIANO'; $port = 8765
$nodeBan = 'v26.15.1'; $nodeMa = 'd2547f11d5f9b9d227c73ae32ce7c47ea9acfdf1fe77421268909c5e0c37de1e'
$omrTep = 'Audiveris-5.11.0-windowsConsole-x86_64.msi'; $omrMa = '5f1b4e96a12c53c7da426814b76e599363c4181e291855996e0a6878dda95f71'

# Mọi thứ nằm gọn trong một thư mục; muốn gỡ thì xóa thư mục đó. Tên người dùng có dấu làm Audiveris khó đọc đường dẫn nên khi đó dùng ProgramData.
$kho = Join-Path $env:LOCALAPPDATA 'DemKIANO'
if ($kho -match '[^\x20-\x7e]') { $kho = Join-Path $env:ProgramData 'DemKIANO' }
$tam = Join-Path $kho 'tam'; $log = Join-Path $kho 'cai-dat.log'; $doi = Join-Path $tam 'doi-ban.txt'
New-Item -ItemType Directory -Force $tam | Out-Null
$env:TEMP = $tam; $env:TMP = $tam

function Tai($url, $dich, $ma) {
  for ($i = 1; ; $i++) {
    try {
      Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$dich.tai" -Headers @{ 'User-Agent' = 'DemKIANO' }
      if ($ma -and (Get-FileHash "$dich.tai" -Algorithm SHA256).Hash -ne $ma) { throw 'Tệp tải về không khớp mã kiểm tra.' }
      Move-Item -Force "$dich.tai" $dich; return
    } catch { Remove-Item -Force -ErrorAction SilentlyContinue "$dich.tai"; if ($i -ge 3) { throw "Không tải được $url. $($_.Exception.Message)" }; Start-Sleep 3 }
  }
}
function GiaiNen($z, $g) {
  Xoa $g; New-Item -ItemType Directory -Force $g | Out-Null
  # tar có sẵn từ Windows 10 bản 1803, nhanh hơn Expand-Archive nhiều lần
  $t = "$env:SystemRoot\System32\tar.exe"
  if (Test-Path $t) { & $t -xf $z -C $g; if ($LASTEXITCODE -eq 0) { return }; Xoa $g }
  Expand-Archive -LiteralPath $z -DestinationPath $g -Force
}
function Xoa($d) { if (Test-Path -LiteralPath $d) { Remove-Item -Recurse -Force -LiteralPath $d } }
# Bản đang chạy ở cổng của app: $null nếu không có, chuỗi rỗng nếu là bản cũ chưa biết tự khai
function DangChay { try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 "http://127.0.0.1:$port/"; if ($r.Content -match '<title>DemKIANO') { return "$($r.Headers['x-demkiano-ban'])" } } catch { }; return $null }
# Tắt bản cũ còn chạy. Chỉ đụng tới đúng tiến trình node đang giữ cổng và đang chạy omr\server.mjs.
function TatBanCu {
  $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $c) { return }
  $t = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"
  if ($t.Name -ne 'node.exe' -or $t.CommandLine -notmatch 'omr[\\/]server\.mjs') { throw "Cổng $port đang bị chương trình khác giữ." }
  Bao 'Đang tắt bản cũ còn chạy...'; Set-Content $doi $t.ProcessId -Encoding ASCII
  Stop-Process -Force -Id $t.ProcessId
  for ($i = 0; $i -lt 20 -and (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 250 }
  Start-Sleep 1
}
# Dấu của mã nguồn: đổi một tệp là dấu đổi, kể cả khi lấy bản mới bằng git pull hay tự sửa mã.
function VanTay($app) {
  $ds = @('src', 'public', 'omr', 'scripts', 'vendor' | Where-Object { Test-Path "$app\$_" } | ForEach-Object { Get-ChildItem -Recurse -File -LiteralPath "$app\$_" })
  $ds += @('index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts' | Where-Object { Test-Path "$app\$_" } | ForEach-Object { Get-Item -LiteralPath "$app\$_" })
  $goc = (Get-Item -LiteralPath $app).FullName.TrimEnd('\').Length
  $dong = $ds | Where-Object { $_.FullName -notmatch '\\public\\pdfjs\\' } | ForEach-Object { $_.FullName.Substring($goc) + ' ' + (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash } | Sort-Object
  $sha = [Security.Cryptography.SHA256]::Create()
  return [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($dong -join "`n"))).Replace('-', '').Substring(0, 16).ToLower()
}

function TimNode {
  $n = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($n) { try { $v = [version]((& $n.Source --version).TrimStart('v')); if ($v -ge [version]'22.13.0' -and (Test-Path (Join-Path (Split-Path $n.Source) 'npm.cmd'))) { return Split-Path $n.Source } } catch { } }
  $d = Join-Path $kho "node-$nodeBan-win-x64"
  if (-not (Test-Path "$d\node.exe")) {
    Bao 'Đang tải Node.js (khoảng 40 MB)...'
    $z = Join-Path $tam 'node.zip'; Tai "https://nodejs.org/dist/$nodeBan/node-$nodeBan-win-x64.zip" $z $nodeMa
    $g = Join-Path $tam 'node'; GiaiNen $z $g
    Move-Item (Join-Path $g "node-$nodeBan-win-x64") $d; Remove-Item -Force $z
  }
  return $d
}
function Dung($app) {
  # Chỉ bỏ qua khi bản dựng đúng là của mã nguồn đang có
  $co = Test-Path "$app\dist\index.html"; $dau = "$app\ban-dung.txt"; $van = VanTay $app
  if ($co -and (Test-Path $dau) -and (Get-Content $dau -TotalCount 1) -eq $van) { return }
  Bao $(if ($co) { 'Mã nguồn đã đổi, đang dựng lại app, khoảng 1 đến 3 phút...' } else { 'Đang dựng app, khoảng 1 đến 3 phút...' })
  $khoa = (Get-FileHash -LiteralPath "$app\package-lock.json" -Algorithm SHA256).Hash; $daCai = "$app\node_modules\demkiano-khoa.txt"
  $lenh = @('npm.cmd run build'); if (-not (Test-Path $daCai) -or (Get-Content $daCai -TotalCount 1) -ne $khoa) { $lenh = @('npm.cmd ci --no-audit --no-fund') + $lenh }
  Push-Location -LiteralPath $app
  try {
    foreach ($l in $lenh) {
      cmd /c "$l >> ""$log"" 2>&1"
      if ($LASTEXITCODE -ne 0) { Get-Content $log -Tail 15 -Encoding UTF8 | Write-Host; throw "Dựng app không thành công. Chi tiết: $log" }
      if ($l -like '* ci *') { Set-Content $daCai $khoa -Encoding ASCII }
    }
    Set-Content $dau $van -Encoding ASCII
  } catch {
    # Mất mạng giữa chừng thì vẫn mở được bản cũ, nhưng phải nói rõ. Phát hành thì không dùng bản cũ.
    if ($env:DEMKIANO_PHAT_HANH -or -not (Test-Path "$app\dist\index.html")) { throw }
    Write-Host "CHÚ Ý: chưa dựng được bản mới nên đang mở BẢN CŨ. $($_.Exception.Message)"
  } finally { Pop-Location }
}
function LayApp {
  $day = Split-Path $env:DK_BAT
  if ((Test-Path "$day\package.json") -and (Test-Path "$day\omr\server.mjs")) { Dung $day; return $day }
  # Chỉ có mình tệp .bat: lấy app từ GitHub, có bản mới thì đổi. Dựng xong bản mới mới bỏ bản cũ.
  $app = Join-Path $kho 'app'; $co = Test-Path "$app\dist\index.html"; $cu = if (Test-Path "$app\ban.txt") { (Get-Content "$app\ban.txt" -TotalCount 1).Trim() } else { '' }
  try { $moi = (Invoke-RestMethod -UseBasicParsing -TimeoutSec 15 "https://api.github.com/repos/$repo/commits/main" -Headers @{ 'User-Agent' = 'DemKIANO' }).sha } catch { if ($co) { return $app }; $moi = 'main' }
  if ($co -and $moi -eq $cu) { return $app }
  try {
    Bao $(if ($co) { 'Có bản DemKIANO mới, đang tải...' } else { 'Đang tải DemKIANO...' })
    $z = Join-Path $tam 'app.zip'; Tai "https://codeload.github.com/$repo/zip/$moi" $z $null
    $g = Join-Path $tam 'app'; GiaiNen $z $g; Remove-Item -Force $z
    $d = (Get-ChildItem -Directory $g | Select-Object -First 1).FullName; Dung $d
    Xoa "$d\node_modules"; Set-Content "$d\ban.txt" $moi -Encoding ASCII
    $bo = Join-Path $tam 'app-cu'; Xoa $bo; if (Test-Path $app) { Move-Item $app $bo }
    Move-Item $d $app; Xoa $bo; Xoa $g
  } catch { if (-not (Test-Path "$app\dist\index.html")) { throw }; Write-Host "Chưa lấy được bản mới, dùng bản đang có. $($_.Exception.Message)" }
  return $app
}
function TimAudiveris {
  $ds = @($env:AUDIVERIS_PATH) + (@($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | Where-Object { $_ } | ForEach-Object { "$_\Audiveris\Audiveris.exe"; "$_\Audiveris\bin\Audiveris.exe" })
  foreach ($p in $ds) { if ($p -and (Test-Path -LiteralPath $p -PathType Leaf)) { return $p } }
  $d = Join-Path $kho 'audiveris'
  if (-not (Test-Path "$d\xong.txt")) {
    Bao 'Đang tải Audiveris để đọc ảnh và PDF (khoảng 85 MB)...'
    $m = Join-Path $tam $omrTep; Tai "https://github.com/Audiveris/audiveris/releases/download/5.11.0/$omrTep" $m $omrMa
    Bao 'Đang giải nén Audiveris...'; Xoa $d
    # /a chỉ giải nén gói cài ra thư mục riêng: không cần quyền quản trị, không ghi vào hệ thống
    $p = Start-Process -Wait -PassThru "$env:SystemRoot\System32\msiexec.exe" -ArgumentList "/a `"$m`" /qn TARGETDIR=`"$d`""
    if ($p.ExitCode -ne 0) { throw "Windows không giải nén được gói Audiveris (mã $($p.ExitCode))." }
    Remove-Item -Force $m; Get-ChildItem "$d\*.msi" | Remove-Item -Force; Set-Content "$d\xong.txt" $omrTep -Encoding ASCII
  }
  return (Get-ChildItem -Recurse -File -LiteralPath $d -Filter 'Audiveris.exe' | Select-Object -First 1).FullName
}

function PhatHanh {
  # Phat-hanh.bat gọi vào đây. Đăng nhập diễn ra trên trang của Cloudflare trong trình duyệt; app không thấy và không lưu mật khẩu.
  $env:Path = "$(TimNode);$env:Path"; $env:WRANGLER_SEND_METRICS = 'false'
  $app = LayApp; Set-Location -LiteralPath $app
  # Bộ đọc ảnh và PDF ngay trong trình duyệt, khoảng 175 MB, chỉ tải lần đầu
  $env:DEMKIANO_MO_HINH = Join-Path $kho 'mo-hinh'; & node.exe "$app\scripts\lay-mo-hinh.mjs" "$app\dist"
  if ($LASTEXITCODE -ne 0) { throw 'Chưa lấy được bộ đọc bản nhạc.' }
  $wr = 'npx.cmd --yes wrangler@4.177.0'; $env:WRANGLER_HIDE_BANNER = 'true'
  Bao 'Đang chuẩn bị công cụ của Cloudflare...'
  cmd /c "$wr whoami --json >nul 2>&1"
  if ($LASTEXITCODE -ne 0) {
    # Đăng nhập bằng mã ngắn: không cần trang localhost nhận kết quả nên tránh được lỗi "No CSRF value available"
    Write-Host ''; Write-Host 'Đăng nhập Cloudflare: trình duyệt sẽ mở một trang của Cloudflare. So mã trên trang đó với mã hiện dưới đây, giống nhau thì bấm đồng ý. Mã chỉ dùng được vài phút.'
    cmd /c "$wr login --device"
    if ($LASTEXITCODE -ne 0) { throw 'Chưa đăng nhập được Cloudflare. Hãy mở https://dash.cloudflare.com, đăng nhập ở đó trước, rồi bấm đúp lại Phat-hanh.bat.' }
  }
  Write-Host 'Đang đưa app lên. Nếu được hỏi tên miền con workers.dev, gõ một tên ngắn rồi Enter.'
  cmd /c "$wr deploy"
  if ($LASTEXITCODE -ne 0) { throw 'Cloudflare chưa nhận bản phát hành. Xem dòng báo lỗi ở trên.' }
  Write-Host ''; Write-Host 'Xong. Địa chỉ công khai là dòng https://....workers.dev ở trên.'
  if (-not $env:DEMKIANO_THU) { Read-Host 'Nhấn Enter để đóng' | Out-Null }
}

try {
  if ($env:DEMKIANO_PHAT_HANH) { PhatHanh; exit 0 }
  Write-Host 'DemKIANO: lần đầu sẽ tự tải mọi thứ cần thiết, bạn không phải làm gì. Các lần sau mở ngay.'
  Set-Content $log (Get-Date) -Encoding UTF8
  $env:Path = "$(TimNode);$env:Path"
  $app = LayApp; $ban = VanTay $app; $chay = DangChay
  if ($null -ne $chay) {
    if ($chay -eq $ban) { Write-Host 'DemKIANO đang chạy sẵn, mở lại trang.'; Start-Process "http://localhost:$port/mo"; exit 0 }
    TatBanCu
  }
  try { $env:AUDIVERIS_PATH = TimAudiveris } catch { Write-Host "Chưa cài được Audiveris nên phần đọc ảnh và PDF tạm chưa dùng được; các phần khác vẫn chạy. $($_.Exception.Message)" }
  if (Test-Path $doi) { Remove-Item -Force $doi }
  $env:DEMKIANO_PORT = "$port"; $env:DEMKIANO_DAU = $ban; Bao 'Đang mở DemKIANO trong trình duyệt...'
  & node.exe "$app\omr\server.mjs" --open
  $ma = $LASTEXITCODE
  # Bị bản mới hơn thay chỗ: cửa sổ này tự đóng, không báo lỗi
  if (Test-Path $doi) { exit 0 }
  exit $ma
} catch { Write-Host ''; Write-Host "Chưa chạy được: $($_.Exception.Message)"; Write-Host 'Hãy kiểm tra mạng rồi bấm đúp lại tệp này. Phần đã tải xong được giữ lại.'; exit 1 }
