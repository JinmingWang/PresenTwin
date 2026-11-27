package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

func (s *workspace) path(name string) (string, error) {
	name = strings.TrimPrefix(name, "./")
	local, err := filepath.Localize(name)
	if err != nil || !filepath.IsLocal(local) || strings.ContainsAny(name, ":\\\x00") {
		return "", errors.New("choose a relative path inside the app folder")
	}
	current := ""
	for _, part := range strings.Split(name, "/") {
		if strings.HasPrefix(part, ".") {
			return "", errors.New("choose a visible path inside the app folder")
		}
		current = filepath.Join(current, part)
		info, err := s.root.Lstat(current)
		if err != nil && !errors.Is(err, fs.ErrNotExist) {
			return "", err
		}
		if err == nil && info.Mode()&os.ModeSymlink != 0 {
			return "", errors.New("choose a path without symbolic links")
		}
	}
	return local, nil
}

type settings struct {
	ProjectFolder string `json:"projectFolder"`
}

func (s *workspace) projectFolder(data []byte) (string, error) {
	var config settings
	if err := json.Unmarshal(data, &config); err != nil {
		return "", err
	}
	return s.path(config.ProjectFolder)
}

func (s *workspace) save(name string, data json.RawMessage) error {
	if len(data) == 0 {
		return errors.New("missing JSON data")
	}
	s.writes.Lock()
	defer s.writes.Unlock()
	if name == "settings.json" {
		if _, err := s.projectFolder(data); err != nil {
			return err
		}
	} else {
		config, err := s.root.ReadFile("settings.json")
		if err != nil {
			return err
		}
		folder, err := s.projectFolder(config)
		if err != nil {
			return err
		}
		if !strings.EqualFold(filepath.Ext(name), ".json") {
			return errors.New("choose a JSON file")
		}
		if !strings.HasPrefix(name, folder+string(os.PathSeparator)) {
			// A settings change initializes the new catalog before selecting it.
			var rows []json.RawMessage
			_, err := s.root.Lstat(name)
			if filepath.Base(name) != "projects.json" || filepath.Dir(name) == "." || !errors.Is(err, fs.ErrNotExist) ||
				json.Unmarshal(data, &rows) != nil || rows == nil || len(rows) != 0 {
				return errors.New("save inside the configured project folder")
			}
		}
	}
	var formatted bytes.Buffer
	if err := json.Indent(&formatted, data, "", "  "); err != nil {
		return err
	}
	formatted.WriteByte('\n')
	dir := filepath.Dir(name)
	if err := s.root.MkdirAll(dir, 0755); err != nil {
		return err
	}
	temp := filepath.Join(dir, ".presentwin-"+token())
	f, err := s.root.OpenFile(temp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer s.root.Remove(temp)
	if info, statErr := s.root.Stat(name); statErr == nil {
		err = f.Chmod(info.Mode().Perm())
	}
	if err == nil {
		_, err = f.Write(formatted.Bytes())
	}
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return s.root.Rename(temp, name)
}

func (s *workspace) read(w http.ResponseWriter, name string) error {
	info, err := s.root.Stat(name)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return errors.New("choose a regular file")
	}
	f, err := s.root.Open(name)
	if err != nil {
		return err
	}
	defer f.Close()
	contentType := mime.TypeByExtension(filepath.Ext(name))
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("X-Modified", strconv.FormatInt(info.ModTime().UnixMilli(), 10))
	_, err = io.Copy(w, f)
	return err
}

func (s *workspace) list(w http.ResponseWriter, name string) error {
	dir, err := s.root.Open(name)
	if err != nil {
		return err
	}
	defer dir.Close()
	files, err := dir.ReadDir(-1)
	if err != nil {
		return err
	}
	type entry struct {
		Name string `json:"name"`
		Kind string `json:"kind"`
	}
	entries := []entry{}
	for _, f := range files {
		if strings.HasPrefix(f.Name(), ".") || f.Type()&os.ModeSymlink != 0 {
			continue
		}
		if f.IsDir() {
			entries = append(entries, entry{f.Name(), "directory"})
			continue
		}
		ext := strings.ToLower(filepath.Ext(f.Name()))
		if f.Type().IsRegular() && (ext == ".html" || ext == ".htm") {
			entries = append(entries, entry{f.Name(), "file"})
		}
	}
	w.Header().Set("Content-Type", "application/json")
	return json.NewEncoder(w).Encode(entries)
}
