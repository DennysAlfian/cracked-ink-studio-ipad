' This launcher checks the local API first to avoid starting duplicate servers.
Option Explicit
Dim sh, fso, home, pyw, cmd, http, ok
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
home = fso.GetParentFolderName(WScript.ScriptFullName)
pyw = home & "\.venv\Scripts\pythonw.exe"
If Not fso.FileExists(pyw) Then pyw = home & "\.venv\Scripts\python.exe"
ok = False
On Error Resume Next
Set http = CreateObject("MSXML2.XMLHTTP")
http.Open "GET", "http://127.0.0.1:8765/health", False
http.send
If Err.Number = 0 Then If http.Status = 200 Then ok = True
Err.Clear
On Error GoTo 0
If Not ok Then
  cmd = Chr(34) & pyw & Chr(34) & " " & Chr(34) & home & "\server.py" & Chr(34)
  sh.CurrentDirectory = home
  sh.Run cmd, 0, False
End If
