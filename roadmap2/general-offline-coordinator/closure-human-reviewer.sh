#!/usr/bin/env bash
# Offline human signer: no GitHub CLI, credentials, network or installation.
set -euo pipefail
umask 077
REV="$1"
SCOPE=8615cc65ae3f050388b9fbbc24aa6f9ef175d4c1c1ae8c274a280869f9864925
RP=27b1a65f8176db9f6e47581504834f9442d9fa572b131f7b2bbb92c4f79d5511
WP=db4deaac96b130fbbdfad9614f8d00566a9aaad0c5eb3345c39cda1e71cbd3f0
D="$HOME/.local/state/scc-mr32/reviewer-authority"
K="$D/reviewer-ed25519.pem"
test -z "${CODESPACE_NAME:-}"
[[ "$REV" =~ ^[a-f0-9]{40}$ ]]
test -s "$K"
test ! -L "$K"
test -s "$D/reviewer-public.pem"
T=$(mktemp -d)
trap 'unset PW; rm -rf "$T"' EXIT
trap 'exit 130' INT TERM
read -r -s -p 'Reviewer anahtar sifresi: ' PW </dev/tty; echo
P=$(printf '%s\n' "$PW" | openssl pkey -in "$K" -passin stdin -pubout -outform DER | sha256sum | cut -d ' ' -f1)
Q=$(openssl pkey -pubin -in "$D/reviewer-public.pem" -outform DER | sha256sum | cut -d ' ' -f1)
test "$P" = "$RP"
test "$Q" = "$RP"
clock(){ date +%s%3N; }
sign_message(){
 printf '%s\n' "$PW" | openssl pkeyutl -sign -rawin -inkey "$K" -passin stdin -in "$T/message" -out "$T/signature"
 openssl pkeyutl -verify -rawin -pubin -inkey "$D/reviewer-public.pem" -in "$T/message" -sigfile "$T/signature" >/dev/null
 SIG=$(od -An -v -tx1 "$T/signature" | tr -d ' \n\r')
 [[ "$SIG" =~ ^[a-f0-9]{128}$ ]]
}
READY=$(openssl rand -hex 16)
AT=$(clock)
[[ "$AT" =~ ^[0-9]{13}$ ]]
printf '["scc-closure-local-ready-v3","%s","%s","%s","%s","%s",%s]' "$SCOPE" "$REV" "$RP" "$WP" "$READY" "$AT" > "$T/message"
sign_message
printf 'SCC_REVIEWER_READY_V3 %s %s %s\n' "$READY" "$AT" "$SIG"
echo 'Bu READY satirini Codespace terminaline kopyala. Sonra burada kal.'
read -r -t 480 -p 'Codespace SCC_REQUEST_V3 satirini buraya yapistir: ' TAG RREV RID NONCE EXP MAC EXTRA </dev/tty
[[ "$TAG" = SCC_REQUEST_V3 && "$RREV" = "$REV" && -z "$EXTRA" ]]
[[ "$RID" =~ ^[1-9][0-9]{0,20}$ && "$NONCE" =~ ^[a-f0-9]{32}$ && "$EXP" =~ ^[0-9]{13}$ && "$MAC" =~ ^[a-f0-9]{64}$ ]]
NOW=$(clock)
[[ "$NOW" =~ ^[0-9]{13}$ ]]
test "$EXP" -gt "$NOW"
test "$((EXP-NOW))" -le 60000
BODY=$(printf '{"approved":true,"decision":"resolve_development_observation","modelCalls":0,"nonce":"%s","productionWrites":0,"scopeDigest":"%s"}' "$NONCE" "$SCOPE")
BD=$(printf '%s' "$BODY" | sha256sum | cut -d ' ' -f1)
printf '["scc-independent-closure-approval-v2","%s","%s","%s","%s","%s",%s,"%s","%s","%s","%s"]' "$SCOPE" "$RID" "$REV" "$REV" "$NONCE" "$EXP" "$RP" "$WP" "$BD" "$MAC" > "$T/message"
sign_message
unset PW
test "$(clock)" -lt "$EXP"
printf 'SCC_REVIEWER_SIGNATURE_V3 %s\n' "$SIG"
echo 'Yalniz SIGNATURE satirini Codespace terminaline kopyala.'
