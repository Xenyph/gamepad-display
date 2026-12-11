//go:build windows

package main

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

// ---------- dedicated app window ----------

// App windows this run started, so Quit can close them too.
var (
	appWinMu    sync.Mutex
	appWinProcs []*os.Process
)

// closeAppWindows closes the app window(s) when the app quits: first it asks every open
// app page to close itself (this also reaches a window left open from an earlier run),
// then it ends any window process this run started that is still open.
func closeAppWindows() {
	if appHub != nil {
		appHub.publish("quit", []byte("{}"))
		time.Sleep(400 * time.Millisecond)
	}
	appWinMu.Lock()
	defer appWinMu.Unlock()
	for _, p := range appWinProcs {
		_ = p.Kill() // already-closed windows just return an error
	}
	appWinProcs = nil
}

// openAppWindow shows the interface in its own window (Edge/Chrome "app" mode:
// no tabs, no address bar). Edge ships with every Windows 10/11 install.
func openAppWindow() {
	profile := filepath.Join(os.Getenv("LOCALAPPDATA"), "GamepadDisplay", "window")
	_ = os.MkdirAll(profile, 0755)
	var candidates []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		root := os.Getenv(env)
		if root == "" {
			continue
		}
		candidates = append(candidates,
			filepath.Join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
			filepath.Join(root, "Google", "Chrome", "Application", "chrome.exe"))
	}
	for _, exe := range candidates {
		if _, err := os.Stat(exe); err != nil {
			continue
		}
		x, y, w, h, max := windowBounds()
		log.Printf("app window: %dx%d at %d,%d maximized=%v", w, h, x, y, max)
		args := []string{
			"--app=" + appURL,
			"--user-data-dir=" + profile,
			fmt.Sprintf("--window-size=%d,%d", w, h),
			fmt.Sprintf("--window-position=%d,%d", x, y),
			"--no-first-run",
			"--no-default-browser-check",
			"--disable-extensions",
			"--disable-sync",
			"--disable-features=Translate,msEdgeSidebarV2,msHubApps,msImplicitSignin",
		}
		if max {
			args = append(args, "--start-maximized")
		}
		cmd := exec.Command(exe, args...)
		if err := cmd.Start(); err == nil {
			appWinMu.Lock()
			appWinProcs = append(appWinProcs, cmd.Process)
			appWinMu.Unlock()
			go cmd.Wait()
			return
		}
	}
	log.Println("no Edge/Chrome found, opening default browser")
	_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", appURL).Start()
}

// windowBounds centers the app window on the main screen's work area (the desktop
// minus the taskbar). It reuses the size the user last gave the window (winstate.go),
// or 1280 x 820 the first time, and shrinks it to fit small screens. The exe isn't
// DPI-aware, so Windows reports scaled coordinates, which is what Edge/Chrome expect.
func windowBounds() (x, y, w, h int, max bool) {
	w, h = 1280, 820
	if s, ok := loadWinState(); ok {
		w, h, max = s.W, s.H, s.Max
	}
	var r struct{ Left, Top, Right, Bottom int32 }
	// SPI_GETWORKAREA = 0x30
	if ok, _, _ := pSystemParametersInfoW.Call(0x30, 0, uintptr(unsafe.Pointer(&r)), 0); ok == 0 {
		return 100, 60, w, h, max
	}
	aw, ah := int(r.Right-r.Left), int(r.Bottom-r.Top)
	if w > aw {
		w = aw
	}
	if h > ah {
		h = ah
	}
	return int(r.Left) + (aw-w)/2, int(r.Top) + (ah-h)/2, w, h, max
}

func openFolder(path string) { _ = exec.Command("explorer.exe", path).Start() }

// openURL opens a web link in the default browser.
func openURL(u string) { _ = exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start() }

