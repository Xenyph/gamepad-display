package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

// Replays GitHub's real "latest release" answer (saved 2026-12-12) through checkGitHub.
func TestCheckGitHubRealAnswer(t *testing.T) {
	body, err := os.ReadFile("testdata/release-v1.0.json")
	if err != nil {
		t.Fatal(err)
	}
	serve := func(b string) *httptest.Server {
		return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !strings.HasPrefix(r.Header.Get("User-Agent"), "GamepadDisplay/") {
				t.Error("missing User-Agent")
			}
			w.Write([]byte(b))
		}))
	}
	old := releasesAPI
	defer func() { releasesAPI = old }()

	// GitHub's latest is 1.0: an app at 1.0 or newer is up to date
	s := serve(string(body))
	releasesAPI = s.URL
	got := checkGitHub()
	s.Close()
	if got.State != "latest" || got.Latest != "1.0" {
		t.Fatalf("same version: got %+v", got)
	}

	// A newer release on GitHub -> update available with that release's link
	newer := strings.ReplaceAll(string(body), "v1.0", "v99.0")
	s = serve(newer)
	releasesAPI = s.URL
	got = checkGitHub()
	s.Close()
	if got.State != "available" || got.Latest != "99.0" || got.URL != "https://github.com/Xenyph/gamepad-display/releases/tag/v99.0" {
		t.Fatalf("newer version: got %+v", got)
	}
}
