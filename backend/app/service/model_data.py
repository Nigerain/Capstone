from contextlib import contextmanager
from contextvars import ContextVar
import json
import firebase_admin
import requests

_OPERATIONS = {'GetPriceVotes', 'GetPriceSubmitters', 'GetPriceConfidenceData',
               'GetUserStats', 'GetSubmitterVoteHistory'}
_cache = ContextVar('model_read_cache', default=None)

@contextmanager
def model_read_scope():
    token = _cache.set({})
    try:
        yield
    finally:
        _cache.reset(token)

def execute_model_query(operation, variables, connector_url):
    if operation not in _OPERATIONS:
        raise ValueError('Unsupported model query')
    cache = _cache.get()
    key = (operation, json.dumps(variables, sort_keys=True))
    if cache is not None and key in cache:
        return cache[key]
    access = firebase_admin.get_app().credential.get_access_token()
    response = requests.post(
        connector_url.replace(':executeQuery', ':impersonateQuery'),
        headers={'Authorization': 'Bearer ' + access.access_token, 'Content-Type': 'application/json'},
        json={'operationName': operation, 'variables': variables},
        timeout=15,
    )
    response.raise_for_status()
    result = response.json()
    if result.get('errors'):
        raise ValueError('Unable to load confidence model data')
    data = result.get('data', {})
    if cache is not None:
        cache[key] = data
    return data
