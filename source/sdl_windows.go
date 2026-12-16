//go:build windows

package main

import (
	"fmt"
	"log"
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

// sdlEntry is one open SDL3 gamepad. key stays the same across reconnects ("s:<name>", with
// "#2", "#3"... for a second pad of the same model), so the user's pick is remembered.
type sdlEntry struct {
	key, name string
	state     PadState
	touch     Touch
}

var (
	sdlMu   sync.Mutex
	sdlList []sdlEntry
)

func sdlPads() []sdlEntry {
	sdlMu.Lock()
	defer sdlMu.Unlock()
	return append([]sdlEntry(nil), sdlList...)
}
func sdlGetTouch(dev string) Touch {
	sdlMu.Lock()
	defer sdlMu.Unlock()
	for _, e := range sdlList {
		if e.key == dev {
			return e.touch
		}
	}
	return Touch{}
}

func gostr(p uintptr) string {
	if p == 0 {
		return ""
	}
	var b []byte
	for i := uintptr(0); i < 256; i++ {
		c := *(*byte)(unsafe.Pointer(p + i))
		if c == 0 {
			break
		}
		b = append(b, c)
	}
	return string(b)
}

func cstr(s string) uintptr { b := append([]byte(s), 0); return uintptr(unsafe.Pointer(&b[0])) }

func init() { go sdlLoop() }

func sdlLoop() {
	time.Sleep(time.Second) // let main() open the log file first
	exe, err := os.Executable()
	if err != nil {
		return
	}
	dll, err := syscall.LoadDLL(filepath.Join(filepath.Dir(exe), "SDL3.dll"))
	if err != nil {
		log.Println("sdl: SDL3.dll not loaded:", err)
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
			log.Println("sdl: SDL3.dll is missing a function, too old?")
			return
		}
	}
	getErr, getVer := p("SDL_GetError"), p("SDL_GetVersion")
	getJoys, joyName, joyVen, joyProd, isPad := p("SDL_GetJoysticks"), p("SDL_GetJoystickNameForID"),
		p("SDL_GetJoystickVendorForID"), p("SDL_GetJoystickProductForID"), p("SDL_IsGamepad")
	lastList := ""
	// listDevices logs every joystick SDL sees, only when the list changes.
	listDevices := func() {
		if getJoys == 0 || joyName == 0 || joyVen == 0 || joyProd == 0 || isPad == 0 {
			return
		}
		var n int32
		ids, _, _ := syscall.SyscallN(getJoys, uintptr(unsafe.Pointer(&n)))
		list := fmt.Sprintf("%d device(s)", n)
		for i := 0; i < int(n); i++ {
			id := uintptr(*(*uint32)(unsafe.Pointer(ids + uintptr(i)*4)))
			nm, _, _ := syscall.SyscallN(joyName, id)
			v, _, _ := syscall.SyscallN(joyVen, id)
			pr, _, _ := syscall.SyscallN(joyProd, id)
			g, _, _ := syscall.SyscallN(isPad, id)
			list += fmt.Sprintf("; %q vid=%04x pid=%04x gamepad=%v", gostr(nm), uint16(v), uint16(pr), g&0xff != 0)
		}
		if ids != 0 {
			syscall.SyscallN(free, ids)
		}
		if list != lastList {
			log.Println("sdl:", list)
			lastList = list
		}
	}
	runtime.LockOSThread() // SDL wants every call on one thread
	hints := [][2]string{
		{"SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS", "1"},
		{"SDL_JOYSTICK_HIDAPI_STEAM", "1"},
		{"SDL_JOYSTICK_HIDAPI_PS4", "0"}, {"SDL_JOYSTICK_HIDAPI_PS5", "0"}, // own HID reader handles Sony
		{"SDL_JOYSTICK_HIDAPI_XBOX", "0"}, {"SDL_XINPUT_ENABLED", "0"}, // XInput handled directly
		{"SDL_JOYSTICK_RAWINPUT", "0"}, {"SDL_JOYSTICK_WGI", "0"},
		// Nintendo: Pro Controllers and Joy-Cons through HIDAPI. A left + right Joy-Con pair is merged
		// into one gamepad (held upright, not sideways) so it matches the Joy-Con skins.
		{"SDL_JOYSTICK_HIDAPI_SWITCH", "1"}, {"SDL_JOYSTICK_HIDAPI_JOY_CONS", "1"},
		{"SDL_JOYSTICK_HIDAPI_COMBINE_JOY_CONS", "1"}, {"SDL_JOYSTICK_HIDAPI_VERTICAL_JOY_CONS", "0"},
	}
	for _, h := range hints {
		syscall.SyscallN(setHint, cstr(h[0]), cstr(h[1]))
	}
	if r, _, _ := syscall.SyscallN(initFn, 0x2000|0x200); r&0xff == 0 { // GAMEPAD|JOYSTICK
		e := ""
		if getErr != 0 {
			r, _, _ := syscall.SyscallN(getErr)
			e = gostr(r)
		}
		log.Println("sdl: SDL_Init failed:", e)
		return
	}
	if getVer != 0 {
		v, _, _ := syscall.SyscallN(getVer)
		log.Printf("sdl: SDL %d.%d.%d ready", int32(v)/1000000, int32(v)/1000%1000, int32(v)%1000)
	}
	gpName := p("SDL_GetGamepadName")
	type opened struct {
		id   uint32
		gp   uintptr
		name string
	}
	var pads []opened
	skip := map[uint32]bool{} // Sony pads: read by the app's own HID code
	lastScan := time.Time{}
	t := time.NewTicker(4 * time.Millisecond)
	for range t.C {
		syscall.SyscallN(pump)
		syscall.SyscallN(flush, 0, 0xFFFFFFFF)
		kept := pads[:0]
		for _, o := range pads {
			if r, _, _ := syscall.SyscallN(connected, o.gp); r&0xff == 0 {
				syscall.SyscallN(closeFn, o.gp)
				log.Printf("sdl: %q disconnected", o.name)
				continue
			}
			kept = append(kept, o)
		}
		pads = kept
		if time.Since(lastScan) > time.Second {
			lastScan = time.Now()
			listDevices()
			var n int32
			ids, _, _ := syscall.SyscallN(getPads, uintptr(unsafe.Pointer(&n)))
			if ids != 0 {
				for i := 0; i < int(n); i++ {
					id := *(*uint32)(unsafe.Pointer(ids + uintptr(i)*4))
					known := skip[id]
					for _, o := range pads {
						known = known || o.id == id
					}
					if known {
						continue
					}
					g, _, _ := syscall.SyscallN(open, uintptr(id))
					if g == 0 {
						continue
					}
					if v, _, _ := syscall.SyscallN(vendor, g); uint16(v) == sonyVID {
						syscall.SyscallN(closeFn, g)
						skip[id] = true
						continue
					}
					name := "Controller"
					if gpName != 0 {
						if r, _, _ := syscall.SyscallN(gpName, g); gostr(r) != "" {
							name = gostr(r)
						}
					}
					pads = append(pads, opened{id, g, name})
					log.Printf("sdl: using %q (id %d)", name, id)
				}
				syscall.SyscallN(free, ids)
			}
		}
		list := make([]sdlEntry, 0, len(pads))
		seen := map[string]int{}
		for _, o := range pads {
			seen[o.name]++
			key := "s:" + o.name
			if seen[o.name] > 1 {
				key += fmt.Sprintf("#%d", seen[o.name])
			}
			s, tc := readSDLPad(o.gp, button, axis, nPads, nFingers, finger)
			list = append(list, sdlEntry{key: key, name: o.name, state: s, touch: tc})
		}
		for i := range list { // number duplicates in the names too: "Joy-Con (L/R) 2"
			if seen[list[i].name] > 1 {
				if k := list[i].key; len(k) > 2 && k[len(k)-2] == '#' {
					list[i].name += " " + k[len(k)-1:]
				}
			}
		}
		sdlMu.Lock()
		sdlList = list
		sdlMu.Unlock()
	}
}

func readSDLPad(gp, button, axis, nPads, nFingers, finger uintptr) (PadState, Touch) {
	var s PadState
	s.Connected, s.Slot = true, 0
	btn := func(b int) bool { r, _, _ := syscall.SyscallN(button, gp, uintptr(b)); return r&0xff != 0 }
	ax := func(a int) int16 { r, _, _ := syscall.SyscallN(axis, gp, uintptr(a)); return int16(r) }
	bits := [][2]int{{0, 0x1000}, {1, 0x2000}, {2, 0x4000}, {3, 0x8000}, {4, 0x20}, {5, 0x400}, {6, 0x10},
		{7, 0x40}, {8, 0x80}, {9, 0x100}, {10, 0x200}, {11, 0x1}, {12, 0x2}, {13, 0x4}, {14, 0x8},
		// MISC1 = Capture (Switch) / Share (Xbox Series); paddles: right 1, left 1, right 2, left 2
		// (on a Joy-Con pair: R SR, L SL, R SL, L SR)
		{15, 0x10000}, {16, 0x20000}, {17, 0x40000}, {18, 0x80000}, {19, 0x100000}}
	for _, b := range bits {
		if btn(b[0]) {
			s.Buttons |= uint32(b[1])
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
	return s, tc
}
