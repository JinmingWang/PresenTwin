// Native pickers return the actual filesystem path. Only a picked file or a
// descendant of a picked directory may be read through its source reference.
package main

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

type nativeSource struct {
	Path string `json:"path"`
	Kind string `json:"kind"`
}

func sourcePicker(ctx context.Context, kind string) (*exec.Cmd, error) {
	folder := kind == "folder"
	switch runtime.GOOS {
	case "darwin":
		script := "POSIX path of (choose file of type {\"html\", \"htm\"})"
		if folder {
			script = "POSIX path of (choose folder)"
		}
		return exec.CommandContext(ctx, "/usr/bin/osascript", "-e", script), nil
	case "windows":
		script := "$d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='HTML|*.html;*.htm';"
		result := "$d.FileName"
		if folder {
			script = "$d=New-Object System.Windows.Forms.FolderBrowserDialog;"
			result = "$d.SelectedPath"
		}
		return exec.CommandContext(ctx, "powershell.exe", "-NoProfile", "-STA", "-Command",
			"Add-Type -AssemblyName System.Windows.Forms; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);"+
				script+"if ($d.ShowDialog() -eq 'OK') { [Console]::Write("+result+") }"), nil
	default:
		if path, err := exec.LookPath("zenity"); err == nil {
			arg := "--file-filter=HTML | *.html *.htm *.HTML *.HTM"
			if folder {
				arg = "--directory"
			}
			return exec.CommandContext(ctx, path, "--file-selection", arg), nil
		}
		if path, err := exec.LookPath("kdialog"); err == nil {
			if folder {
				return exec.CommandContext(ctx, path, "--getexistingdirectory", "."), nil
			}
			return exec.CommandContext(ctx, path, "--getopenfilename", ".", "*.html *.htm"), nil
		}
		return nil, errors.New("no desktop file picker available")
	}
}

func (s *workspace) sourceAPI(w http.ResponseWriter, r *http.Request) {
	var req struct{ Kind, Key, Path string }
	if json.NewDecoder(r.Body).Decode(&req) != nil {
		http.Error(w, "Invalid source request", 400)
		return
	}
	config, err := os.UserConfigDir()
	if err != nil {
		http.Error(w, "User configuration folder unavailable", 500)
		return
	}
	grants := filepath.Join(config, "PresenTwin", "sources", s.identity)
	if r.URL.Path == "/source/pick" {
		if req.Kind != "file" && req.Kind != "folder" {
			http.Error(w, "Invalid picker type", 400)
			return
		}
		cmd, err := sourcePicker(r.Context(), req.Kind)
		if err != nil {
			http.Error(w, "System picker unavailable", 501)
			return
		}
		out, err := cmd.Output()
		if err != nil {
			var status *exec.ExitError
			if errors.As(err, &status) && ((runtime.GOOS == "linux" && status.ExitCode() == 1 && len(status.Stderr) == 0) || strings.Contains(string(status.Stderr), "(-128)")) {
				w.WriteHeader(204)
			} else {
				http.Error(w, "System picker unavailable", 501)
			}
			return
		}
		path := strings.TrimRight(string(out), "\r\n")
		if path == "" {
			w.WriteHeader(204)
			return
		}
		path = filepath.Clean(path)
		info, err := os.Stat(path)
		if err != nil || !filepath.IsAbs(path) || (req.Kind == "folder" && !info.IsDir()) ||
			(req.Kind == "file" && (!info.Mode().IsRegular() || !htmlFile(path))) {
			http.Error(w, "Choose an HTML file or a source folder", 400)
			return
		}
		// An in-workspace selection stays portable even if picked in the OS dialog.
		if rel, err := filepath.Rel(s.root.Name(), path); err == nil && filepath.IsLocal(rel) {
			rel = filepath.ToSlash(rel)
			if rel == "." {
				rel = ""
			} else if _, err := s.path(rel); err != nil {
				http.Error(w, "Choose a visible source in the workspace", 400)
				return
			}
			json.NewEncoder(w).Encode(map[string]string{"workspacePath": rel})
			return
		}
		ref := nativeSource{path, req.Kind}
		grant, _ := json.Marshal(ref)
		key := token()
		if err = os.MkdirAll(grants, 0700); err == nil {
			err = os.WriteFile(filepath.Join(grants, key), grant, 0600)
		}
		if err != nil {
			http.Error(w, "Could not remember the selected source", 500)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"key": key, "kind": req.Kind, "path": path, "name": filepath.Base(path)})
		return
	}
	key, err := hex.DecodeString(req.Key)
	if err != nil || len(key) != 32 {
		http.Error(w, "Unknown source", 404)
		return
	}
	raw, err := os.ReadFile(filepath.Join(grants, req.Key))
	var ref nativeSource
	if err != nil || json.Unmarshal(raw, &ref) != nil {
		http.Error(w, "Reconnect this source using the picker", 404)
		return
	}
	base, name := ref.Path, req.Path
	if ref.Kind == "file" {
		if r.URL.Path != "/source/read" || name != "" {
			http.Error(w, "Only the chosen file is available", 403)
			return
		}
		base, name = filepath.Dir(base), filepath.Base(base)
	}
	root, err := os.OpenRoot(base)
	if err == nil {
		defer root.Close()
		files := workspace{root: root}
		if name == "" && r.URL.Path == "/source/list" {
			err = files.list(w, ".")
		} else if name, err = files.path(name); err == nil {
			switch r.URL.Path {
			case "/source/read":
				err = files.read(w, name)
			case "/source/list":
				err = files.list(w, name)
			default:
				http.NotFound(w, r)
				return
			}
		}
	}
	if err != nil {
		status := 400
		if errors.Is(err, fs.ErrNotExist) {
			status = 404
		}
		http.Error(w, err.Error(), status)
	}
}

func htmlFile(name string) bool {
	ext := strings.ToLower(filepath.Ext(name))
	return ext == ".html" || ext == ".htm"
}
