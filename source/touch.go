package main

import "sync"

// Touchpad data (finger positions) for controllers that have trackpads.
// Read straight from the controller over HID on Windows (see touch_windows.go);
// XInput itself has no touch data.

// Finger is one contact on a pad, x/y normalised 0..1 (0,0 = top-left).
type Finger struct {
	D bool    `json:"d"`
	X float32 `json:"x"`
	Y float32 `json:"y"`
}

// TouchPad is one physical pad: up to two fingers plus the pad click.
type TouchPad struct {
	F [2]Finger `json:"f"`
	C bool      `json:"c"`
}

// Touch holds every pad of the active controller (DS4/DS5/Edge: 1 pad).
type Touch struct {
	N uint8       `json:"n"` // number of pads reporting (0 = no touch device)
	P [2]TouchPad `json:"p"`
}

var (
	touchMu  sync.Mutex
	touchNow Touch
)

func setTouch(t Touch) { touchMu.Lock(); touchNow = t; touchMu.Unlock() }
func getTouch(dev string) Touch {
	touchMu.Lock()
	t := touchNow
	touchMu.Unlock()
	if t.N == 0 {
		t = sdlGetTouch(dev) // Sony HID first, else the SDL3 pad being shown (Steam Controller etc.)
	}
	return t
}

const sonyVID = 0x054C

// sonyKind: 4 = DualShock 4, 5 = DualSense / DualSense Edge, 0 = not a Sony pad we read.
func sonyKind(vid, pid uint16) int {
	if vid != sonyVID {
		return 0
	}
	switch pid {
	case 0x05C4, 0x09CC, 0x0BA0: // DS4 v1, DS4 v2, DS4 USB wireless adapter
		return 4
	case 0x0CE6, 0x0DF2: // DualSense, DualSense Edge
		return 5
	}
	return 0
}

func xy12(b []byte, o int) (int, int) {
	x := int(b[o]) | int(b[o+1]&0x0F)<<8
	y := int(b[o+1]>>4) | int(b[o+2])<<4
	return x, y
}

func clamp01(v float32) float32 {
	if v < 0 {
		return 0
	}
	if v > 1 {
		return 1
	}
	return v
}

// parseSony decodes an input report (report ID in r[0]). ok=false if it carries no touch data
// (e.g. the short Bluetooth report, which is fixed by asking for the full reports).
func parseSony(kind int, r []byte) (tp TouchPad, ok bool) {
	if len(r) < 2 {
		return
	}
	var touch, btn int // offsets of the first touch contact and of the byte holding the pad-click bit
	var w, h float32
	switch kind {
	case 4:
		w, h = 1920, 942
		switch {
		case r[0] == 0x01 && len(r) >= 43:
			touch, btn = 35, 7
		case r[0] == 0x11 && len(r) >= 45:
			touch, btn = 37, 9
		default:
			return
		}
	case 5:
		w, h = 1920, 1080
		switch {
		case r[0] == 0x01 && len(r) >= 41:
			touch, btn = 33, 10
		case r[0] == 0x31 && len(r) >= 42:
			touch, btn = 34, 11
		default:
			return
		}
	default:
		return
	}
	for i := 0; i < 2; i++ {
		o := touch + i*4
		if r[o]&0x80 != 0 { // bit 7 set = finger not on the pad
			continue
		}
		x, y := xy12(r, o+1)
		tp.F[i] = Finger{D: true, X: clamp01(float32(x) / (w - 1)), Y: clamp01(float32(y) / (h - 1))}
	}
	tp.C = r[btn]&0x02 != 0
	return tp, true
}
