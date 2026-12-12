package main

// Optional update check.
//
// Runs at most once per app start, and only if the user said yes ("updates": "auto"
// in config.json). It makes one anonymous request to GitHub's public API asking for
// the latest release and compares its version with this one. Nothing about the user
// (settings, controller, skins, IDs) is sent. The portable version only shows a notice
// with a link to the release page. The installed version can also update itself, but
// only when the user clicks "Update now" (see updater.go).

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

const releasesPage = "https://github.com/Xenyph/gamepad-display/releases/latest"

// releasesAPI is a var only so tests can point it at a local server.
var releasesAPI = "https://api.github.com/repos/Xenyph/gamepad-display/releases/latest"

type updateInfo struct {
	State   string `json:"state"` // ask | off | checking | latest | available | error | downloading | installing
	Current string `json:"current"`
	Latest  string `json:"latest,omitempty"`
	URL     string `json:"url,omitempty"`
	// The release's installer (1.2+ releases), only from the project's release downloads
	Installer string `json:"-"`
	Digest    string `json:"-"` // sha256 hex GitHub lists for that file
	// Filled in when served: this copy is installed and the release has an installer
	CanInstall bool   `json:"canInstall"`
	Installed  bool   `json:"installed"`
	Problem    string `json:"problem,omitempty"` // why "Update now" failed
}

var upd struct {
	sync.Mutex
	info    updateInfo
	started bool
}

// updatePref reads the user's choice from the raw config: "auto", "off" or "" (not asked yet).
func updatePref(raw []byte) string {
	var p struct {
		Updates string `json:"updates"`
	}
	_ = json.Unmarshal(raw, &p)
	return p.Updates
}

// initUpdates is called once at boot.
func initUpdates(raw []byte) {
	upd.Lock()
	upd.info = updateInfo{Current: version, State: "ask"}
	upd.Unlock()
	switch updatePref(raw) {
	case "auto":
		startUpdateCheck()
	case "off":
		setUpdate(updateInfo{Current: version, State: "off"})
	}
}

func getUpdate() updateInfo {
	upd.Lock()
	defer upd.Unlock()
	return upd.info
}

func setUpdate(i updateInfo) {
	upd.Lock()
	upd.info = i
	upd.Unlock()
}

// startUpdateCheck runs the check in the background. It only ever runs once per app start.
func startUpdateCheck() bool {
	upd.Lock()
	if upd.started {
		upd.Unlock()
		return false
	}
	upd.started = true
	upd.info = updateInfo{Current: version, State: "checking"}
	upd.Unlock()
	go func() { setUpdate(checkGitHub()) }()
	return true
}

func checkGitHub() updateInfo {
	out := updateInfo{Current: version, State: "error"}
	req, err := http.NewRequest("GET", releasesAPI, nil)
	if err != nil {
		return out
	}
	req.Header.Set("User-Agent", "GamepadDisplay/"+version) // GitHub requires a User-Agent
	req.Header.Set("Accept", "application/vnd.github+json")
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		log.Println("update check:", err)
		return out
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		log.Println("update check: GitHub answered", resp.Status)
		return out
	}
	var rel struct {
		Tag        string `json:"tag_name"`
		URL        string `json:"html_url"`
		Draft      bool   `json:"draft"`
		Prerelease bool   `json:"prerelease"`
		Assets     []struct {
			Name   string `json:"name"`
			URL    string `json:"browser_download_url"`
			Digest string `json:"digest"`
		} `json:"assets"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&rel); err != nil || rel.Tag == "" {
		return out
	}
	latest := strings.TrimPrefix(strings.TrimPrefix(strings.TrimSpace(rel.Tag), "v"), "V")
	if latest == "" || strings.Trim(latest, "0123456789.") != "" {
		log.Println("update check: unexpected tag", rel.Tag)
		return out
	}
	out.Latest = latest
	out.URL = releasesPage
	if strings.HasPrefix(rel.URL, "https://github.com/Xenyph/gamepad-display/releases/") {
		out.URL = rel.URL
	}
	for _, a := range rel.Assets {
		d := strings.TrimPrefix(a.Digest, "sha256:")
		if a.Name == installerName && strings.HasPrefix(a.URL, installerPrefix) && len(d) == 64 && strings.HasPrefix(a.Digest, "sha256:") {
			out.Installer, out.Digest = a.URL, strings.ToLower(d)
		}
	}
	if !rel.Draft && !rel.Prerelease && compareVersions(latest, version) > 0 {
		out.State = "available"
	} else {
		out.State = "latest"
	}
	return out
}

// compareVersions compares dotted numbers ("1.10" > "1.9"). Non-numeric parts count as 0.
func compareVersions(a, b string) int {
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(pa) || i < len(pb); i++ {
		var x, y int
		if i < len(pa) {
			x, _ = strconv.Atoi(strings.TrimSpace(pa[i]))
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(strings.TrimSpace(pb[i]))
		}
		if x != y {
			if x > y {
				return 1
			}
			return -1
		}
	}
	return 0
}

func registerUpdateRoutes(mux *http.ServeMux, cfg *config) {
	mux.HandleFunc("/api/update", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		i := getUpdate()
		i.Installed = installed
		i.CanInstall = installed && i.Installer != "" && (i.State == "available" || i.State == "downloading" || i.State == "installing")
		json.NewEncoder(w).Encode(i)
	})
	// "Update now" (installed version only): download the release's installer, check it
	// against GitHub's fingerprint, start it and quit so it can replace the app.
	mux.HandleFunc("/api/update/install", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		i := getUpdate()
		if !installed || i.State != "available" || i.Installer == "" {
			http.Error(w, "no update to install", 400)
			return
		}
		i.State, i.Problem = "downloading", ""
		setUpdate(i)
		go installUpdate(i)
		w.WriteHeader(204)
	})
	// Called once, right after the user answers "yes" in the first-start popup.
	// Settings changes only apply on the next start, so the app never checks during use.
	mux.HandleFunc("/api/update/check", func(w http.ResponseWriter, r *http.Request) {
		raw, _ := cfg.get()
		if r.Method != http.MethodPost || updatePref(raw) != "auto" {
			http.Error(w, "not allowed", 400)
			return
		}
		startUpdateCheck()
		w.WriteHeader(204)
	})
	mux.HandleFunc("/api/update/open", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		u := getUpdate().URL
		if u == "" {
			u = releasesPage
		}
		openURL(u)
		w.WriteHeader(204)
	})
}
