// Gamepad Display: shows controller input as a transparent overlay for OBS.
// Single executable, Go standard library only.
package main

import (
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const (
	appName = "Gamepad Display"
	port    = 7531
)

//go:embed web
var webFS embed.FS

var (
	baseDir    string // the user's own files: config.json, log, controllers/, skins/, themes/ (see paths.go)
	appURL     = fmt.Sprintf("http://127.0.0.1:%d/", port)
	overlayURL = fmt.Sprintf("http://127.0.0.1:%d/overlay", port)
	historyURL = fmt.Sprintf("http://127.0.0.1:%d/history", port)
)

// ---------- input state ----------

// PadState is what the overlay receives. Keys are short to keep events small.
type PadState struct {
	Connected bool    `json:"c"`
	Slot      int     `json:"s"` // 0-3, -1 when nothing is connected
	Buttons   uint32  `json:"b"` // XInput bits, plus 0x10000 Capture/Share and 0x20000-0x100000 paddles (SDL3 pads)
	LT        uint8   `json:"lt"`
	RT        uint8   `json:"rt"`
	LX        int16   `json:"lx"`
	LY        int16   `json:"ly"`
	RX        int16   `json:"rx"`
	RY        int16   `json:"ry"`
	Pads      [4]bool `json:"p"` // which XInput slots are connected
	Dev       string  `json:"d"` // id of the controller being shown ("x0".."x3" XInput, "s:<name>" SDL3)
	Name      string  `json:"n"` // its name, for the status badge
	T         Touch   `json:"t"` // touchpad fingers (Sony pads over HID)
}

// ---------- event hub (Server-Sent Events) ----------

type hub struct {
	mu      sync.Mutex
	clients map[chan []byte]struct{}
	last    map[string][]byte // last payload per event name, sent to new clients
}

// appHub is the running event hub (used at quit to tell the app window to close).
var appHub *hub

func newHub() *hub {
	return &hub{clients: map[chan []byte]struct{}{}, last: map[string][]byte{}}
}

func (h *hub) publish(event string, data []byte) {
	msg := []byte("event: " + event + "\ndata: " + string(data) + "\n\n")
	h.mu.Lock()
	h.last[event] = msg
	for c := range h.clients {
		select {
		case c <- msg:
		default: // slow client: drop this frame, the next one will catch up
		}
	}
	h.mu.Unlock()
}

func (h *hub) serve(w http.ResponseWriter, r *http.Request) {
	fl, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", 500)
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	c := make(chan []byte, 64)
	isApp := r.URL.Query().Get("app") == "1"
	h.mu.Lock()
	h.clients[c] = struct{}{}
	if isApp {
		appWinCount++
		appWinGen++
	}
	for _, k := range []string{"config", "devices", "state"} {
		if m, ok := h.last[k]; ok {
			c <- m
		}
	}
	h.mu.Unlock()
	defer func() {
		h.mu.Lock()
		delete(h.clients, c)
		if isApp {
			appWindowClosed()
		}
		h.mu.Unlock()
	}()
	fl.Flush()
	ping := time.NewTicker(15 * time.Second)
	defer ping.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case m := <-c:
			if _, err := w.Write(m); err != nil {
				return
			}
			fl.Flush()
		case <-ping.C:
			if _, err := w.Write([]byte(": ping\n\n")); err != nil {
				return
			}
			fl.Flush()
		}
	}
}

// ---------- config ----------

type config struct {
	mu         sync.Mutex
	raw        []byte
	device     string // "" = automatic, else a device id from the controller list
	closeQuits bool   // closing the app window quits the whole app (default: keep running in the tray)
}

// appConfig is the running config (read when the app window closes).
var appConfig *config

// Open app windows (the main page connects to /events?app=1). When the last one closes and
// "closeQuits" is on, the app quits after a short grace period, so a page reload doesn't quit it.
var (
	appWinCount int
	appWinGen   int
)

