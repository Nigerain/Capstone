"""Fixed, read-only catalog queries for visitors without a Firebase session."""
from pathlib import Path
import firebase_admin
import requests

PUBLIC_PRICE_QUERY = Path(__file__).with_name('public_item_prices.gql').read_text()
_ALLOWED_OPERATIONS = {'SearchItems', 'GetCategoryItems', 'GetItemPrices'}

def execute_public_catalog_query(operation_name: str, variables: dict, connector_url: str):
    if operation_name not in _ALLOWED_OPERATIONS:
        raise ValueError('This operation is not a public catalog query')
    # Credentials stay on the server. Only the fixed public catalog reads above
    # can use them; client-provided GraphQL and mutations are never accepted.
    access = firebase_admin.get_app().credential.get_access_token()
    body = {'operationName': operation_name, 'variables': variables}
    if operation_name == 'GetItemPrices':
        url = connector_url.split('/connectors/')[0] + ':executeGraphqlRead'
        body.update(query=PUBLIC_PRICE_QUERY, operationName='GetPublicItemPrices')
    else:
        url = connector_url.replace(':executeQuery', ':impersonateQuery')
    response = requests.post(
        url,
        headers={'Authorization': 'Bearer ' + access.access_token, 'Content-Type': 'application/json'},
        json=body,
        timeout=15,
    )
    response.raise_for_status()
    result = response.json()
    if result.get('errors'):
        raise ValueError('Public catalog query failed: ' + str(result['errors']))
    return result.get('data', {})
