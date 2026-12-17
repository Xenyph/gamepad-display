//go:build !windows

package main

import (
	"errors"
	"math"
	"os"
	"os/exec"
	"time"
)

// Development build for non-Windows systems: produces animated demo input
// so the interface can be tested without a controller.
var start = time.Now()

func readPads(dev string) (PadState, []Device) {
	t := time.Since(start).Seconds()
	order := []uint16{0x1000, 0x2000, 0x4000, 0x8000, 0x100, 0x200, 0x1, 0x8, 0x2, 0x4, 0x10, 0x20, 0x400, 0x40, 0x80}
	b := order[int(t*2)%len(order)]
	if os.Getenv("GD_STATIC") != "" { // fixed frame for screenshots
		t = 1.1
		b = 0x1000 | 0x200 | 0x8
	}
	return PadState{
		Connected: true, Slot: 0, Buttons: uint32(b), Dev: "x0", Name: "Demo controller",
		LT: uint8(127 + 127*math.Sin(t*1.3)), RT: uint8(127 + 127*math.Cos(t*0.9)),
		LX: int16(30000 * math.Cos(t*2)), LY: int16(30000 * math.Sin(t*2)),
		RX: int16(20000 * math.Sin(t*1.5)), RY: int16(-20000 * math.Cos(t*1.1)),
		Pads: [4]bool{true, false, false, false},
		T: Touch{N: 2, P: [2]TouchPad{
			{F: [2]Finger{{D: true, X: float32(0.5 + 0.35*math.Cos(t*1.7)), Y: float32(0.5 + 0.35*math.Sin(t*2.3))}}},
			{F: [2]Finger{{D: math.Sin(t) > -0.3, X: float32(0.5 + 0.3*math.Sin(t*1.1)), Y: float32(0.5 + 0.3*math.Cos(t*1.9))}}, C: math.Sin(t*0.7) > 0.8},
		}},
	}, []Device{{ID: "x0", Name: "Demo controller"}}
}

func openAppWindow()         {}
func openFolder(path string) { _ = exec.Command("xdg-open", path).Start() }
func openURL(u string)       { _ = exec.Command("xdg-open", u).Start() }
func runTray()               { select {} }
func quitApp()               { os.Exit(0) }

func sdlGetTouch(dev string) Touch { return Touch{} }

func runInstaller(path string, allUsers bool) error {
	return errors.New("updating is only supported on Windows")
}
