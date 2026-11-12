package main

// Remembers the app window's size (and whether it was maximized) between runs.
// The page reports its size when the user resizes the window; the next time the
// window opens it gets that size again, centered on the screen.
// Stored in %LOCALAPPDATA%\GamepadDisplay\window.json (machine-specific, not in config.json).

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
)

type winState struct {
	W   int  `json:"w"`
	H   int  `json:"h"`
	Max bool `json:"max"`
}

var winMu sync.Mutex

func winStatePath() string {
	dir := os.Getenv("LOCALAPPDATA")
	if dir == "" {
		return filepath.Join(baseDir, "window.json")
	}
	return filepath.Join(dir, "GamepadDisplay", "window.json")
}

func loadWinState() (winState, bool) {
	winMu.Lock()
	defer winMu.Unlock()
	var s winState
	b, err := os.ReadFile(winStatePath())
	if err != nil || json.Unmarshal(b, &s) != nil || s.W < 400 || s.H < 300 {
		return winState{}, false
	}
	return s, true
}

func saveWinState(s winState) {
	winMu.Lock()
	defer winMu.Unlock()
	p := winStatePath()
	_ = os.MkdirAll(filepath.Dir(p), 0755)
	b, _ := json.Marshal(s)
	_ = os.WriteFile(p, b, 0644)
}

func registerWindowRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/api/window", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		var in winState
		if json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&in) != nil {
			http.Error(w, "bad request", 400)
			return
		}
		old, ok := loadWinState()
		if !ok {
			old = winState{W: 1280, H: 820}
		}
		if in.Max {
			// Keep the last normal size so un-maximizing goes back to it.
			old.Max = true
			saveWinState(old)
		} else if in.W >= 400 && in.H >= 300 && in.W <= 10000 && in.H <= 10000 {
			saveWinState(winState{W: in.W, H: in.H})
		}
		w.WriteHeader(204)
	})
}
