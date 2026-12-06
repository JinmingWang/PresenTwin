// PresenTwin's native launcher serves one writable workspace on loopback.
package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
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
	root                          *os.Root
	address, identity, key, build string
	upgrade                       *handover
	previews                      sync.Map
	writes                        sync.Mutex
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
	build, err := executableBuild()
	if err != nil {
		return err
	}
	for port := start; port < start+100; port++ {
		address := fmt.Sprintf("127.0.0.1:%d", port)
		url := "http://" + address
		listener, err := net.Listen("tcp4", address)
		if err != nil {
			if running, ok := peerBuild(address, identity); ok {
				if running == build {
					return openBrowser(url)
				}
				// Pre-handover helpers can only be stopped by their owner.
				if running == "" {
					return openBrowser(url + "/?pt-upgrade=legacy")
				}
				if err := requestHandover(address, identity); err != nil {
					return err
				}
				for {
					time.Sleep(400 * time.Millisecond)
					listener, err = net.Listen("tcp4", address)
					if err == nil {
						break
					}
					if current, ok := peerBuild(address, identity); ok && current == build {
						return openBrowser(url)
					}
				}
			} else {
				continue
			}
		}
		s := &workspace{root: root, address: address, key: token(), identity: identity, build: build}
		// Keep the workspace reachable when the browser sleeps or all tabs close.
		server := http.Server{Handler: s, ReadHeaderTimeout: 5 * time.Second}
		drained := make(chan struct{})
		s.upgrade = &handover{pending: make(chan struct{}), shutdown: func() {
			go func() {
				server.Shutdown(context.Background())
				close(drained)
			}()
		}}
		if err := openBrowser(url); err != nil {
			listener.Close()
			return err
		}
		err = server.Serve(listener)
		if errors.Is(err, http.ErrServerClosed) {
			<-drained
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
