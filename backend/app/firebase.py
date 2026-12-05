import os

import firebase_admin
from firebase_admin import credentials, auth
from pathlib import Path

SERVICE_ACCOUNT_PATH = (
    Path(__file__).resolve().parent.parent
    /"firebase-service-account.json"
)
FIREBASE_PROJECT_ID = "grocerypricepal"

if not firebase_admin._apps:
    # Cloud Run sets K_SERVICE. Checking ID tokens there only needs the project ID
    # plus the service's own Google credentials, so the key file stays out of the image.
    if os.environ.get("K_SERVICE"):
        firebase_admin.initialize_app(options={"projectId": FIREBASE_PROJECT_ID})
    else:
        firebase_admin.initialize_app(credentials.Certificate(str(SERVICE_ACCOUNT_PATH)))


def verify_firebase_token(token: str):
    """
    Verify a firebase ID token and return the decoded user info.
    """
    return auth.verify_id_token(token)


