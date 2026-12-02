// PresenTwin's native launcher serves one writable workspace on loopback.
package main

import (
	"bufio"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"
)

type workspace struct {
	root                   *os.Root
	address, identity, key string
	previews               sync.Map
	writes                 sync.Mutex
	lifecycle              sync.Mutex
	sessions               int
	lastUse                time.Time
}

func token() string {
	var data [32]byte
	rand.Read(data[:])
	return hex.EncodeToString(data[:])
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("/usr/bin/open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}

// Probe the loopback listener directly. The helper never needs an outbound HTTP client.
func existing(address, identity string) bool {
	conn, err := net.DialTimeout("tcp4", address, time.Second)
	if err != nil {
		return false
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(time.Second))
	req, err := http.NewRequest(http.MethodGet, "http://"+address+"/identity", nil)
	if err != nil || req.Write(conn) != nil {
		return false
	}
	resp, err := http.ReadResponse(bufio.NewReader(conn), req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 65))
	return resp.StatusCode == http.StatusOK && err == nil && string(body) == identity
}

func run(directory string) error {
	rootPath, err := filepath.Abs(directory)
	if err != nil {
		return err
	}
	rootPath, err = filepath.EvalSymlinks(rootPath)
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(rootPath)
	if err != nil {
		return err
	}
	defer root.Close()
	// Match previous launcher origins so remembered external sources still work.
	digest := sha256.Sum256([]byte(rootPath))
	identity := hex.EncodeToString(digest[:])
	start := 20000 + int(binary.BigEndian.Uint32(digest[:4])%20000)
	for port := start; port < start+100; port++ {
		address := fmt.Sprintf("127.0.0.1:%d", port)
		url := "http://" + address
		listener, err := net.Listen("tcp4", address)
		if err != nil {
			if existing(address, identity) {
				return openBrowser(url)
			}
			// Reserved and occupied ports vary across operating systems.
			continue
		}
		s := &workspace{root: root, address: address, key: token(), identity: identity, lastUse: time.Now()}
		server := http.Server{Handler: s, ReadHeaderTimeout: 5 * time.Second}
		done := make(chan struct{})
		defer close(done)
		go func() {
			ticker := time.NewTicker(2 * time.Second)
			defer ticker.Stop()
			for {
				select {
				case <-done:
					return
				case <-ticker.C:
					s.lifecycle.Lock()
					idle := s.sessions == 0 && time.Since(s.lastUse) > 90*time.Second
					s.lifecycle.Unlock()
					if idle {
						server.Close()
						return
					}
				}
			}
		}()
		if err := openBrowser(url); err != nil {
			listener.Close()
			return err
		}
		err = server.Serve(listener)
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	}
	return errors.New("could not open a local port for PresenTwin")
}

func main() {
	exe, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	directory := flag.String("workspace", filepath.Dir(exe), "folder containing PresenTwin.html and settings.json")
	flag.Parse()
	if err := run(*directory); err != nil {
		log.Fatal(err)
	}
}
