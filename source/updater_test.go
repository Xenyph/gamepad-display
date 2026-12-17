package main

import (
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestCheckFindsInstaller(t *testing.T) {
	body, _ := os.ReadFile("testdata/release-v1.0.json")
	newer := strings.ReplaceAll(string(body), "v1.0", "v99.0")
	// add the installer asset the 1.2+ workflow attaches
	newer = strings.Replace(newer, `"assets": [`, `"assets": [
  {"name":"GamepadDisplay-Setup.exe","browser_download_url":"https://github.com/Xenyph/gamepad-display/releases/download/v99.0/GamepadDisplay-Setup.exe","digest":"sha256:`+strings.Repeat("ab", 32)+`"},`, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(newer)) }))
	defer srv.Close()
	old := releasesAPI
	releasesAPI = srv.URL
	defer func() { releasesAPI = old }()
	got := checkGitHub()
	if got.State != "available" || got.Installer != "https://github.com/Xenyph/gamepad-display/releases/download/v99.0/GamepadDisplay-Setup.exe" || got.Digest != strings.Repeat("ab", 32) {
		t.Fatalf("got %+v", got)
	}
	// 1.0 / 1.1 releases have no installer: nothing to install from the app
	body2, _ := os.ReadFile("testdata/release-v1.0.json")
	srv2 := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(strings.ReplaceAll(string(body2), "v1.0", "v99.0")))
	}))
	defer srv2.Close()
	releasesAPI = srv2.URL
	if got := checkGitHub(); got.Installer != "" {
		t.Fatalf("no installer asset expected, got %q", got.Installer)
	}
}

func TestCheckIgnoresForeignInstallerURL(t *testing.T) {
	body := `{"tag_name":"v99.0","html_url":"https://github.com/Xenyph/gamepad-display/releases/tag/v99.0","assets":[
	 {"name":"GamepadDisplay-Setup.exe","browser_download_url":"https://evil.example/GamepadDisplay-Setup.exe","digest":"sha256:` + strings.Repeat("ab", 32) + `"}]}`
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(body)) }))
	defer srv.Close()
	old := releasesAPI
	releasesAPI = srv.URL
	defer func() { releasesAPI = old }()
	if got := checkGitHub(); got.Installer != "" {
		t.Fatalf("foreign URL must be ignored, got %q", got.Installer)
	}
}

func TestDownloadVerified(t *testing.T) {
	payload := []byte("pretend installer")
	sum := sha256.Sum256(payload)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write(payload) }))
	defer srv.Close()
	old := installerPrefix
	installerPrefix = srv.URL + "/"
	defer func() { installerPrefix = old }()
	dir := t.TempDir()

	p, err := downloadVerified(srv.URL+"/x/GamepadDisplay-Setup.exe", hex.EncodeToString(sum[:]), dir)
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(p); string(b) != string(payload) || filepath.Dir(p) != dir {
		t.Fatalf("wrong file %s", p)
	}
	// wrong fingerprint: refused and nothing left behind
	if _, err := downloadVerified(srv.URL+"/y/GamepadDisplay-Setup.exe", strings.Repeat("00", 32), dir); err == nil {
		t.Fatal("a file that doesn't match its fingerprint must be refused")
	}
	if left, _ := filepath.Glob(filepath.Join(dir, "*")); len(left) != 1 {
		t.Fatalf("bad download should be deleted, folder has %v", left)
	}
	// not from the project's release downloads: refused before downloading
	if _, err := downloadVerified("https://evil.example/GamepadDisplay-Setup.exe", hex.EncodeToString(sum[:]), dir); err == nil {
		t.Fatal("foreign URL must be refused")
	}
	if _, err := downloadVerified(srv.URL+"/z/GamepadDisplay-Setup.exe", "", dir); err == nil {
		t.Fatal("missing fingerprint must be refused")
	}
}
