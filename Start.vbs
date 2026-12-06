' PracticeHelper Desktop — start WITHOUT a terminal window (GUI only).
' Launches the localhost config app hidden; closing the browser tab does not
' stop it — use the Stop entry or Task Manager (node.exe) to end it.
' Safe to double-click repeatedly.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
Set here = fso.GetFolder(fso.GetParentFolderName(WScript.ScriptFullName))

' Marker file prevents double-launch
marker = here & "\desktop\.running"
If fso.FileExists(marker) Then
    MsgBox "PracticeHelper Desktop is already running." & vbCrLf & _
           "Open http://127.0.0.1:7788 in your browser.", 64, "PracticeHelper"
    WScript.Quit
End If

fso.CreateTextFile(marker, False).Close

' Hidden window, don't wait for exit
sh.CurrentDirectory = here
sh.Run "cmd /c node desktop\server.js", 0, False

' Small wait then confirm
WScript.Sleep 2500
If fso.FileExists(marker) Then
    MsgBox "PracticeHelper Desktop started." & vbCrLf & _
           "Config panel: http://127.0.0.1:7788", 64, "PracticeHelper"
End If
