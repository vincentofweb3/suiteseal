GNO ?= $(if $(wildcard tools/bin/gno),tools/bin/gno,gno)
GNOROOT ?= $(if $(wildcard tools/gnoroot/gnovm/stdlibs),$(CURDIR)/tools/gnoroot,)
export GNOROOT
PYTHON ?= python3
PKG ?= gno.land/p/nt/avl/v0
PORT ?= 8080

.PHONY: help install-gno check test fmt fmt-check selftest web-test check-pkg status-pkg serve deploy-dryrun estimate deploy verify-onchain

help:
	@echo "make install-gno     download and checksum-verify gno, gnokey and the gno stdlibs into tools/"
	@echo "make check           realm tests, format check, checker selftest, web core tests, script checks"
	@echo "make test            run the realm tests verbosely"
	@echo "make fmt             format the realm sources with gno fmt"
	@echo "make check-pkg       download PKG from the chain, run its tests, print the seal plan (PKG=$(PKG))"
	@echo "make status-pkg      show what the registry knows about PKG and compare it with the chain"
	@echo "make serve           serve the web app on http://127.0.0.1:$(PORT)"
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
	node web/core.test.mjs

check-pkg:
	$(PYTHON) tool/suiteseal.py check --pkgpath $(PKG)

status-pkg:
	$(PYTHON) tool/suiteseal.py status --pkgpath $(PKG) --verify-source

serve:
	cd web && $(PYTHON) -m http.server $(PORT) --bind 127.0.0.1

deploy-dryrun:
	./scripts/deploy.sh --dry-run

estimate:
	./scripts/deploy.sh --estimate

deploy:
	./scripts/deploy.sh

verify-onchain:
	./scripts/verify-onchain.sh
