Unicode true
RequestExecutionLevel user
Name "PresenTwin"
OutFile "${OUTPUT}"
Icon "payload/assets/PresenTwin.ico"
AutoCloseWindow true
ShowInstDetails nevershow
Page instfiles
SetCompressor lzma
!include "LogicLib.nsh"
!include "x64.nsh"
Var runtime
Section
    SetShellVarContext current
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "install.py"
    File /r "payload"
    SetOutPath "$PLUGINSDIR\python"
    ${If} ${IsNativeARM64}
        StrCpy $runtime "${VERSION}-arm64"
        File /r "arm64/python/*"
    ${ElseIf} ${IsNativeAMD64}
        StrCpy $runtime "${VERSION}-x64"
        File /r "x64/python/*"
    ${Else}
        MessageBox MB_ICONSTOP "PresenTwin requires 64-bit Windows on Intel, AMD or ARM."
        SetErrorLevel 1
        Abort
    ${EndIf}
    nsExec::ExecToStack '"$PLUGINSDIR\python\python.exe" -I -B "$PLUGINSDIR\install.py" "$PLUGINSDIR\python" "$runtime"'
    Pop $0
    Pop $1
    ${If} $0 != 0
        MessageBox MB_ICONSTOP "PresenTwin setup could not finish.$\r$\n$1"
        SetErrorLevel 1
        Abort
    ${EndIf}
    StrCpy $INSTDIR "$LOCALAPPDATA\PresenTwin"
    SetOutPath "$INSTDIR"
    StrCpy $2 "$INSTDIR\.runtimes\$runtime\pythonw.exe"
    CreateShortCut "$SMPROGRAMS\PresenTwin.lnk" "$2" '-I -B "$INSTDIR\launcher.py"' "$INSTDIR\assets\PresenTwin.ico"
    CreateShortCut "$DESKTOP\PresenTwin.lnk" "$2" '-I -B "$INSTDIR\launcher.py"' "$INSTDIR\assets\PresenTwin.ico"
    Exec '"$2" -I -B "$INSTDIR\launcher.py"'
SectionEnd
