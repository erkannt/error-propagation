SHELL := bash
.SHELLFLAGS := -eu -o pipefail -c
.ONESHELL:
.DEFAULT_GOAL := demo

RUN := mise exec --
BIN := bin/app
BASE_URL := http://localhost:8080
LOG := app.log
REQUESTS := \
	'/hello/world' \
	'/hello/nobody' \
	'/hello/NOT-valid!' \
	'/nope' \
	'/hello/world?fail=external-timeout' \
	'/hello/world?fail=external-server-error' \
	'/hello/world?fail=external-malformed' \
	'/hello/world?fail=internal-connection-lost' \
	'/hello/world?fail=internal-corrupt' \
	'/hello/world?fail=external-timeout&fail=internal-connection-lost'

.PHONY: demo start build vet clean

build:
	$(RUN) go build -o $(BIN) .

demo: build
	./$(BIN) > $(LOG) 2>&1 &
	pid=$$!
	trap 'kill $$pid 2>/dev/null || true' EXIT
	for _ in $$(seq 50); do
		grep -q listening $(LOG) && break
		kill -0 $$pid 2>/dev/null || { echo "app failed to start"; cat $(LOG); exit 1; }
		sleep 0.1
	done
	for path in $(REQUESTS); do
		printf '%-70s' "GET $$path"
		curl -s -w ' [%{http_code}]\n' "$(BASE_URL)$$path"
	done
	kill $$pid
	wait $$pid 2>/dev/null || true
	echo
	echo "--- app log ---"
	cat $(LOG)

start: build
	./$(BIN)

vet:
	$(RUN) go vet ./...

clean:
	rm -rf bin $(LOG)
