.PHONY: install dev android-dev android-apk android-test fmt lint lint-core lint-frontend test coverage coverage-core coverage-frontend check check-core check-frontend

ANDROID_HOME ?= $(HOME)/Library/Android/sdk
NDK_HOME ?= $(lastword $(sort $(wildcard $(ANDROID_HOME)/ndk/*)))
JAVA_HOME ?= /Applications/Android Studio.app/Contents/jbr/Contents/Home
NDK_BIN = $(NDK_HOME)/toolchains/llvm/prebuilt/darwin-x86_64/bin
ANDROID_TARGETS = aarch64_linux_android armv7_linux_androideabi i686_linux_android x86_64_linux_android
ANDROID_TOOLS = $(foreach target,$(ANDROID_TARGETS),AR_$(target)="$(NDK_BIN)/llvm-ar" RANLIB_$(target)="$(NDK_BIN)/llvm-ranlib")
ANDROID_ENV = ANDROID_HOME="$(ANDROID_HOME)" NDK_HOME="$(NDK_HOME)" JAVA_HOME="$(JAVA_HOME)" $(ANDROID_TOOLS)
ANDROID_APKS = src-tauri/gen/android/app/build/outputs/apk
ANDROID_APP = io.github.astonrendar.arbolog
ANDROID_TESTS = $(ANDROID_APP).test/androidx.test.runner.AndroidJUnitRunner
EMULATOR = "$(ANDROID_HOME)/platform-tools/adb" -e

install:
	npm ci

dev:
	npm run tauri dev

android-dev:
	$(ANDROID_ENV) npm run tauri android dev

android-apk:
	$(ANDROID_ENV) npm run tauri android build -- --apk --debug --target aarch64

android-test: android-apk
	cd src-tauri/gen/android && $(ANDROID_ENV) ./gradlew :app:assembleUniversalDebugAndroidTest -x rustBuildUniversalDebug
	$(EMULATOR) shell am force-stop $(ANDROID_APP)
	$(EMULATOR) install -r -t $(ANDROID_APKS)/universal/debug/app-universal-debug.apk
	$(EMULATOR) install -r -t $(ANDROID_APKS)/androidTest/universal/debug/app-universal-debug-androidTest.apk
	$(EMULATOR) shell am instrument -w -e waitForActivitiesToComplete false $(ANDROID_TESTS) | tee /dev/stderr | grep -q "^OK"

fmt:
	cargo fmt --all
	npm run format

lint: lint-core lint-frontend

lint-core:
	cargo fmt --all --check
	cargo clippy --workspace --all-targets -- -D warnings

lint-frontend:
	npm run lint
	npm run typecheck

test:
	cargo test --workspace
	npm test

coverage: coverage-core coverage-frontend

coverage-core:
	cargo llvm-cov --workspace --no-report
	cargo llvm-cov report --ignore-filename-regex 'src-tauri[/\\]src[/\\](commands[/\\]|lib\.rs|main\.rs|scheduler\.rs|watcher\.rs)' --fail-under-lines 85
	cargo llvm-cov report --ignore-filename-regex '([/\\]infrastructure[/\\]|[/\\]tests[/\\]|src-tauri[/\\])' --fail-under-lines 95

coverage-frontend:
	npm run coverage

check-core: lint-core coverage-core

check-frontend: lint-frontend coverage-frontend

check: check-core check-frontend
