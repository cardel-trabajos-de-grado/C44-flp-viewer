#!/usr/bin/env bash
# Deja el servicio flp-viewer, el nombre anterior, redirigiendo a flp-assistant. Se corre una vez, tras desplegar.
# Uso: scripts/redirigir-nombre-anterior.sh <proyecto> [región]
set -euo pipefail
proyecto="${1:?Uso: scripts/redirigir-nombre-anterior.sh <proyecto> [región]}"
region="${2:-us-central1}"
numero="$(gcloud projects describe "$proyecto" --format='value(projectNumber)')"
destino="https://flp-assistant-$numero.$region.run.app"
# La imagen del servicio de pistas ya trae Node; aquí solo se usa para responder la redirección.
imagen="$(gcloud run services describe flp-ayuda --project "$proyecto" --region "$region" --format='value(spec.template.spec.containers[0].image)')"
codigo='require("node:http").createServer((q,r)=>r.writeHead(308,{Location:process.env.DESTINO+(q.url.startsWith("/")?q.url:"/")}).end()).listen(process.env.PORT)'
gcloud run deploy flp-viewer --project "$proyecto" --region "$region" --image "$imagen" --allow-unauthenticated \
  --command node --args "^@^-e@$codigo" --set-env-vars "DESTINO=$destino" \
  --cpu 1 --memory 512Mi --concurrency 80 --timeout 10 --min-instances 0 --max-instances 1 --max 1 --cpu-throttling
