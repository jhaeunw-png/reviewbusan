# 리뷰산 Docker 실행

이 디렉터리의 `docker-compose.yml`은 Vite 개발 서버, Uvicorn 자동 재시작 서버, MariaDB를 실행합니다.
기존 chocolab Compose와는 별도 프로젝트이며, 다른 사이트의 컨테이너를 변경하지 않습니다.

## 준비와 실행

이 문서가 있는 디렉터리에서 실행합니다.

```bash
cp .env.docker.example .env.docker
chmod 600 .env.docker
```

`.env.docker`의 `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`에 서로 다른 비밀번호를 설정합니다.
AI 기능을 사용한다면 `OPENAI_API_KEY`도 설정합니다. 기존 로컬 개발용 `.env`와는 별개이며,
Docker에서는 DB 호스트가 `db`, 내부 포트가 `3306`으로 지정됩니다.

```bash
mkdir -p artifacts
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up -d
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs --tail=100 db backend frontend
curl -f http://127.0.0.1:15174/api/health
```

- 화면: http://127.0.0.1:15174
- API 문서: http://127.0.0.1:8001/docs
- 호스트에서 DB 접속: `127.0.0.1:13308`
- 프런트의 `/api/...`는 컨테이너 안에서 백엔드로 전달합니다. 경로의 `/api`를 제거하지 않습니다.
- API는 컨테이너 안에서는 8000을 사용하며, 호스트 포트만 프로젝트별로 다릅니다.
- DB 초기화가 끝나고 DB → API → 프런트 순서로 상태 확인을 통과해야 기동됩니다.
- 프런트는 Vite 개발 서버, 백엔드는 Uvicorn `--reload`로 실행합니다.
- Node·Python·MariaDB 기본 이미지를 사용하며 Docker 이미지와 프런트 빌드 과정이 없습니다.

포트 변경은 `FRONTEND_HOST_PORT`, `API_HOST_PORT`, `DB_HOST_PORT`로 합니다.
AI 진단, 군집 분석, 예측 추론 패키지를 포함합니다.
현재 PC는 메모리와 스왑 사용량이 높으므로 두 프로젝트의 첫 의존성 설치와 DB 적재는 하나씩 진행합니다.

## git pull 후 반영

소스는 호스트에서 컨테이너로 연결합니다. `git pull`로 일반 소스 파일이 바뀌면
프런트는 HMR로 반영하고 백엔드는 자동으로 다시 시작합니다. 브라우저를 새로고침해 확인할 수도 있습니다.
이 구성은 임시 공개용 개발 서버 방식입니다.

`node_modules`와 Python 가상환경은 각각 `node-deps`, `python-deps` 볼륨에 저장합니다.
최초 실행에 의존성을 설치하고, 이후 시작 시 파일 해시를 비교해 변경된 경우에만 다시 설치합니다.
`package.json`, `package-lock.json`, `backend/requirements*.txt`가 바뀌면 다음을 실행합니다.

```bash
docker compose --env-file .env.docker restart frontend backend
```

`.env.docker`나 Compose 설정이 바뀌면 환경변수를 다시 읽도록 컨테이너를 재생성합니다.

```bash
docker compose --env-file .env.docker up -d --force-recreate
```

## DB와 보관 데이터

DB는 이 프로젝트의 `db-data` 이름 있는 볼륨에 보관합니다.
초기 SQL은 `./database/init`을 읽기 전용으로 연결합니다.
현재 로컬에는 스키마와 `dump-rise_db-202611110939.sql` 덤프가 있습니다.
덤프는 Git 제외 대상이므로 다른 PC로 옮길 때 별도로 준비합니다. 첫 적재에는 시간이 걸릴 수 있습니다.

초기 SQL은 DB 볼륨이 비어 있는 최초 실행에만 적용됩니다.
기존 DB 볼륨에 파일을 추가하거나 비밀번호 설정만 변경해도 자동으로 재적용되지 않습니다.
추가 복원은 백업 파일을 확인한 후 별도 수행합니다.

AI 진단 캐시는 `backend-cache` 볼륨에 보관합니다.
예측 모델은 호스트의 `./artifacts`를 읽기 전용으로 연결합니다.
`artifacts/visitor_growth/active_model.json`과 해당 모델 파일이 없으면 성장률 예측은 503을 반환합니다.
모델 학습과 컨테이너 추론 환경의 scikit-learn 버전을 맞춰야 합니다.

`docker compose --env-file .env.docker down`은 컨테이너와 네트워크를 제거하고 볼륨은 보관합니다.
`down -v`는 DB 및 캐시 볼륨까지 삭제하므로 데이터 보관이 필요하면 사용하지 않습니다.

## 현재 PC의 외부 공개용 Nginx 연결

기존 `chocolab/nginx`에 `https://reviewbusan.cjcho.site` → `host.docker.internal:15174` 연결을 구성했습니다.
프런트의 호스트 포트는 기본적으로 `0.0.0.0`에 바인딩하고, API·DB 포트는 127.0.0.1에 유지합니다.
이미 `.env.docker`를 만들었다면 다음 값으로 변경합니다.

```dotenv
FRONTEND_BIND_HOST=0.0.0.0
VITE_ALLOWED_HOSTS=reviewbusan.cjcho.site
```

설정 변경 후 이 폴더에서 `docker compose --env-file .env.docker up -d`를 실행합니다.
기존 Nginx가 별도 컨테이너이므로 프런트 포트를 127.0.0.1에만 바인딩하면 접근할 수 없습니다.
Nginx는 화면과 `/api` 경로를 Vite로 전달하며, Vite가 내부 백엔드로 `/api`를 전달합니다.
WebSocket 헤더도 전달하므로 HMR을 사용할 수 있습니다.

두 도메인의 DNS는 기존 Nginx 공개 IP를 가리켜야 하며, HTTPS는 기존 와일드카드 인증서를 사용합니다.
Nginx 적용 명령은 상위 chocolab의 `nginx/README.md`를 참고합니다.
공유기에 15174 포트를 추가로 포워딩할 필요는 없습니다.
