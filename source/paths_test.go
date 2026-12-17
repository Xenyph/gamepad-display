package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestSetupDirsPortable(t *testing.T) {
	exe := t.TempDir()
	setupDirs(exe, t.TempDir())
	if installed || appDir != exe || baseDir != exe {
		t.Fatalf("portable: installed=%v appDir=%s baseDir=%s", installed, appDir, baseDir)
	}
	if got := skinDirs(); len(got) != 1 || got[0] != filepath.Join(exe, "skins") {
		t.Fatalf("portable skinDirs = %v", got)
	}
}

func TestSetupDirsInstalled(t *testing.T) {
	exe, la := t.TempDir(), t.TempDir()
	os.WriteFile(filepath.Join(exe, "install.ini"), []byte("[install]\r\nmode=all\r\n"), 0644)
	setupDirs(exe, la)
	defer setupDirs(t.TempDir(), "")
	want := filepath.Join(la, "GamepadDisplay")
	if !installed || !installAllUsers || appDir != exe || baseDir != want {
		t.Fatalf("installed: installed=%v all=%v appDir=%s baseDir=%s", installed, installAllUsers, appDir, baseDir)
	}
	// the user's own skins first, then the bundled ones
	if got := skinDirs(); len(got) != 2 || got[0] != filepath.Join(want, "skins") || got[1] != filepath.Join(exe, "skins") {
		t.Fatalf("installed skinDirs = %v", got)
	}
	os.WriteFile(filepath.Join(exe, "install.ini"), []byte("[install]\nmode=user\n"), 0644)
	setupDirs(exe, la)
	if !installed || installAllUsers {
		t.Fatal("mode=user must be a per-user install")
	}
}

func writeSkin(t *testing.T, dir, folder, name string) {
	t.Helper()
	os.MkdirAll(filepath.Join(dir, folder), 0755)
	os.WriteFile(filepath.Join(dir, folder, "skin.json"), []byte(`{"type":"image","name":"`+name+`"}`), 0644)
	os.WriteFile(filepath.Join(dir, folder, "controller.png"), []byte(name), 0644)
}

func TestSkinsFromBothFolders(t *testing.T) {
	exe, la := t.TempDir(), t.TempDir()
	os.WriteFile(filepath.Join(exe, "install.ini"), []byte("[install]\nmode=user\n"), 0644)
	setupDirs(exe, la)
	defer setupDirs(t.TempDir(), "")
	writeSkin(t, filepath.Join(exe, "skins"), "bundled", "Bundled")
	writeSkin(t, filepath.Join(exe, "skins"), "both", "Old")
	writeSkin(t, filepath.Join(baseDir, "skins"), "both", "Mine")
	writeSkin(t, filepath.Join(baseDir, "skins"), "own", "Own")

	var list []map[string]any
	json.Unmarshal(userSkins(), &list)
	names := map[string]string{}
	for _, m := range list {
		names[m["folder"].(string)] = m["name"].(string)
	}
	if len(list) != 3 || names["bundled"] != "Bundled" || names["both"] != "Mine" || names["own"] != "Own" {
		t.Fatalf("skins = %v", names)
	}

	srv := httptest.NewServer(http.StripPrefix("/skins/", http.FileServer(skinFS())))
	defer srv.Close()
	for folder, want := range map[string]string{"bundled": "Bundled", "both": "Mine", "own": "Own"} {
		r, err := http.Get(srv.URL + "/skins/" + folder + "/controller.png")
		if err != nil {
			t.Fatal(err)
		}
		b, _ := io.ReadAll(r.Body)
		r.Body.Close()
		if string(b) != want {
			t.Fatalf("%s served %q, want %q", folder, b, want)
		}
	}
	if r, _ := http.Get(srv.URL + "/skins/nope/controller.png"); r.StatusCode != 404 {
		t.Fatalf("missing skin: %d", r.StatusCode)
	}
}
