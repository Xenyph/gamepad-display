package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCompareVersions(t *testing.T) {
	cases := []struct {
		a, b string
		want int
	}{{"1.1", "1.0", 1}, {"1.0", "1.0", 0}, {"1.0.0", "1.0", 0}, {"1.10", "1.9", 1}, {"0.9", "1.0", -1}, {"2", "1.99", 1}}
	for _, c := range cases {
		if got := compareVersions(c.a, c.b); got != c.want {
			t.Errorf("compareVersions(%q,%q)=%d want %d", c.a, c.b, got, c.want)
		}
	}
}

func TestCheckGitHub(t *testing.T) {
	var ua string
	body := `{"tag_name":"v9.1","html_url":"https://github.com/Xenyph/gamepad-display/releases/tag/v9.1","draft":false,"prerelease":false}`
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ua = r.Header.Get("User-Agent")
		if r.URL.RawQuery != "" || r.Method != "GET" {
			t.Errorf("unexpected request %s %s", r.Method, r.URL)
		}
		w.Write([]byte(body))
	}))
	defer srv.Close()
	old := releasesAPI
	releasesAPI = srv.URL
	defer func() { releasesAPI = old }()

	i := checkGitHub()
	if i.State != "available" || i.Latest != "9.1" || i.URL != "https://github.com/Xenyph/gamepad-display/releases/tag/v9.1" {
		t.Fatalf("got %+v", i)
	}
	if ua != "GamepadDisplay/"+version {
		t.Errorf("user agent %q", ua)
	}
	body = `{"tag_name":"v` + version + `","html_url":"https://evil.example/x"}`
	if i = checkGitHub(); i.State != "latest" || i.URL != releasesPage {
		t.Fatalf("same version: %+v", i)
	}
	body = `{"tag_name":"<script>","html_url":""}`
	if i = checkGitHub(); i.State != "error" {
		t.Fatalf("bad tag: %+v", i)
	}
}
