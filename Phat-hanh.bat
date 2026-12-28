@echo off
rem Dua DemKIANO len dia chi cong khai bang tai khoan Cloudflare cua ban. Chi chay khi ban bam dup.
setlocal
chcp 65001 >nul
set DEMKIANO_PHAT_HANH=1
for %%F in ("%~dp0DemKIANO.bat" "%LOCALAPPDATA%\DemKIANO\app\DemKIANO.bat" "%ProgramData%\DemKIANO\app\DemKIANO.bat") do if exist %%F (
  call %%F
  exit /b
)
echo Hay bam dup DemKIANO.bat mot lan truoc, roi mo lai tep nay.
pause
