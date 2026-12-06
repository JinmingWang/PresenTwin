package main

import (
	"bytes"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"strings"
	"time"
)

func (s *workspace) session(w http.ResponseWriter, r *http.Request) {
	if !s.upgrade.join() {
		http.Error(w, "Updating", http.StatusServiceUnavailable)
		return
	}
	defer s.upgrade.leave()
	upgrade := s.upgrade.pending
	w.Header().Set("Content-Type", "text/event-stream")
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	for {
		if _, err := io.WriteString(w, ": open\n\n"); err != nil {
			return
		}
		if err := http.NewResponseController(w).Flush(); err != nil {
			return
		}
		select {
		case <-r.Context().Done():
			return
		case <-upgrade:
			if _, err := io.WriteString(w, "event: upgrade\ndata: pending\n\n"); err != nil {
				return
			}
			upgrade = nil
		case <-ticker.C:
		}
	}
}

func (s *workspace) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("X-Frame-Options", "DENY")
	h.Set("Referrer-Policy", "no-referrer")
	if r.Host != s.address {
		http.Error(w, "Forbidden", 403)
		return
	}
	if r.Method == "GET" {
		switch r.URL.Path {
		case "/identity":
			w.Header().Set("X-PresenTwin-Build", s.build)
			io.WriteString(w, s.identity)
		case "/session":
			if r.Header.Get("Sec-Fetch-Site") != "same-origin" {
				http.Error(w, "Forbidden", 403)
				return
			}
			s.session(w, r)
		case "/", "/PresenTwin.html":
			page, err := s.root.ReadFile("PresenTwin.html")
			if err != nil {
				http.Error(w, err.Error(), 500)
				return
			}
			h.Set("Content-Type", "text/html; charset=utf-8")
			meta := `<head><meta name="presentwin-local" content="` + s.key + `"><meta name="presentwin-workspace" content="` + s.identity + `">`
			if _, err := sourcePicker(r.Context(), "file"); err == nil {
				meta += `<meta name="presentwin-source-picker" content="native">`
			}
			w.Write(bytes.Replace(page, []byte("<head>"), []byte(meta), 1))
		default:
			http.NotFound(w, r)
		}
		return
	}
	if r.Method != "POST" {
		http.Error(w, "Method not allowed", 405)
		return
	}
	// Only another native launcher for this workspace can request a handover.
	if r.URL.Path == "/handover" && r.Header.Get("Origin") == "" && r.Header.Get("Sec-Fetch-Site") == "" &&
		s.identity != "" && r.Header.Get("X-PresenTwin-Workspace") == s.identity && s.upgrade != nil {
		s.upgrade.request()
		w.WriteHeader(http.StatusAccepted)
		return
	}
	// A returning tab can renew its per-launch key for the same workspace.
	if r.URL.Path == "/connection" && r.Header.Get("Origin") == "http://"+s.address &&
		s.identity != "" && r.Header.Get("X-PresenTwin-Workspace") == s.identity {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{"key": s.key})
		return
	}
	if r.Header.Get("Origin") != "http://"+s.address || subtle.ConstantTimeCompare([]byte(r.Header.Get("X-PresenTwin-Key")), []byte(s.key)) != 1 {
		http.Error(w, "Forbidden", 403)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/source/") {
		s.sourceAPI(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/preview/") {
		s.previewAPI(w, r)
		return
	}
	var req struct {
		Path string          `json:"path"`
		Data json.RawMessage `json:"data"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	name := "."
	var err error
	if r.URL.Path != "/list" || req.Path != "" {
		name, err = s.path(req.Path)
	}
	if err == nil {
		switch r.URL.Path {
		case "/read":
			err = s.read(w, name)
		case "/list":
			err = s.list(w, name)
		case "/save":
			err = s.save(name, req.Data)
			if err == nil {
				w.WriteHeader(204)
			}
		default:
			http.NotFound(w, r)
			return
		}
	}
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, fs.ErrNotExist) {
			status = http.StatusNotFound
		}
		http.Error(w, err.Error(), status)
	}
}
