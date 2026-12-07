GNO ?= $(if $(wildcard tools/bin/gno),tools/bin/gno,gno)
GNOROOT ?= $(if $(wildcard tools/gnoroot/gnovm/stdlibs),$(CURDIR)/tools/gnoroot,)
export GNOROOT
PYTHON ?= python3
PKG ?= gno.land/p/nt/avl/v0
PORT ?= 3000

.PHONY: help install-gno check test fmt fmt-check selftest web-test web-install web-build check-pkg status-pkg serve scan-sample deploy-dryrun estimate deploy verify-onchain

help:
	@echo "make install-gno     download and checksum-verify gno, gnokey and the gno stdlibs into tools/"
	@echo "make check           realm tests, format check, checker and scanner selftests, web tests, script checks"
	@echo "make test            run the realm tests verbosely"
	@echo "make fmt             format the realm sources with gno fmt"
	@echo "make check-pkg       download PKG from the chain, run its tests, print the seal plan (PKG=$(PKG))"
	@echo "make status-pkg      show what the registry knows about PKG and compare it with the chain"
	@echo "make web-install     install the web app dependencies (npm ci)"
	@echo "make web-build       typecheck and build the web app for production"
	@echo "make serve           run the web app in development mode on http://127.0.0.1:$(PORT)"
	@echo "make scan-sample     re-test every gno.land/p/nt/ package from the chain into scan-sample.json"
	@echo "make deploy-dryrun   print the exact gnokey calls (needs GNO_KEY_NAME)"
	@echo "make estimate        simulate the publish call on the node, nothing broadcast (needs GNO_KEY_NAME)"
	@echo "make deploy          test, publish, re-test from the chain and self-seal (needs GNO_KEY_NAME)"
	@echo "make verify-onchain  check the registry's self-seal against the chain"

install-gno:
	./scripts/install-gno.sh

check:
	./scripts/check.sh

test:
	$(GNO) test -v ./realm

fmt:
	$(GNO) fmt -w ./realm

fmt-check:
	$(GNO) fmt -diff ./realm

selftest:
	$(PYTHON) tool/suiteseal.py selftest

web-test:
	node --test web/test/core.test.ts web/test/badge.test.ts

web-install:
	cd web && npm ci

web-build:
	cd web && npm run typecheck && npm run build

scan-sample:
	$(PYTHON) tool/scan.py run --prefix gno.land/p/nt/ --jobs 3 --progress --out scan-sample.json

check-pkg:
	$(PYTHON) tool/suiteseal.py check --pkgpath $(PKG)

status-pkg:
	$(PYTHON) tool/suiteseal.py status --pkgpath $(PKG) --verify-source

serve:
	cd web && npx next dev -p $(PORT) -H 127.0.0.1

deploy-dryrun:
	./scripts/deploy.sh --dry-run

estimate:
	./scripts/deploy.sh --estimate

deploy:
	./scripts/deploy.sh

verify-onchain:
	./scripts/verify-onchain.sh
