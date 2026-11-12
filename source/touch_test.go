package main

import "testing"

func TestParseDS5USB(t *testing.T) {
	r := make([]byte, 64)
	r[0] = 0x01
	r[10] = 0x02     // pad click
	r[33] = 0x05     // finger 0 down, id 5
	x, y := 960, 540 // centre
	r[34] = byte(x & 0xFF)
	r[35] = byte(x>>8) | byte(y&0x0F)<<4
	r[36] = byte(y >> 4)
	r[37] = 0x80 // finger 1 up
	tp, ok := parseSony(5, r)
	if !ok || !tp.C || !tp.F[0].D || tp.F[1].D {
		t.Fatalf("bad %+v", tp)
	}
	if tp.F[0].X < 0.49 || tp.F[0].X > 0.51 || tp.F[0].Y < 0.49 || tp.F[0].Y > 0.51 {
		t.Fatalf("pos %+v", tp.F[0])
	}
}

func TestParseDS4BT(t *testing.T) {
	r := make([]byte, 78)
	r[0] = 0x11
	r[37] = 0x01
	r[38], r[39], r[40] = 0xFF, 0x0F|0x00, 0x00 // x=4095 -> clamped 1, y=0
	r[41] = 0x80
	tp, ok := parseSony(4, r)
	if !ok || !tp.F[0].D || tp.F[0].X != 1 || tp.F[0].Y != 0 || tp.C {
		t.Fatalf("bad %+v", tp)
	}
	if _, ok := parseSony(4, []byte{0x01, 0, 0, 0, 0, 0, 0, 0, 0, 0}); ok {
		t.Fatal("short report must not parse")
	}
}