// ---------- system tray (raw Win32) ----------

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	pRegisterClassExW      = user32.NewProc("RegisterClassExW")
	pCreateWindowExW       = user32.NewProc("CreateWindowExW")
	pDefWindowProcW        = user32.NewProc("DefWindowProcW")
	pGetMessageW           = user32.NewProc("GetMessageW")
	pTranslateMessage      = user32.NewProc("TranslateMessage")
	pDispatchMessageW      = user32.NewProc("DispatchMessageW")
	pPostQuitMessage       = user32.NewProc("PostQuitMessage")
	pPostMessageW          = user32.NewProc("PostMessageW")
	pDestroyWindow         = user32.NewProc("DestroyWindow")
	pLoadIconW             = user32.NewProc("LoadIconW")
	pLoadImageW            = user32.NewProc("LoadImageW")
	pCreatePopupMenu       = user32.NewProc("CreatePopupMenu")
	pAppendMenuW           = user32.NewProc("AppendMenuW")
	pTrackPopupMenu        = user32.NewProc("TrackPopupMenu")
	pDestroyMenu           = user32.NewProc("DestroyMenu")
	pSetForegroundWindow   = user32.NewProc("SetForegroundWindow")
	pGetCursorPos          = user32.NewProc("GetCursorPos")
	pRegisterWindowMsg     = user32.NewProc("RegisterWindowMessageW")
	pSystemParametersInfoW = user32.NewProc("SystemParametersInfoW")
	pShellNotifyIconW      = shell32.NewProc("Shell_NotifyIconW")
	pGetModuleHandleW      = kernel32.NewProc("GetModuleHandleW")
)

const (
	wmDestroy     = 0x0002
	wmClose       = 0x0010
	wmCommand     = 0x0111
	wmLButtonUp   = 0x0202
	wmRButtonUp   = 0x0205
	wmApp         = 0x8000
	wmTray        = wmApp + 1
	nimAdd        = 0
	nimDelete     = 2
	nifMessage    = 1
	nifIcon       = 2
	nifTip        = 4
	mfString      = 0
	mfSeparator   = 0x800
	tpmReturnCmd  = 0x100
	tpmRightBtn   = 0x2
	tpmBottomAlgn = 0x20
	cmdOpen       = 1
	cmdOverlay    = 2
	cmdFolder     = 3
	cmdQuit       = 9
)

type wndClassExW struct {
	Size       uint32
	Style      uint32
	WndProc    uintptr
	ClsExtra   int32
	WndExtra   int32
	Instance   uintptr
	Icon       uintptr
	Cursor     uintptr
	Background uintptr
	MenuName   *uint16
	ClassName  *uint16
	IconSm     uintptr
}

type notifyIconDataW struct {
	Size            uint32
	Wnd             uintptr
	ID              uint32
	Flags           uint32
	CallbackMessage uint32
	Icon            uintptr
	Tip             [128]uint16
	State           uint32
	StateMask       uint32
	Info            [256]uint16
	Version         uint32
	InfoTitle       [64]uint16
	InfoFlags       uint32
	GuidItem        [16]byte
	BalloonIcon     uintptr
}

type point struct{ X, Y int32 }

type msg struct {
	Hwnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      point
	_       uint32
}

var (
	trayHwnd       uintptr
	trayData       notifyIconDataW
	taskbarCreated uintptr
)

func loadTrayIcon() uintptr {
	if b, err := webFS.ReadFile("web/icon.ico"); err == nil {
		p := filepath.Join(os.Getenv("LOCALAPPDATA"), "GamepadDisplay", "icon.ico")
		_ = os.MkdirAll(filepath.Dir(p), 0755)
		if os.WriteFile(p, b, 0644) == nil {
			ptr, _ := syscall.UTF16PtrFromString(p)
			// IMAGE_ICON=1, LR_LOADFROMFILE=0x10, 16x16 small icon
			if h, _, _ := pLoadImageW.Call(0, uintptr(unsafe.Pointer(ptr)), 1, 16, 16, 0x10); h != 0 {
				return h
			}
		}
	}
	h, _, _ := pLoadIconW.Call(0, 32512) // IDI_APPLICATION
	return h
}

func addTrayIcon() {
	pShellNotifyIconW.Call(nimAdd, uintptr(unsafe.Pointer(&trayData)))
}

