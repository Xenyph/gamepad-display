//go:build windows

package main

import (
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

// Optional SDL3 support. If SDL3.dll sits next to the exe, it is used for controllers that
// XInput can't see (e.g. the 2026 Steam Controller without Steam Input) and for their trackpads.
// Sony pads are left to the app's own HID reader (touch_windows.go), and XInput pads to XInput.

var (
	sdlMu    sync.Mutex
	sdlState PadState
	sdlOK    bool
	sdlTouch Touch
)

func sdlPad() (PadState, bool) { sdlMu.Lock(); defer sdlMu.Unlock(); return sdlState, sdlOK }
func sdlGetTouch() Touch       { sdlMu.Lock(); defer sdlMu.Unlock(); return sdlTouch }

func cstr(s string) uintptr { b := append([]byte(s), 0); return uintptr(unsafe.Pointer(&b[0])) }

func init() { go sdlLoop() }

func sdlLoop() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	dll, err := syscall.LoadDLL(filepath.Join(filepath.Dir(exe), "SDL3.dll"))
	if err != nil {
		return // optional
	}
	p := func(n string) uintptr {
		f, err := dll.FindProc(n)
		if err != nil {
			return 0
		}
		return f.Addr()
	}
	setHint, initFn := p("SDL_SetHint"), p("SDL_Init")
	pump, flush := p("SDL_PumpEvents"), p("SDL_FlushEvents")
	getPads, free := p("SDL_GetGamepads"), p("SDL_free")
	open, closeFn, connected := p("SDL_OpenGamepad"), p("SDL_CloseGamepad"), p("SDL_GamepadConnected")
	vendor := p("SDL_GetGamepadVendor")
	button, axis := p("SDL_GetGamepadButton"), p("SDL_GetGamepadAxis")
	nPads, nFingers, finger := p("SDL_GetNumGamepadTouchpads"), p("SDL_GetNumGamepadTouchpadFingers"), p("SDL_GetGamepadTouchpadFinger")
	for _, f := range []uintptr{setHint, initFn, pump, flush, getPads, free, open, closeFn, connected, vendor, button, axis, nPads, nFingers, finger} {
		if f == 0 {
			return
		}
	}
	runtime.LockOSThread() // SDL wants every call on one thread
	hints := [][2]string{
		{"SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS", "1"},
		{"SDL_JOYSTICK_HIDAPI_STEAM", "1"},
		{"SDL_JOYSTICK_HIDAPI_PS4", "0"}, {"SDL_JOYSTICK_HIDAPI_PS5", "0"}, // own HID reader handles Sony
		{"SDL_JOYSTICK_HIDAPI_XBOX", "0"}, {"SDL_XINPUT_ENABLED", "0"}, // XInput handled directly
		{"SDL_JOYSTICK_RAWINPUT", "0"}, {"SDL_JOYSTICK_WGI", "0"},
	}
	for _, h := range hints {
		syscall.SyscallN(setHint, cstr(h[0]), cstr(h[1]))
	}
	if r, _, _ := syscall.SyscallN(initFn, 0x2000|0x200); r&0xff == 0 { // GAMEPAD|JOYSTICK
		return
	}
	var gp uintptr
	lastScan := time.Time{}
	t := time.NewTicker(4 * time.Millisecond)
	for range t.C {
		syscall.SyscallN(pump)
		syscall.SyscallN(flush, 0, 0xFFFFFFFF)
		if gp != 0 {
			if r, _, _ := syscall.SyscallN(connected, gp); r&0xff == 0 {
				syscall.SyscallN(closeFn, gp)
				gp = 0
				sdlMu.Lock()
				sdlOK, sdlTouch = false, Touch{}
				sdlMu.Unlock()
			}
		}
		if gp == 0 && time.Since(lastScan) > time.Second {
			lastScan = time.Now()
			var n int32
			ids, _, _ := syscall.SyscallN(getPads, uintptr(unsafe.Pointer(&n)))
			if ids != 0 {
				for i := 0; i < int(n) && gp == 0; i++ {
					id := *(*uint32)(unsafe.Pointer(ids + uintptr(i)*4))
					g, _, _ := syscall.SyscallN(open, uintptr(id))
					if g == 0 {
						continue
					}
					if v, _, _ := syscall.SyscallN(vendor, g); uint16(v) == sonyVID {
						syscall.SyscallN(closeFn, g)
						continue
					}
					gp = g
				}
				syscall.SyscallN(free, ids)
			}
		}
		if gp == 0 {
			continue
		}
		var s PadState
		s.Connected, s.Slot = true, 0
		btn := func(b int) bool { r, _, _ := syscall.SyscallN(button, gp, uintptr(b)); return r&0xff != 0 }
		ax := func(a int) int16 { r, _, _ := syscall.SyscallN(axis, gp, uintptr(a)); return int16(r) }
		bits := [][2]int{{0, 0x1000}, {1, 0x2000}, {2, 0x4000}, {3, 0x8000}, {4, 0x20}, {5, 0x400}, {6, 0x10},
			{7, 0x40}, {8, 0x80}, {9, 0x100}, {10, 0x200}, {11, 0x1}, {12, 0x2}, {13, 0x4}, {14, 0x8}}
		for _, b := range bits {
			if btn(b[0]) {
				s.Buttons |= uint16(b[1])
			}
		}
		neg := func(v int16) int16 {
			if v == -32768 {
				return 32767
			}
			return -v
		}
		s.LX, s.LY, s.RX, s.RY = ax(0), neg(ax(1)), ax(2), neg(ax(3))
		s.LT, s.RT = uint8(int(ax(4))*255/32767), uint8(int(ax(5))*255/32767)
		var tc Touch
		np, _, _ := syscall.SyscallN(nPads, gp)
		for pi := 0; pi < int(int32(np)) && pi < 2; pi++ {
			nf, _, _ := syscall.SyscallN(nFingers, gp, uintptr(pi))
			for fi := 0; fi < int(int32(nf)) && fi < 2; fi++ {
				var down uint8
				var x, y, pr float32
				r, _, _ := syscall.SyscallN(finger, gp, uintptr(pi), uintptr(fi),
					uintptr(unsafe.Pointer(&down)), uintptr(unsafe.Pointer(&x)), uintptr(unsafe.Pointer(&y)), uintptr(unsafe.Pointer(&pr)))
				if r&0xff != 0 && down != 0 {
					tc.P[pi].F[fi] = Finger{D: true, X: clamp01(x), Y: clamp01(y)}
				}
			}
			tc.N = uint8(pi + 1)
		}
		if btn(20) && tc.N > 0 { // SDL_GAMEPAD_BUTTON_TOUCHPAD
			tc.P[0].C = true
		}
		sdlMu.Lock()
		sdlState, sdlOK, sdlTouch = s, true, tc
		sdlMu.Unlock()
	}
}
