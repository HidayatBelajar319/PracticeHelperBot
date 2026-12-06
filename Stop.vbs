' PracticeHelperBot — Stop the bot (GUI, no terminal window).
' Double-click to stop the running bot process.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
Set here = fso.GetFolder(fso.GetParentFolderName(WScript.ScriptFullName))

marker = here & "\bot.pid"
If Not fso.FileExists(marker) Then
    MsgBox "Bot does not appear to be running (no PID file).", 64, "PracticeHelperBot"
    WScript.Quit
End If

pid = fso.OpenTextFile(marker, 1).ReadAll
pid = Trim(pid)
If pid = "" Then
    MsgBox "PID file is empty.", 48, "PracticeHelperBot"
    WScript.Quit
End If

sh.CurrentDirectory = here
' Try graceful stop first (node cli.js stop)
result = sh.Run("cmd /c node cli.js stop", 0, True)

WScript.Sleep 2000

If fso.FileExists(marker) Then
    ' Force kill if still running
    sh.Run "cmd /c taskkill /F /PID " & pid, 0, True
    MsgBox "Bot process (PID " & pid & ") was force-stopped.", 64, "PracticeHelperBot"
Else
    MsgBox "Bot stopped gracefully.", 64, "PracticeHelperBot"
End If