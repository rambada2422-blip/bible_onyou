// 바이블 온유의 검증한 웹 사본에만 연결하는 1인 검토용 서버.
// 외부 인터페이스, 디렉터리 찾아보기, 파일 저장, 원격 요청은 사용하지 않는다.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const local = "127.0.0.1:38471"
const prefix = "/bible_onyou/"
const home = "http://" + local + prefix + "preview.html"

// 빌드 시 검증판의 목록 해시를 넣는다. 다른 판의 파일을 섞지 않는다.
var manifestSHA string

type record struct {
	File string `json:"file"`
	Size int64  `json:"bytes"`
	Hash string `json:"sha256"`
}
type inventory struct {
	Format int      `json:"format"`
	Files  []record `json:"files"`
}
type library map[string][]byte

var mime = map[string]string{
	".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8",
	".txt": "text/plain; charset=utf-8", ".mp3": "audio/mpeg", ".mp4": "video/mp4",
	".woff2": "font/woff2", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg",
	".svg": "image/svg+xml", ".ico": "image/x-icon", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
}

func digest(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

func load(dir, expected string) (library, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, errors.New("Missing game folder")
	}
	defer root.Close()
	raw, err := root.ReadFile("manifest.json")
	if err != nil || digest(raw) != expected {
		return nil, errors.New("Missing or changed game manifest")
	}
	var meta inventory
	if json.Unmarshal(raw, &meta) != nil || meta.Format != 1 || len(meta.Files) == 0 {
		return nil, errors.New("Invalid game manifest")
	}
	files := library{"manifest.json": raw}
	for _, r := range meta.Files {
		// Pages의 빈 설정 파일은 목록만 확인하며 게임 주소로 제공하지 않는다.
		if r.File == ".nojekyll" && r.Size == 0 && r.Hash == digest(nil) {
			continue
		}
		if !fs.ValidPath(r.File) || strings.ContainsAny(r.File, ":\\") || files[r.File] != nil || mime[path.Ext(r.File)] == "" {
			return nil, fmt.Errorf("Invalid file entry %q", r.File)
		}
		name, err := filepath.Localize(r.File)
		if err != nil {
			return nil, err
		}
		info, err := root.Stat(name)
		if err != nil || !info.Mode().IsRegular() || info.Size() != r.Size {
			return nil, fmt.Errorf("Missing or incomplete game file %s", r.File)
		}
		data, err := root.ReadFile(name)
		if err != nil || digest(data) != r.Hash {
			return nil, fmt.Errorf("Game file verification failed %s", r.File)
		}
		files[r.File] = data
	}
	if len(files["preview.html"]) == 0 {
		return nil, errors.New("Missing start page")
	}
	return files, nil
}

func (files library) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Host != local || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+local) {
		http.Error(w, "Local review only", http.StatusForbidden)
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if r.URL.Path == "/favicon.ico" {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.URL.Path == "/" || r.URL.Path == prefix || r.URL.Path == strings.TrimSuffix(prefix, "/") {
		http.Redirect(w, r, prefix+"preview.html", http.StatusFound)
		return
	}
	file, ok := strings.CutPrefix(r.URL.Path, prefix)
	data, known := files[file]
	if !ok || !known {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	w.Header().Set("Referrer-Policy", "same-origin")
	w.Header().Set("Content-Type", mime[path.Ext(file)])
	// ServeContent는 영상 재탐색에 필요한 바이트 범위 응답도 처리한다.
	http.ServeContent(w, r, file, time.Time{}, bytes.NewReader(data))
}

func run() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	fmt.Println("Bible Onyou  |  Local review")
	fmt.Println("Verifying game files...")
	files, err := load(filepath.Join(filepath.Dir(exe), "game"), manifestSHA)
	if err != nil {
		return err
	}
	listener, err := net.Listen("tcp4", local)
	if err != nil {
		return errors.New("Close the other review window, then try again. Local port 38471 is busy or unavailable.")
	}
	defer listener.Close()
	server := http.Server{Handler: files, ReadHeaderTimeout: 8 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 65536}
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt)
	defer signal.Stop(quit)
	go func() { <-quit; server.Close() }()
	fmt.Println("Open in your browser:", home)
	fmt.Println("Keep this window open. Close it or press Ctrl+C to stop.")
	if runtime.GOOS == "windows" {
		// 검토자의 기본 브라우저에 고정한 이 컴퓨터의 주소 한 개만 전달한다.
		if system := os.Getenv("SystemRoot"); filepath.IsAbs(system) {
			cmd := exec.Command(filepath.Join(system, "explorer.exe"), home)
			if cmd.Start() == nil {
				go cmd.Wait()
			}
		}
	}
	err = server.Serve(listener)
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
func main() {
	if err := run(); err != nil {
		fmt.Println(err)
		fmt.Println("Extract the full ZIP first. Press Enter to close.")
		fmt.Scanln()
		os.Exit(1)
	}
}
