package main

import (
	"bytes"
	"os"
	"strings"
	"testing"
	"unicode/utf16"
)

// The exe's built-in app info (app.rc → rsrc_windows_amd64.syso) must match `version`.
// After changing the version: update app.rc, then rebuild the .syso
// (llvm-rc /FO app.res app.rc && llvm-cvtres /machine:x64 /out:rsrc_windows_amd64.syso app.res).
func TestVersionInfoMatchesVersion(t *testing.T) {
	parts := strings.Split(version, ".")
	for len(parts) < 4 {
		parts = append(parts, "0")
	}
	full := strings.Join(parts, ".")
	rc, err := os.ReadFile("app.rc")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(rc), `"ProductVersion", "`+full+`"`) || !strings.Contains(string(rc), "FILEVERSION "+strings.Join(parts, ",")) {
		t.Fatalf("app.rc doesn't say version %s", full)
	}
	syso, err := os.ReadFile("rsrc_windows_amd64.syso")
	if err != nil {
		t.Fatal(err)
	}
	u := utf16.Encode([]rune(full))
	b := make([]byte, 0, len(u)*2)
	for _, c := range u {
		b = append(b, byte(c), byte(c>>8))
	}
	if !bytes.Contains(syso, b) {
		t.Fatalf("rsrc_windows_amd64.syso wasn't rebuilt for version %s", full)
	}
}
