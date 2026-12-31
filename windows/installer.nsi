; SPDX-License-Identifier: AGPL-3.0-or-later
Unicode true
!include "MUI2.nsh"
Name "Scottish Mines"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Scottish Mines"
RequestExecutionLevel user
SetCompressor lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ScottishMines"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-SCOTTISH-MINES.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\ScottishMines.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Scottish Mines.lnk" "$INSTDIR\ScottishMines.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Scottish Mines.lnk" "$INSTDIR\ScottishMines.exe" "" "$INSTDIR\resources\app\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Scottish Mines"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Scottish Mines.lnk"
  Delete "$DESKTOP\Scottish Mines.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Scottish Mines"
  DeleteRegKey HKCU "${UKEY}"
SectionEnd
