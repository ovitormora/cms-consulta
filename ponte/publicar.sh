#!/usr/bin/env bash
# Publica a ponte da JUCEMA no Cloud Run, em São Paulo.
# Uso: ponte/publicar.sh <projeto-do-google-cloud>
# Na primeira vez, defina antes JUCEMA_PONTE_CHAVE no ambiente. Nas seguintes,
# a chave já gravada no serviço é mantida.
set -euo pipefail
# Os arquivos do build precisam ser legíveis pelo usuário "node" do container.
umask 022

projeto="${1:?Informe o projeto do Google Cloud.}"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
contexto="$(mktemp -d)"
trap 'rm -rf "$contexto"' EXIT

# Envia só o necessário para o build, sem .env, .git ou node_modules.
cp "$raiz/ponte/Dockerfile" "$raiz/package.json" "$raiz/package-lock.json" "$contexto/"
mkdir -p "$contexto/src"
cp -r "$raiz/ponte" "$contexto/ponte"
cp -r "$raiz/src/lib" "$contexto/src/lib"

variaveis=()
if [[ -n "${JUCEMA_PONTE_CHAVE:-}" ]]; then
  variaveis=(--set-env-vars "JUCEMA_PONTE_CHAVE=$JUCEMA_PONTE_CHAVE")
fi

gcloud run deploy jucema-ponte \
  --project "$projeto" \
  --region southamerica-east1 \
  --source "$contexto" \
  --allow-unauthenticated \
  --max-instances 2 \
  --memory 512Mi \
  --timeout 60 \
  "${variaveis[@]}"
