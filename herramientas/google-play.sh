#!/usr/bin/env bash
# Deja que GitHub suba Split a Google Play sin guardar ninguna clave.
#
# Se ejecuta una vez, desde Cloud Shell, con la cuenta dueña del proyecto. Crea una
# identidad que no puede hacer nada en Google Cloud: lo que puede hacer en Google Play
# se le da en Play Console, Usuarios y permisos, solo sobre Split. Solo la puede usar
# este repositorio, y solo desde main, publicar/* y tienda/*.
set -u
P=split-f3853
R=1328020622   # el número del repositorio: no cambia aunque se le cambie el nombre
YO=publica-split@$P.iam.gserviceaccount.com

gcloud services enable androidpublisher.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --project $P
gcloud iam service-accounts describe $YO --project $P >/dev/null 2>&1 ||
  gcloud iam service-accounts create publica-split --display-name "Publica Split en Google Play" --project $P
gcloud iam workload-identity-pools describe github --location global --project $P >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create github --location global --display-name GitHub --project $P
gcloud iam workload-identity-pools providers describe split --location global --workload-identity-pool github --project $P >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools providers create-oidc split --location global --workload-identity-pool github --project $P \
    --issuer-uri https://token.actions.githubusercontent.com \
    --attribute-mapping "google.subject=assertion.sub,attribute.repo=assertion.repository_id" \
    --attribute-condition "assertion.repository_id == '$R' && (assertion.ref == 'refs/heads/main' || assertion.ref.startsWith('refs/heads/publicar/') || assertion.ref.startsWith('refs/heads/tienda/'))"
N=$(gcloud projects describe $P --format 'value(projectNumber)')
for i in 1 2 3 4; do
  gcloud iam service-accounts add-iam-policy-binding $YO --project $P --role roles/iam.workloadIdentityUser \
    --member "principalSet://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/attribute.repo/$R" >/dev/null && break
  sleep 8   # recién creada, tarda unos segundos en existir para todos
done

echo; echo "== Cómo ha quedado"
gcloud iam workload-identity-pools providers describe split --location global --workload-identity-pool github --project $P --format 'value(name,state,attributeCondition)'
gcloud iam service-accounts get-iam-policy $YO --project $P --format 'yaml(bindings)'
gcloud iam service-accounts keys list --iam-account $YO --managed-by user --project $P
echo "FIN $YO"
