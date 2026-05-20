#!/bin/bash
set -e

npm install --legacy-peer-deps
npx tsx script/build.ts
