#!/usr/bin/env bash
# Prepara la base de datos de las cuentas en un proyecto sin facturación. Se corre una vez.
# Antes: agregar Firebase al proyecto de las cuentas y desplegar el visor al menos una vez.
# Uso: scripts/preparar-cuentas.sh <proyecto del visor> <proyecto de las cuentas> [región]
set -euo pipefail
cd "$(dirname "$0")/.."
uso="Uso: scripts/preparar-cuentas.sh <proyecto del visor> <proyecto de las cuentas> [región]"
visor="${1:?$uso}"
cuentas="${2:?$uso}"
region="${3:-us-central1}"
servicio="flp-ayuda@$visor.iam.gserviceaccount.com"

if [ "$(gcloud billing projects describe "$cuentas" --format='value(billingEnabled)')" = True ]; then
  echo "$cuentas tiene facturación: Firebase podría cobrar. Usa un proyecto sin ella." >&2
  exit 1
fi
gcloud services enable firestore.googleapis.com identitytoolkit.googleapis.com firebaserules.googleapis.com --project "$cuentas"
if ! gcloud firestore databases describe --database '(default)' --project "$cuentas" >/dev/null 2>&1; then
  gcloud firestore databases create --database '(default)' --location "$region" --type firestore-native --project "$cuentas"
fi
npx -y firebase-tools@14 deploy --only firestore:rules --project "$cuentas"
# Lee y escribe la base, y borra cuentas cuando alguien lo pide.
for rol in roles/datastore.user roles/firebaseauth.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$cuentas" --member "serviceAccount:$servicio" --role "$rol" --condition None --format none
done
echo "Listo: $servicio puede usar la base de $cuentas."
