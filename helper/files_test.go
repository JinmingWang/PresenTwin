package main

import (
	"encoding/json"
	"os"
	"testing"
)

func TestCatalogSwitchAndAutosave(t *testing.T) {
	root, err := os.OpenRoot(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	s := workspace{root: root}
	save := func(name, content string) {
		t.Helper()
		local, err := s.path(name)
		if err != nil {
			t.Fatal(err)
		}
		if err = s.save(local, json.RawMessage(content)); err != nil {
			t.Fatal(err)
		}
	}
	save("settings.json", `{"projectFolder":"projects"}`)
	save("My slides/projects.json", `[]`)
	save("settings.json", `{"projectFolder":"./My slides"}`)
	save("My slides/annotations/demo.json", `[{"text":"first"}]`)
	save("My slides/annotations/demo.json", `[{"text":"你好"}]`)
	name, err := s.path("My slides/annotations/demo.json")
	if err != nil {
		t.Fatal(err)
	}
	before, err := root.ReadFile(name)
	if err != nil {
		t.Fatal(err)
	}
	var notes []struct{ Text string }
	if json.Unmarshal(before, &notes) != nil || len(notes) != 1 || notes[0].Text != "你好" {
		t.Fatalf("saved %s", before)
	}
	if err = s.save(name, json.RawMessage(`[broken`)); err == nil {
		t.Fatal("invalid note JSON replaced a file")
	}
	after, err := root.ReadFile(name)
	if err != nil || string(after) != string(before) {
		t.Fatal("failed save changed the notes")
	}
	old, err := s.path("projects/annotations/demo.json")
	if err != nil {
		t.Fatal(err)
	}
	if err = s.save(old, json.RawMessage(`[]`)); err == nil {
		t.Fatal("overwrote another library")
	}
}
