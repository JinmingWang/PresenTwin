Unicode true
RequestExecutionLevel user
Name "PresenTwin"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "PresenTwin"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "PresenTwin installer"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright (c) 2026 JinmingWang"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\PresenTwin"
InstallDirRegKey HKCU "Software\PresenTwin" "InstallDir"
Icon "payload/assets/PresenTwin.ico"
AutoCloseWindow true
ShowInstDetails nevershow
Page directory
Page instfiles
SetCompressor /SOLID lzma
!include "LogicLib.nsh"
!include "x64.nsh"

Section
    SetShellVarContext current
    ; A versioned executable permits an upgrade while a presentation is open.
    SetOutPath "$INSTDIR\.helpers"
    SetOverwrite off
    ${If} ${IsNativeARM64}
        StrCpy $2 "$OUTDIR\${ARM64}.exe"
        File /oname=${ARM64}.exe "helpers/arm64/presentwin.exe"
    ${ElseIf} ${IsNativeAMD64}
        StrCpy $2 "$OUTDIR\${AMD64}.exe"
        File /oname=${AMD64}.exe "helpers/x64/presentwin.exe"
    ${Else}
        MessageBox MB_ICONSTOP "PresenTwin requires 64-bit Windows on Intel, AMD or ARM."
        SetErrorLevel 1
        Abort
    ${EndIf}
    SetOverwrite on
    SetOutPath "$INSTDIR"
    File "payload/PresenTwin.html"
    File "payload/LICENSE"
    File "payload/GO-LICENSE.txt"
    File /r "payload/assets"
    IfFileExists "$INSTDIR\settings.json" shortcuts
    SetOverwrite off
    File /r "payload/examples"
    File /r "payload/projects"
    File "payload/settings.json"
    SetOverwrite on
shortcuts:
    CreateShortCut "$SMPROGRAMS\PresenTwin.lnk" "$2" '--workspace "$INSTDIR"' "$INSTDIR\assets\PresenTwin.ico"
    CreateShortCut "$DESKTOP\PresenTwin.lnk" "$2" '--workspace "$INSTDIR"' "$INSTDIR\assets\PresenTwin.ico"
    WriteRegStr HKCU "Software\PresenTwin" "InstallDir" "$INSTDIR"
    Exec '"$2" --workspace "$INSTDIR"'
SectionEnd
