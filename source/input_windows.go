//go:build windows

package main

import (
	"fmt"
	"syscall"
	"time"
	"unsafe"
)

type xinputGamepad struct {
	Buttons      uint16
	LeftTrigger  uint8
	RightTrigger uint8
	ThumbLX      int16
	ThumbLY      int16
	ThumbRX      int16
	ThumbRY      int16
}

type xinputState struct {
	PacketNumber uint32
	Gamepad      xinputGamepad
}

var xinputGetState uintptr

func init() {
	k32 := syscall.NewLazyDLL("kernel32.dll")
	getProcAddress := k32.NewProc("GetProcAddress")
	for _, name := range []string{"xinput1_4.dll", "xinput1_3.dll", "xinput9_1_0.dll"} {
		h, err := syscall.LoadLibrary(name)
		if err != nil {
			continue
		}
		// Ordinal 100 is XInputGetStateEx, which also reports the Guide button.
		if p, _, _ := getProcAddress.Call(uintptr(h), 100); p != 0 {
			xinputGetState = p
			return
		}
		if p, err := syscall.GetProcAddress(h, "XInputGetState"); err == nil {
			xinputGetState = p
			return
		}
	}
}

// Querying an empty slot is slow, so empty slots are re-checked only once a second.
var nextCheck [4]time.Time
var connected [4]bool

// readPads returns the controller to show and the list of every connected controller.
// dev is the user's pick ("" = automatic: the first XInput pad, else the first SDL3 pad).
// If the picked controller isn't connected, it falls back to automatic until it comes back.
func readPads(dev string) (PadState, []Device) {
	out := PadState{Slot: -1}
	var devs []Device
	var states [4]xinputState
	if xinputGetState != 0 {
		now := time.Now()
		for i := 0; i < 4; i++ {
			if !connected[i] && now.Before(nextCheck[i]) {
				continue
			}
			r, _, _ := syscall.SyscallN(xinputGetState, uintptr(i), uintptr(unsafe.Pointer(&states[i])))
			connected[i] = r == 0
			if !connected[i] {
				nextCheck[i] = now.Add(time.Second)
			}
		}
		for i := 0; i < 4; i++ {
			if connected[i] {
				devs = append(devs, Device{ID: fmt.Sprintf("x%d", i), Name: xinputName(i)})
			}
		}
	}
	out.Pads = connected
	sdl := sdlPads()
	for _, p := range sdl {
		devs = append(devs, Device{ID: p.key, Name: p.name})
	}
	xin := func(i int) PadState {
		g := states[i].Gamepad
		s := PadState{Connected: true, Slot: i, Buttons: uint32(g.Buttons), LT: g.LeftTrigger, RT: g.RightTrigger,
			LX: g.ThumbLX, LY: g.ThumbLY, RX: g.ThumbRX, RY: g.ThumbRY, Pads: connected,
			Dev: fmt.Sprintf("x%d", i), Name: xinputName(i)}
		return s
	}
	sdlState := func(p sdlEntry) PadState {
		s := p.state
		s.Pads, s.Dev, s.Name = connected, p.key, p.name
		return s
	}
	if dev != "" {
		var i int
		if n, _ := fmt.Sscanf(dev, "x%d", &i); n == 1 && i >= 0 && i < 4 && connected[i] {
			return xin(i), devs
		}
		for _, p := range sdl {
			if p.key == dev {
				return sdlState(p), devs
			}
		}
	}
	for i := 0; i < 4; i++ {
		if connected[i] {
			return xin(i), devs
		}
	}
	if len(sdl) > 0 {
		return sdlState(sdl[0]), devs
	}
	return out, devs
}
