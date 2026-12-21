# Windows에서 후보 게임 보기

검토용 압축 파일을 폴더째 풀고 `Onyou.exe`를 연다. 필요한 웹 파일이 옆의 `game` 폴더에 있어야 한다. 64비트 Windows용이며 관리자 권한이나 설치 과정은 없다. 서명되지 않은 프로그램이라 회사 정책에서 실행을 제한할 수 있다. 이 경우 보안 설정을 바꾸지 말고 별도 결과물의 대표용 HTML과 녹화를 열어 본다.

실행 창이 열리면 기본 브라우저에서 [내 컴퓨터용 게임](http://127.0.0.1:38471/bible_onyou/preview.html)이 시작된다. 브라우저가 자동으로 열리지 않으면 이 주소를 복사한다. 창을 닫으면 이 주소의 서비스가 끝난다. 게임을 마치려면 먼저 브라우저에서 저장된 지점을 확인한다. 이어서 하려면 같은 PC의 같은 브라우저 프로필을 쓴다.

진도는 브라우저 안의 이 주소에 남는다. 실제 공개 게임 주소의 진도와 분리된다. 다른 PC로 전송하거나 외부로 보내지 않는다. 같은 프로필과 주소에서 다른 판을 열면 여기서 남긴 기록을 다시 읽을 수 있다. 기존에 쓴 검토판의 기록을 따로 남기려면 브라우저 프로필을 구별한다.

## 제작 및 검증

선물용 ZIP은 저장소 루트에서 `node tools/build-site.js`를 실행한 뒤 `python3 tools/package-gift.py --desktop`으로 만든다. `dist/`에 Windows 실행 파일·로컬 서버·한국어 안내를 함께 담은 ZIP이 생성된다. 사이트 전용 ZIP은 같은 명령에서 `--desktop`을 생략한다.

Go 1.25 이상 표준 라이브러리만 사용한다. 저장소에서 `node tools/build-site.js`를 실행하고 `dist/site-path.txt`에 적힌 폴더의 내용물을 새 `game` 폴더에 그대로 담는다. 다음은 이 폴더가 완성된 뒤 Linux 환경에서 내보낼 때의 예다.

```sh
cd tools/desktop
go test .
export DEST=/path/to/package
hash=$(sha256sum "$DEST/game/manifest.json" | cut -d ' ' -f 1)
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags "-s -w -X main.manifestSHA=$hash" -o "$DEST/Onyou.exe" .
```

실행 파일에 넣은 목록 해시, 개별 파일 크기와 해시를 확인한 뒤 게임 자료를 읽기 전용으로 메모리에 올린다. 웹판 파일과 검토용 실행 파일이 서로 다르면 시작하지 않는다. `127.0.0.1` 외부의 네트워크 인터페이스는 열지 않는다. 웹 요청은 목록에 있는 정적 파일 읽기만 허용하며 재생 위치를 옮길 수 있게 영상의 일부를 요청해도 응답한다. 공개 서버에는 이 실행 파일이나 Go 소스를 올릴 필요가 없다.
