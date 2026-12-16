package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func writeFixture(t *testing.T, dir string, key string, b []byte) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, key), b, 0600); err != nil {
		t.Fatal(err)
	}
}
func TestLocalReview(t *testing.T) {
	dir := t.TempDir()
	html := []byte("시작하기")
	film := []byte("abcdefgh")
	writeFixture(t, dir, "preview.html", html)
	writeFixture(t, dir, "test.mp4", film)
	raw, _ := json.Marshal(inventory{1, []record{
		{"preview.html", int64(len(html)), digest(html)},
		{"test.mp4", int64(len(film)), digest(film)},
		{".nojekyll", 0, digest(nil)},
	}})
	writeFixture(t, dir, "manifest.json", raw)
	data, err := load(dir, digest(raw))
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range []struct {
		method, file, seg string
		code              int
		body              string
	}{
		{"GET", "preview.html", "", 200, string(html)},
		{"HEAD", "preview.html", "", 200, ""},
		{"GET", "test.mp4", "bytes=2-4", 206, "cde"},
		{"GET", "test.mp4", "bytes=-2", 206, "gh"},
		{"GET", "unknown.txt", "", 404, ""},
		{"POST", "preview.html", "", 405, ""},
		{"GET", ".nojekyll", "", 404, ""},
	} {
		r := httptest.NewRequest(v.method, "http://"+local+prefix+v.file, nil)
		if v.seg != "" {
			r.Header.Set("Range", v.seg)
		}
		w := httptest.NewRecorder()
		data.ServeHTTP(w, r)
		if w.Code != v.code || v.code < 300 && w.Body.String() != v.body {
			t.Errorf("%s %s: %d %q", v.method, v.file, w.Code, w.Body.String())
		}
	}
	request := httptest.NewRequest(http.MethodGet, "http://"+local+prefix+"preview.html", nil)
	request.Host = "example.invalid"
	w := httptest.NewRecorder()
	data.ServeHTTP(w, request)
	if w.Code != http.StatusForbidden {
		t.Fatalf("unexpected host accepted")
	}
	if _, err := load(dir, digest(html)); err == nil {
		t.Error("unexpected manifest accepted")
	}
	writeFixture(t, dir, "test.mp4", []byte("ABCD1234"))
	if _, err := load(dir, digest(raw)); err == nil {
		t.Error("changed game file accepted")
	}
	if !bytes.Equal(data["test.mp4"], film) {
		t.Error("snapshot changed while playing")
	}
}
