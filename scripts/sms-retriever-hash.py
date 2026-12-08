"""
Print the 11-character Android SMS Retriever hash for com.zentroapp.

The server puts this hash at the end of the verification SMS
(SMS_RETRIEVER_APP_HASH in the backend .env) so the app fills in the code itself.
It depends on the key that signs the app users install. For Play Store installs
that is Google's app signing key, not the upload key:
  Play Console > Test and release > App integrity > App signing >
  "App signing key certificate" > Download certificate (deployment_cert.der).

Usage:
  python scripts/sms-retriever-hash.py deployment_cert.der
  python scripts/sms-retriever-hash.py --keystore android/app/debug.keystore --alias androiddebugkey --storepass android
"""
import argparse
import base64
import hashlib
import subprocess
import sys

PACKAGE = "com.zentroapp"


def app_hash(cert_der: bytes, package: str = PACKAGE) -> str:
    # Same as Android's AppSignatureHelper: Signature.toCharsString() is the
    # lowercase hex of the DER certificate.
    app_info = f"{package} {cert_der.hex()}".encode("utf-8")
    digest = hashlib.sha256(app_info).digest()[:9]
    return base64.b64encode(digest).decode("ascii")[:11]


def cert_from_keystore(path: str, alias: str, storepass: str) -> bytes:
    return subprocess.run(
        ["keytool", "-exportcert", "-keystore", path, "-alias", alias, "-storepass", storepass],
        check=True,
        capture_output=True,
    ).stdout


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("cert", nargs="?", help="DER certificate file (deployment_cert.der)")
    parser.add_argument("--keystore")
    parser.add_argument("--alias")
    parser.add_argument("--storepass")
    args = parser.parse_args()
    if args.keystore:
        der = cert_from_keystore(args.keystore, args.alias, args.storepass)
    elif args.cert:
        with open(args.cert, "rb") as handle:
            der = handle.read()
    else:
        parser.print_help()
        sys.exit(1)
    print(app_hash(der))


if __name__ == "__main__":
    main()