func showMenu(hwnd uintptr) {
	menu, _, _ := pCreatePopupMenu.Call()
	add := func(id uintptr, text string) {
		p, _ := syscall.UTF16PtrFromString(text)
		pAppendMenuW.Call(menu, mfString, id, uintptr(unsafe.Pointer(p)))
	}
	add(cmdOpen, "Open Gamepad Display")
	add(cmdOverlay, "Preview overlay in browser")
	add(cmdFolder, "Open controllers folder")
	pAppendMenuW.Call(menu, mfSeparator, 0, 0)
	add(cmdQuit, "Quit")
	var pt point
	pGetCursorPos.Call(uintptr(unsafe.Pointer(&pt)))
	pSetForegroundWindow.Call(hwnd)
	cmd, _, _ := pTrackPopupMenu.Call(menu, tpmReturnCmd|tpmRightBtn|tpmBottomAlgn,
		uintptr(pt.X), uintptr(pt.Y), 0, hwnd, 0)
	pDestroyMenu.Call(menu)
	switch cmd {
	case cmdOpen:
		go openAppWindow()
	case cmdOverlay:
		go exec.Command("rundll32", "url.dll,FileProtocolHandler", overlayURL).Start()
	case cmdFolder:
		go openFolder(filepath.Join(baseDir, "controllers"))
	case cmdQuit:
		pDestroyWindow.Call(hwnd)
	}
}

func wndProc(hwnd uintptr, m uint32, wp, lp uintptr) uintptr {
	switch {
	case m == wmTray:
		switch uint32(lp) & 0xFFFF {
		case wmLButtonUp:
			go openAppWindow()
		case wmRButtonUp:
			showMenu(hwnd)
		}
		return 0
	case m == wmClose:
		pDestroyWindow.Call(hwnd)
		return 0
	case m == wmDestroy:
		pShellNotifyIconW.Call(nimDelete, uintptr(unsafe.Pointer(&trayData)))
		pPostQuitMessage.Call(0)
		return 0
	case taskbarCreated != 0 && uintptr(m) == taskbarCreated:
		addTrayIcon() // Explorer restarted: put the icon back
		return 0
	}
	r, _, _ := pDefWindowProcW.Call(hwnd, uintptr(m), wp, lp)
	return r
}

func runTray() {
	runtime.LockOSThread()
	inst, _, _ := pGetModuleHandleW.Call(0)
	className, _ := syscall.UTF16PtrFromString("GamepadDisplayTray")
	wc := wndClassExW{
		WndProc:   syscall.NewCallback(wndProc),
		Instance:  inst,
		ClassName: className,
	}
	wc.Size = uint32(unsafe.Sizeof(wc))
	pRegisterClassExW.Call(uintptr(unsafe.Pointer(&wc)))
	title, _ := syscall.UTF16PtrFromString(appName)
	trayHwnd, _, _ = pCreateWindowExW.Call(0, uintptr(unsafe.Pointer(className)),
		uintptr(unsafe.Pointer(title)), 0, 0, 0, 0, 0, 0, 0, inst, 0)
	tc, _ := syscall.UTF16PtrFromString("TaskbarCreated")
	taskbarCreated, _, _ = pRegisterWindowMsg.Call(uintptr(unsafe.Pointer(tc)))

	trayData.Size = uint32(unsafe.Sizeof(trayData))
	trayData.Wnd = trayHwnd
	trayData.ID = 1
	trayData.Flags = nifMessage | nifIcon | nifTip
	trayData.CallbackMessage = wmTray
	trayData.Icon = loadTrayIcon()
	tip, _ := syscall.UTF16FromString(appName + " (overlay running)")
	copy(trayData.Tip[:], tip)
	addTrayIcon()

	var m msg
	for {
		r, _, _ := pGetMessageW.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			break
		}
		pTranslateMessage.Call(uintptr(unsafe.Pointer(&m)))
		pDispatchMessageW.Call(uintptr(unsafe.Pointer(&m)))
	}
	closeAppWindows()
	os.Exit(0)
}

// quitApp is called from the web interface.
func quitApp() {
	if trayHwnd != 0 {
		pPostMessageW.Call(trayHwnd, wmClose, 0, 0)
		return
	}
	os.Exit(0)
}
