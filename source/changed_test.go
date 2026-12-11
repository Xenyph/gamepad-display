package main

import "testing"

func TestChangedIgnoresStickJitter(t *testing.T) {
	base := PadState{Connected: true, LX: 1200, LY: -800}
	jit := base
	jit.LX += 60
	jit.LY -= 100
	if changed(base, jit) {
		t.Fatal("small wobble should not count as a change")
	}
}

func TestChangedSendsRealMoves(t *testing.T) {
	base := PadState{Connected: true, LX: 1200}
	mv := base
	mv.LX += 129
	if !changed(base, mv) {
		t.Fatal("a move past the tolerance must be sent")
	}
	// slow drift adds up: compared to the last published value, not the last read
	step := base
	for i := 0; i < 3; i++ {
		step.LX += 50
	}
	if !changed(base, step) {
		t.Fatal("small steps that add up past the tolerance must be sent")
	}
}

func TestChangedSendsCenterAndEdge(t *testing.T) {
	base := PadState{Connected: true, LX: 40, RY: 32700}
	c := base
	c.LX = 0
	if !changed(base, c) {
		t.Fatal("returning exactly to center must be sent")
	}
	e := base
	e.RY = 32767
	if !changed(base, e) {
		t.Fatal("reaching the edge must be sent")
	}
}

func TestChangedButtonsTriggersAlwaysSent(t *testing.T) {
	base := PadState{Connected: true}
	b := base
	b.Buttons = 0x1000
	if !changed(base, b) {
		t.Fatal("button press must be sent")
	}
	tr := base
	tr.LT = 1
	if !changed(base, tr) {
		t.Fatal("trigger change must be sent")
	}
	tc := base
	tc.T.N = 1
	if !changed(base, tc) {
		t.Fatal("touch change must be sent")
	}
	if changed(base, base) {
		t.Fatal("identical state is not a change")
	}
}
