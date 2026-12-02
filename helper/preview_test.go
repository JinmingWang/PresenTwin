package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestChapterRequestUsesFolderReaderAndSupportsRanges(t *testing.T) {
	p := &preview{
		token: "talk", server: &http.Server{Addr: "127.0.0.1:23456"},
		jobs: make(chan *assetRequest), done: make(chan struct{}),
	}
	var s workspace
	s.previews.Store("talk", p)
	r := httptest.NewRequest("GET", "http://127.0.0.1:23456/talk/chapters/opening/clip.mp4", nil)
	r.Header.Set("Range", "bytes=2-4")
	w := httptest.NewRecorder()
	finished := make(chan struct{})
	go func() {
		defer close(finished)
		p.serve(w, r)
	}()
	job := <-p.jobs
	if job.Path != "chapters/opening/clip.mp4" {
		t.Fatalf("requested %q", job.Path)
	}
	reply := httptest.NewRequest("POST", "/preview/reply?id=talk&job="+job.ID, strings.NewReader("0123456789"))
	reply.Header.Set("Content-Type", "video/mp4")
	s.previewAPI(httptest.NewRecorder(), reply)
	<-finished
	if w.Code != 206 || w.Body.String() != "234" || w.Header().Get("Content-Range") != "bytes 2-4/10" {
		t.Fatalf("unexpected preview range: %d %q %v", w.Code, w.Body, w.Header())
	}
}
