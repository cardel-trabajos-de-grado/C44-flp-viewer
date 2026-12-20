#!/usr/bin/env bash
# Despliega el visor y el servicio de pistas en Cloud Run con gasto acotado.
# Antes de la primera vez: un presupuesto con tope de gasto (spend cap) para Cloud Run en el proyecto.
# Uso: GEMINI_API_KEY=... GROQ_API_KEY=... scripts/desplegar.sh <proyecto> [región]
# Con cuentas, además: AYUDA_PROYECTO, AYUDA_FIREBASE_CLAVE, AYUDA_PANEL_CLIENTE y AYUDA_ADMIN (ver README).
# Sin ellas solo hay invitados y los cupos se pierden cuando el servicio se apaga.
# La clave de Google debe ser de un proyecto sin facturación, y la de Groq de una cuenta gratuita.
set -euo pipefail
cd "$(dirname "$0")/.."
proyecto="${1:?Uso: scripts/desplegar.sh <proyecto> [región]}"
region="${2:-us-central1}"
: "${GEMINI_API_KEY:?Falta GEMINI_API_KEY}"
[ -z "$(git status --porcelain)" ] || { echo "Hay cambios sin confirmar." >&2; exit 1; }
version="$(git rev-parse --short HEAD)"
numero="$(gcloud projects describe "$proyecto" --format='value(projectNumber)')"
registro="$region-docker.pkg.dev"
url_visor="https://flp-assistant-$numero.$region.run.app"
url_ayuda="https://flp-ayuda-$numero.$region.run.app"
temporal="$(mktemp -d)"
trap 'rm -rf "$temporal"' EXIT

gcloud services enable run.googleapis.com artifactregistry.googleapis.com compute.googleapis.com --project "$proyecto"

# Red sin salida a internet: el visor corre código de quien lo visite.
if ! gcloud compute networks describe flp-cerrada --project "$proyecto" >/dev/null 2>&1; then
  gcloud compute networks create flp-cerrada --subnet-mode custom --project "$proyecto"
fi
if ! gcloud compute networks subnets describe flp-cerrada --region "$region" --project "$proyecto" >/dev/null 2>&1; then
  gcloud compute networks subnets create flp-cerrada --network flp-cerrada --region "$region" \
    --range 10.80.0.0/26 --project "$proyecto"
fi
if ! gcloud compute firewall-rules describe flp-sin-salida --project "$proyecto" >/dev/null 2>&1; then
  gcloud compute firewall-rules create flp-sin-salida --network flp-cerrada --direction EGRESS \
    --action DENY --rules all --destination-ranges 0.0.0.0/0 --priority 100 --project "$proyecto"
fi

# Se conserva solo la última imagen de cada servicio.
cat > "$temporal/politica.json" <<'JSON'
[{"name": "borrar", "action": {"type": "Delete"}, "condition": {"tagState": "any"}},
 {"name": "ultima", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 1}}]
JSON
preparar() {
  local servicio="$1" dockerfile="$2" cuenta="$3@$proyecto.iam.gserviceaccount.com"
  if ! gcloud artifacts repositories describe "$servicio" --location "$region" --project "$proyecto" >/dev/null 2>&1; then
    gcloud artifacts repositories create "$servicio" --repository-format docker --location "$region" --project "$proyecto"
  fi
  gcloud artifacts repositories set-cleanup-policies "$servicio" --location "$region" --project "$proyecto" \
    --policy "$temporal/politica.json" --no-dry-run
  # Cuenta sin ningún rol en este proyecto. La de las pistas solo entra a la base del proyecto de cuentas.
  if ! gcloud iam service-accounts describe "$cuenta" --project "$proyecto" >/dev/null 2>&1; then
    gcloud iam service-accounts create "$3" --project "$proyecto" --display-name "$3, sin roles"
  fi
  docker build --provenance=false -f "$dockerfile" -t "$registro/$proyecto/$servicio/app:$version" .
  docker push "$registro/$proyecto/$servicio/app:$version"
}
gcloud auth print-access-token | docker login -u oauth2accesstoken --password-stdin "https://$registro"
# El visor se publica como flp-assistant y conserva el repositorio de imágenes de su nombre anterior.
preparar flp-viewer Dockerfile flp-assistant
preparar flp-ayuda ayuda/Dockerfile flp-ayuda
docker logout "https://$registro"

# Las claves van en un archivo temporal para que no queden en la lista de procesos.
(umask 077; cat > "$temporal/ayuda.yaml" <<YAML
AYUDA_ORIGEN: "$url_visor"
GEMINI_API_KEY: "$GEMINI_API_KEY"
GROQ_API_KEY: "${GROQ_API_KEY:-}"
AYUDA_MODELOS: "${AYUDA_MODELOS:-google:gemini-3.1-flash-lite,google:gemini-3.5-flash-lite}"
AYUDA_MODELOS_CHAT: "${AYUDA_MODELOS_CHAT:-}"
AYUDA_PROYECTO: "${AYUDA_PROYECTO:-}"
AYUDA_FIREBASE_CLAVE: "${AYUDA_FIREBASE_CLAVE:-}"
AYUDA_PANEL_CLIENTE: "${AYUDA_PANEL_CLIENTE:-}"
AYUDA_ADMIN: "${AYUDA_ADMIN:-}"
YAML
)
comunes=(--project "$proyecto" --region "$region" --allow-unauthenticated --cpu 1 --min-instances 0 --max-instances 1 --max 1 --cpu-throttling)
gcloud run deploy flp-ayuda "${comunes[@]}" --image "$registro/$proyecto/flp-ayuda/app:$version" \
  --service-account "flp-ayuda@$proyecto.iam.gserviceaccount.com" \
  --memory 512Mi --concurrency 20 --timeout 45 --env-vars-file "$temporal/ayuda.yaml"
gcloud run deploy flp-assistant "${comunes[@]}" --image "$registro/$proyecto/flp-viewer/app:$version" \
  --service-account "flp-assistant@$proyecto.iam.gserviceaccount.com" \
  --memory 1Gi --concurrency 20 --timeout 60 \
  --network flp-cerrada --subnet flp-cerrada --vpc-egress all-traffic \
  --set-env-vars "AYUDA_URL=$url_ayuda,RACKET_MAX_CONCURRENCY=2"
echo "Visor:  $url_visor"
echo "Pistas: $url_ayuda"
[ -z "${AYUDA_PANEL_CLIENTE:-}" ] || echo "Panel:  $url_ayuda/panel"
