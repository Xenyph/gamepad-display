//go:build windows

package main

import (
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

func readPads(player int) PadState {
	out := PadState{Slot: -1}
	if xinputGetState == 0 {
		return out
	}
	now := time.Now()
	var states [4]xinputState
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
	out.Pads = connected
	slot := -1
	if player >= 1 && player <= 4 {
		if connected[player-1] {
			slot = player - 1
		}
	} else {
		for i := 0; i < 4; i++ {
			if connected[i] {
				slot = i
				break
			}
		}
	}
	if slot < 0 {
		if sp, ok := sdlPad(); ok { // no XInput pad: use an SDL3 pad (e.g. Steam Controller)
			sp.Pads = out.Pads
			return sp
		}
		return out
	}
	g := states[slot].Gamepad
	out.Connected = true
	out.Slot = slot
	out.Buttons = g.Buttons
	out.LT, out.RT = g.LeftTrigger, g.RightTrigger
	out.LX, out.LY, out.RX, out.RY = g.ThumbLX, g.ThumbLY, g.ThumbRX, g.ThumbRY
	return out
}
