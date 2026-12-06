// Launchers keep a workspace on the same origin across upgrades. A replacement
// waits until the incumbent has drained its browser sessions before binding.
package main

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net"
	"net/http"
	"os"
	"sync"
	"time"
)

type handover struct {
	mu       sync.Mutex
	clients  int
	pending  chan struct{}
	timer    *time.Timer
	shutdown func()
	draining bool
}

func (h *handover) idleLocked() {
	if h.clients != 0 || h.timer != nil {
		return
	}
	select {
	case <-h.pending:
	default:
		return
	}
	var timer *time.Timer
	timer = time.AfterFunc(2*time.Second, func() {
		h.mu.Lock()
		defer h.mu.Unlock()
		if h.timer == timer && h.clients == 0 {
			h.draining = true
			h.shutdown()
		}
	})
	h.timer = timer
}

func (h *handover) join() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.draining {
		return false
	}
	h.clients++
	if h.timer != nil {
		h.timer.Stop()
		h.timer = nil
	}
	return true
}
func (h *handover) leave() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.clients--
	h.idleLocked()
}
func (h *handover) request() {
	h.mu.Lock()
	defer h.mu.Unlock()
	select {
	case <-h.pending:
	default:
		close(h.pending)
	}
	h.idleLocked()
}

func executableBuild() (string, error) {
	name, err := os.Executable()
	if err != nil {
		return "", err
	}
	f, err := os.Open(name)
	if err != nil {
		return "", err
	}
	defer f.Close()
	hash := sha256.New()
	if _, err = io.Copy(hash, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(hash.Sum(nil)), nil
}

// Dial the selected loopback port directly, without proxies or redirects.
func probe(address, method, route, identity string) (*http.Response, error) {
	req, err := http.NewRequest(method, "http://"+address+route, nil)
	if err != nil {
		return nil, err
	}
	if method == http.MethodPost {
		req.Header.Set("X-PresenTwin-Workspace", identity)
	}
	conn, err := net.DialTimeout("tcp4", address, time.Second)
	if err != nil {
		return nil, err
	}
	conn.SetDeadline(time.Now().Add(time.Second))
	if err = req.Write(conn); err != nil {
		conn.Close()
		return nil, err
	}
	resp, err := http.ReadResponse(bufio.NewReader(conn), req)
	if err != nil {
		conn.Close()
		return nil, err
	}
	resp.Body = struct {
		io.Reader
		io.Closer
	}{resp.Body, conn}
	return resp, nil
}

func peerBuild(address, identity string) (string, bool) {
	resp, err := probe(address, "GET", "/identity", identity)
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 65))
	return resp.Header.Get("X-PresenTwin-Build"), err == nil && resp.StatusCode == 200 && string(body) == identity
}

func requestHandover(address, identity string) error {
	resp, err := probe(address, "POST", "/handover", identity)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusAccepted {
		return errors.New("existing helper declined the upgrade")
	}
	return nil
}