func appWindowClosed() {
	appWinCount--
	if appWinCount > 0 || appConfig == nil {
		return
	}
	appWinGen++
	gen := appWinGen
	go func() {
		time.Sleep(4 * time.Second)
		appConfig.mu.Lock()
		quit := appConfig.closeQuits
		appConfig.mu.Unlock()
		appHub.mu.Lock()
		still := appWinCount == 0 && gen == appWinGen
		appHub.mu.Unlock()
		if quit && still {
			log.Println("app window closed, quitting (setting: close quits the app)")
			quitApp()
		}
	}()
}

// Device is one connected controller the user can pick in Settings.
type Device struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

func (c *config) path() string { return filepath.Join(baseDir, "config.json") }

func (c *config) load() {
	b, err := os.ReadFile(c.path())
	if err != nil || !json.Valid(b) {
		b = []byte("{}")
	}
	c.set(b)
}

func (c *config) set(b []byte) {
	var p struct {
		Player     int    `json:"player"` // older configs: 1-4 = fixed XInput slot
		Device     string `json:"device"`
		CloseQuits bool   `json:"closeQuits"`
	}
	_ = json.Unmarshal(b, &p)
	if p.Device == "" && p.Player >= 1 && p.Player <= 4 {
		p.Device = fmt.Sprintf("x%d", p.Player-1)
	}
	c.mu.Lock()
	c.raw = b
	c.device = p.Device
	c.closeQuits = p.CloseQuits
	c.mu.Unlock()
}

func (c *config) get() ([]byte, string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.raw, c.device
}

// ---------- main ----------

