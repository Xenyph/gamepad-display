package main

import (
	"syscall"
	"unsafe"
)

var pShellExecuteW = syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW")

// runInstaller starts the downloaded installer silently. It updates the copy in the same
// folder (Inno Setup remembers it), closes this app if it's still open, and starts it again.
// An install for everyone on the PC needs admin rights, so Windows asks for approval.
func runInstaller(path string, allUsers bool) error {
	verb, mode := "open", "/CURRENTUSER"
	if allUsers {
		verb, mode = "runas", "/ALLUSERS"
	}
	params := "/SILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS " + mode
	v, _ := syscall.UTF16PtrFromString(verb)
	f, _ := syscall.UTF16PtrFromString(path)
	p, _ := syscall.UTF16PtrFromString(params)
	r, _, _ := pShellExecuteW.Call(0, uintptr(unsafe.Pointer(v)), uintptr(unsafe.Pointer(f)), uintptr(unsafe.Pointer(p)), 0, 1)
	if r <= 32 { // ShellExecute error codes are <= 32 (5 = access denied / admin prompt declined)
		if r == 5 {
			return errorString("the update needs admin approval, and it was declined")
		}
		return errorString("couldn't start the installer")
	}
	return nil
}

type errorString string

func (e errorString) Error() string { return string(e) }
