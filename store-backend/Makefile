# Builds the function for sam build: compile, then ship only what runs.
build-BackendFunction:
	yarn install --ignore-scripts
	yarn build
	mkdir -p $(ARTIFACTS_DIR)
	cp -R dist $(ARTIFACTS_DIR)/dist
	cp package.json $(ARTIFACTS_DIR)/package.json
	if [ -f yarn.lock ]; then cp yarn.lock $(ARTIFACTS_DIR)/yarn.lock; fi
	cd $(ARTIFACTS_DIR) && yarn install --production --ignore-scripts