func main() {
	noWindow := flag.Bool("nowindow", false, "start in the tray without opening the window")
	flag.Parse()

	exeDir, _ := os.Getwd()
	if exe, err := os.Executable(); err == nil {
		exeDir = filepath.Dir(exe)
	}
	setupDirs(exeDir, os.Getenv("LOCALAPPDATA"))
	_ = os.MkdirAll(baseDir, 0755)
	if f, err := os.OpenFile(filepath.Join(baseDir, "gamepad-display.log"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0644); err == nil {
		log.SetOutput(f)
	}
	_ = os.MkdirAll(filepath.Join(baseDir, "controllers"), 0755)
	_ = os.MkdirAll(filepath.Join(baseDir, "skins"), 0755)
	_ = os.MkdirAll(filepath.Join(baseDir, "themes"), 0755)

	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		// Already running: just bring up the window of the running instance.
		openAppWindow()
		return
	}

	cfg := &config{}
	cfg.load()
	appConfig = cfg
	h := newHub()
	appHub = h
	raw, _ := cfg.get()
	h.publish("config", raw)
	initUpdates(raw) // optional, once per start, only if the user opted in

	mux := http.NewServeMux()
	sub, _ := fs.Sub(webFS, "web")
	static := http.FileServer(http.FS(sub))

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			serveFile(w, sub, "app.html")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		static.ServeHTTP(w, r)
	})
	mux.HandleFunc("/overlay", func(w http.ResponseWriter, r *http.Request) { serveFile(w, sub, "overlay.html") })
	mux.HandleFunc("/history", func(w http.ResponseWriter, r *http.Request) { serveFile(w, sub, "history.html") })
	mux.HandleFunc("/events", h.serve)
	mux.HandleFunc("/api/config", func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet:
			b, _ := cfg.get()
			w.Header().Set("Content-Type", "application/json")
			w.Write(b)
		case http.MethodPost:
			b, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
			if err != nil || !json.Valid(b) {
				http.Error(w, "invalid json", 400)
				return
			}
			cfg.set(b)
			if err := os.WriteFile(cfg.path(), b, 0644); err != nil {
				log.Println("save config:", err)
			}
			h.publish("config", b)
			w.WriteHeader(204)
		default:
			w.WriteHeader(405)
		}
	})
	mux.HandleFunc("/api/controllers", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(jsonFiles("controllers"))
	})
	// The game's own font (Friz Quadrata), used by the World of Warcraft theme when it is on this PC.
	// It is never bundled: the app only reads it from a WoW install, the Windows font folders or themes/fonts.
	mux.HandleFunc("/font/wow", func(w http.ResponseWriter, r *http.Request) {
		for _, p := range wowFontPaths() {
			if fi, err := os.Stat(p); err == nil && !fi.IsDir() {
				w.Header().Set("Content-Type", "font/ttf")
				w.Header().Set("Cache-Control", "no-cache")
				http.ServeFile(w, r, p)
				return
			}
		}
		http.NotFound(w, r)
	})
	mux.HandleFunc("/api/themes", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(jsonFiles("themes"))
	})
	mux.HandleFunc("/api/skins", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(userSkins())
	})
	// no-cache: the window and OBS always revalidate skin files, so edited skins show up right away
	skinFiles := http.StripPrefix("/skins/", http.FileServer(skinFS()))
	mux.Handle("/skins/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		skinFiles.ServeHTTP(w, r)
	}))
	mux.HandleFunc("/api/open-folder", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		dir := "controllers"
		if r.URL.Query().Get("f") == "skins" {
			dir = "skins"
		}
		openFolder(filepath.Join(baseDir, dir))
		w.WriteHeader(204)
	})
	// Opens the maker's social links in the default browser. Only these fixed links can be opened.
	socials := map[string]string{
		"twitch":    "https://www.twitch.tv/keystar_",
		"youtube":   "https://www.youtube.com/@Keystar_YT",
		"tiktok":    "https://www.tiktok.com/@keystar_twitch",
		"instagram": "https://www.instagram.com/keystar_twitch/",
		"x":         "https://x.com/LPLC_Keystar",
		"discord":   "https://discord.gg/JvHxukTC6A",
		"kofi":      "https://ko-fi.com/keystar",
	}
	mux.HandleFunc("/api/open-link", func(w http.ResponseWriter, r *http.Request) {
		u, ok := socials[r.URL.Query().Get("id")]
		if r.Method != http.MethodPost || !ok {
			http.Error(w, "not allowed", 400)
			return
		}
		openURL(u)
		w.WriteHeader(204)
	})
	registerUpdateRoutes(mux, cfg)
	registerWindowRoutes(mux)
	mux.HandleFunc("/api/quit", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		w.WriteHeader(204)
		go func() { time.Sleep(200 * time.Millisecond); quitApp() }()
	})
	mux.HandleFunc("/api/info", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{
			"overlay": overlayURL, "history": historyURL, "folder": filepath.Join(baseDir, "controllers"), "version": version,
		})
	})

	srv := &http.Server{Handler: localOnly(mux)}
	go func() { log.Println(srv.Serve(ln)) }()

	go pollInput(cfg, h)

	if !*noWindow {
		go openAppWindow()
	}
	runTray() // blocks until Quit
}

const version = "1.2"

