.DEFAULT_GOAL := help
.PHONY: help install test test-unit test-integration test-uc test-watch check

help: ## Tampilkan daftar perintah
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  make %-18s %s\n", $$1, $$2}'

install: ## Install dependency
	npm ci

test: ## Jalankan semua test
	npx vitest run

test-unit: ## Test per fungsi (tanpa database)
	npx vitest run --project unit

test-integration: ## Test per use case SKPL dan sequence diagram
	npx vitest run --project integration

test-uc: ## Test satu use case, contoh: make test-uc UC=04
	@test -n "$(UC)" || { echo "Contoh: make test-uc UC=04"; exit 1; }
	npx vitest run --project integration uc$(UC)

test-watch: ## Ulangi unit test setiap kode berubah
	npx vitest --project unit

check: ## Periksa tipe TypeScript dan Svelte
	npm run check
