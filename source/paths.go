package main

// Where files live.
//
// Portable (the zip, and every 1.0/1.1 copy): everything sits next to the exe, as before.
// Installed (the installer writes install.ini next to the exe): the bundled files (skins)
// stay next to the exe, and the user's own files (config.json, the log, their own skins,
// controllers and themes) go to %LOCALAPPDATA%\GamepadDisplay, because an installed
// program shouldn't write into its own folder (Program Files isn't writable).

import (
	"bufio"
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

var (
	appDir          string // folder of the exe: bundled skins
	installed       bool   // set up by the installer (install.ini next to the exe)
	installAllUsers bool   // installed for everyone on the PC (needs admin to update)
)

// setupDirs decides appDir and baseDir (the folder for the user's own files).
func setupDirs(exeDir, localAppData string) {
	appDir, baseDir = exeDir, exeDir
	installed, installAllUsers = false, false
	f, err := os.Open(filepath.Join(exeDir, "install.ini"))
	if err != nil {
		return
	}
	defer f.Close()
	installed = true
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		k, v, ok := strings.Cut(strings.TrimSpace(sc.Text()), "=")
		if ok && strings.EqualFold(strings.TrimSpace(k), "mode") {
			installAllUsers = strings.EqualFold(strings.TrimSpace(v), "all")
		}
	}
	if localAppData != "" {
		baseDir = filepath.Join(localAppData, "GamepadDisplay")
	}
}

// skinDirs lists the skin folders to read: the user's own first, then the bundled ones.
func skinDirs() []string {
	dirs := []string{filepath.Join(baseDir, "skins")}
	if appDir != "" && appDir != baseDir {
		dirs = append(dirs, filepath.Join(appDir, "skins"))
	}
	return dirs
}

// skinFS serves /skins/<folder>/<file> from the first skin folder that has it.
type multiDir []http.Dir

func (m multiDir) Open(name string) (http.File, error) {
	var first error
	for _, d := range m {
		f, err := d.Open(name)
		if err == nil {
			return f, nil
		}
		if first == nil {
			first = err
		}
	}
	return nil, first
}

func skinFS() http.FileSystem {
	var m multiDir
	for _, d := range skinDirs() {
		m = append(m, http.Dir(d))
	}
	return m
}