// localOnly rejects requests that do not target this machine (DNS rebinding guard).
func localOnly(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := r.Host
		if i := strings.LastIndex(host, ":"); i >= 0 {
			host = host[:i]
		}
		if host != "127.0.0.1" && host != "localhost" {
			http.Error(w, "forbidden", 403)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func serveFile(w http.ResponseWriter, fsys fs.FS, name string) {
	b, err := fs.ReadFile(fsys, name)
	if err != nil {
		http.NotFound(w, nil)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Write(b)
}

// jsonFiles returns every valid <dir>/*.json next to the exe as a JSON array.
func jsonFiles(dir string) []byte {
	files, _ := filepath.Glob(filepath.Join(baseDir, dir, "*.json"))
	out := []json.RawMessage{}
	for _, f := range files {
		b, err := os.ReadFile(f)
		if err == nil && json.Valid(b) {
			out = append(out, b)
		} else {
			log.Println("skipping", f)
		}
	}
	b, _ := json.Marshal(out)
	return b
}

func wowFontPaths() []string {
	names := []string{"FRIZQT__.TTF", "frizqt__.ttf", "FrizQuadrataTT.ttf", "Friz Quadrata TT.ttf"}
	dirs := []string{filepath.Join(baseDir, "themes", "fonts")}
	if win := os.Getenv("WINDIR"); win != "" {
		dirs = append(dirs, filepath.Join(win, "Fonts"))
	}
	if la := os.Getenv("LOCALAPPDATA"); la != "" {
		dirs = append(dirs, filepath.Join(la, "Microsoft", "Windows", "Fonts"))
	}
	for _, pf := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), `C:\Program Files (x86)`, `D:\Games`, `D:\`} {
		if pf == "" {
			continue
		}
		for _, flavor := range []string{"_retail_", "_classic_", "_classic_era_", "_ptr_"} {
			dirs = append(dirs, filepath.Join(pf, "World of Warcraft", flavor, "Fonts"))
		}
	}
	var out []string
	for _, d := range dirs {
		for _, n := range names {
			out = append(out, filepath.Join(d, n))
		}
	}
	return out
}

// userSkins returns every skins/<folder>/skin.json with its folder name and URL base added.
// The user's own skin folders come first and win over a bundled folder with the same name.
func userSkins() []byte {
	var files []string
	seen := map[string]bool{}
	for _, d := range skinDirs() {
		fs, _ := filepath.Glob(filepath.Join(d, "*", "skin.json"))
		for _, f := range fs {
			if k := strings.ToLower(filepath.Base(filepath.Dir(f))); !seen[k] {
				seen[k] = true
				files = append(files, f)
			}
		}
	}
	out := []map[string]any{}
	for _, f := range files {
		b, err := os.ReadFile(f)
		var m map[string]any
		if err != nil || json.Unmarshal(b, &m) != nil {
			log.Println("skipping skin", f)
			continue
		}
		folder := filepath.Base(filepath.Dir(f))
		m["folder"] = folder
		m["base"] = "/skins/" + url.PathEscape(folder) + "/"
		out = append(out, m)
	}
	b, _ := json.Marshal(out)
	return b
}

// stickJitter is how far (out of 32767) a stick must move before it counts as a change.
// Most sticks wobble by a few units at rest; without this an untouched controller would
// still send ~125 updates a second and make every overlay redraw for nothing.
// 128 is about 0.4% of the travel: far below anything visible on screen.
const stickJitter = 128

// changed reports whether s differs from the last published state in a way worth sending.
// Sticks are compared with a small tolerance against the last *published* value, so slow
// real movement still adds up and gets sent; everything else must match exactly.
func changed(last, s PadState) bool {
	near := func(a, b int16) bool {
		d := int(a) - int(b)
		return d <= stickJitter && d >= -stickJitter
	}
	// a stick that returns exactly to center (or reaches the edge) is always sent
	exact := func(a, b int16) bool { return a == b || (b != 0 && b != 32767 && b != -32768 && b != -32767) }
	if !near(last.LX, s.LX) || !near(last.LY, s.LY) || !near(last.RX, s.RX) || !near(last.RY, s.RY) {
		return true
	}
	if !exact(last.LX, s.LX) || !exact(last.LY, s.LY) || !exact(last.RX, s.RX) || !exact(last.RY, s.RY) {
		return true
	}
	a, b := last, s
	a.LX, a.LY, a.RX, a.RY = 0, 0, 0, 0
	b.LX, b.LY, b.RX, b.RY = 0, 0, 0, 0
	return a != b
}

// pollInput reads XInput at 125 Hz and publishes only when something changed.
func pollInput(cfg *config, h *hub) {
	var last PadState
	var lastDevs []byte
	first := true
	t := time.NewTicker(8 * time.Millisecond)
	defer t.Stop()
	for range t.C {
		_, dev := cfg.get()
		s, devs := readPads(dev)
		if devs == nil {
			devs = []Device{}
		}
		if d, _ := json.Marshal(devs); string(d) != string(lastDevs) {
			h.publish("devices", d)
			lastDevs = d
		}
		s.T = getTouch(s.Dev)
		if first || changed(last, s) {
			b, _ := json.Marshal(s)
			h.publish("state", b)
			last, first = s, false
		}
	}
}
