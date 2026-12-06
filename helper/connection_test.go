package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestConnectionRenewsKeyForSameOriginAndWorkspace(t *testing.T) {
	s := workspace{address: "127.0.0.1:26528", identity: "this-workspace", key: token()}
	origin := "http://" + s.address
	for _, tc := range []struct {
		name, origin, identity string
		status                 int
	}{
		{"returning tab", origin, s.identity, http.StatusOK},
		{"different workspace", origin, "other", http.StatusForbidden},
		{"missing identity", origin, "", http.StatusForbidden},
		{"another origin", "http://localhost", s.identity, http.StatusForbidden},
		{"sandboxed presentation", "null", s.identity, http.StatusForbidden},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, origin+"/connection", nil)
			req.Header.Set("Origin", tc.origin)
			req.Header.Set("X-PresenTwin-Workspace", tc.identity)
			rec := httptest.NewRecorder()
			s.ServeHTTP(rec, req)
			if rec.Code != tc.status {
				t.Fatalf("status %d, want %d", rec.Code, tc.status)
			}
			if rec.Code == http.StatusOK {
				var result struct{ Key string }
				if err := json.NewDecoder(rec.Body).Decode(&result); err != nil || result.Key != s.key {
					t.Fatal("workspace connection did not return its current key")
				}
			}
		})
	}
}
