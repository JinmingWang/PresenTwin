package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"path"
	"strings"
	"sync"
	"time"
)

// A presentation has its own read-only origin. The editor answers file requests
// using the directory handle picked by the presenter, including external folders.
type preview struct {
	token     string
	base      string
	jobs      chan *assetRequest
	pending   sync.Map
	done      chan struct{}
	lease     *time.Timer
	closeOnce sync.Once
	server    *http.Server
}
type assetRequest struct {
	ID    string `json:"id"`
	Path  string `json:"path"`
	reply chan assetReply
	done  chan struct{}
}
type assetReply struct {
	content io.ReadSeeker
	release func()
	mime    string
	found   bool
}

func (p *preview) close() {
	p.closeOnce.Do(func() { close(p.done); p.server.Close() })
}

func (p *preview) serve(w http.ResponseWriter, r *http.Request) {
	prefix := "/" + p.token + "/"
	if r.Host != p.server.Addr || !strings.HasPrefix(r.URL.Path, prefix) || (r.Method != "GET" && r.Method != "HEAD") {
		http.NotFound(w, r)
		return
	}
	name := strings.TrimPrefix(r.URL.Path, prefix)
	if name == "" || strings.HasSuffix(name, "/") {
		name += "index.html"
	}
	if !fs.ValidPath(name) || strings.ContainsAny(name, ":\\\x00") {
		http.NotFound(w, r)
		return
	}
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") {
			http.NotFound(w, r)
			return
		}
	}
	req := &assetRequest{ID: token(), Path: name, reply: make(chan assetReply), done: make(chan struct{})}
	p.pending.Store(req.ID, req)
	defer p.pending.Delete(req.ID)
	defer close(req.done)
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	select {
	case p.jobs <- req:
	case <-p.done:
		return
	case <-ctx.Done():
		http.Error(w, "Presentation timed out", 504)
		return
	}
	select {
	case <-p.done:
		return
	case <-ctx.Done():
		http.Error(w, "Presentation timed out", 504)
		return
	case result := <-req.reply:
		if result.release != nil {
			defer result.release()
		}
		if !result.found {
			http.NotFound(w, r)
			return
		}
		h := w.Header()
		h.Set("Access-Control-Allow-Origin", "*")
		h.Set("Content-Security-Policy", "sandbox allow-scripts")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		if result.mime == "" || result.mime == "application/octet-stream" {
			if typ := mime.TypeByExtension(path.Ext(name)); typ != "" {
				result.mime = typ
			}
		}
		h.Set("Content-Type", result.mime)
		h.Set("Cache-Control", "private, max-age=0, must-revalidate")
		http.ServeContent(w, r, path.Base(name), time.Time{}, result.content)
	}
}

func (s *workspace) previewAPI(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/preview/open" {
		listener, err := net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			http.Error(w, err.Error(), 500)
			return
		}
		p := &preview{token: token(), jobs: make(chan *assetRequest), done: make(chan struct{})}
		addr := listener.Addr().String()
		p.base = "http://" + addr + "/" + p.token + "/"
		p.server = &http.Server{Addr: addr, Handler: http.HandlerFunc(p.serve), ReadHeaderTimeout: 5 * time.Second}
		p.lease = time.AfterFunc(3*time.Minute, p.close)
		s.previews.Store(p.token, p)
		go func() { defer s.previews.Delete(p.token); defer p.lease.Stop(); p.server.Serve(listener) }()
		json.NewEncoder(w).Encode(map[string]string{"id": p.token, "base": p.base})
		return
	}
	value, ok := s.previews.Load(r.URL.Query().Get("id"))
	if !ok {
		http.NotFound(w, r)
		return
	}
	p := value.(*preview)
	switch r.URL.Path {
	case "/preview/close":
		p.close()
	case "/preview/next":
		p.lease.Reset(3 * time.Minute)
		select {
		case job := <-p.jobs:
			json.NewEncoder(w).Encode(job)
		case <-p.done:
			http.NotFound(w, r)
		case <-r.Context().Done():
			return
		case <-time.After(20 * time.Second):
			w.WriteHeader(http.StatusNoContent)
		}
	case "/preview/reply":
		job, ok := p.pending.LoadAndDelete(r.URL.Query().Get("job"))
		if !ok {
			http.NotFound(w, r)
			return
		}
		req := job.(*assetRequest)
		result := assetReply{mime: r.Header.Get("Content-Type")}
		if r.URL.Query().Get("missing") == "" {
			if r.ContentLength >= 0 && r.ContentLength <= 4<<20 {
				data, err := io.ReadAll(r.Body)
				result.content, result.found = bytes.NewReader(data), err == nil
			} else if f, err := os.CreateTemp("", "presentwin-media-*"); err == nil {
				_, err = io.Copy(f, r.Body)
				result.content, result.found = f, err == nil
				result.release = func() { f.Close(); os.Remove(f.Name()) }
			}
		}
		select {
		case req.reply <- result:
		case <-req.done:
			if result.release != nil {
				result.release()
			}
		}
	default:
		http.NotFound(w, r)
	}
}
