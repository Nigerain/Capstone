import requests
from typing import Optional


class DataConnectError(Exception):
    def __init__(self, message: str, code: str = "UNKNOWN"):
        self.message = message
        self.code = code
        super().__init__(message)


DATA_CONNECT_URL = (
    "https://firebasedataconnect.googleapis.com/v1/"
    "projects/grocerypricepal/locations/us-east4/"
    "services/grocerypricepal-service/connectors/endpoint:executeQuery"
)


# Search stores in database
def search_stores(pattern: str, id_token: str):
    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "SearchStores",
            "variables": {"pattern": f"%{pattern}%"},
        },
        timeout=15,
    )
    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError("Data Connect query failed")

    return result.get("data", {}).get("stores", [])


# Get the nearby stores from database based on longitude and latitude
def get_nearby_stores(
    min_latitude: float,
    max_latitude: float,
    min_longitude: float,
    max_longitude: float,
    id_token: str,
):
    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetNearbyStores",
            "variables": {
                "minLatitude": min_latitude,
                "maxLatitude": max_latitude,
                "minLongitude": min_longitude,
                "maxLongitude": max_longitude,
            },
        },
        timeout=15,
    )

    print("Nearby stores http status:", response.status_code)
    if not response.ok:
        print("nearby stores firebase error:", response.text)

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        print("Nearby stores GraphQL errors:", result["errors"])

    if result.get("errors"):
        print("nearby stores firebase errors:", result["errors"])

    if result.get("errors"):
        raise DataConnectError("Nearby stores query failed")

    return result.get("data", {}).get("stores", [])


# Search Items in database
def search_items(pattern: str, id_token: Optional[str] = None):
    if not id_token:
        from app.service.public_catalog import execute_public_catalog_query
        data = execute_public_catalog_query('SearchItems', {'pattern': f'%{pattern}%'}, DATA_CONNECT_URL)
        return data.get('items', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "SearchItems",
            "variables": {"pattern": f"%{pattern}%"},
        },
        timeout=15,
    )
    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError("Data Connect query failed")

    return result.get("data", {}).get("items", [])


# Get groceries in a selected category (only public)
def get_category_items(category_name: str, id_token: Optional[str] = None):
    if not id_token:
        from app.service.public_catalog import execute_public_catalog_query
        data = execute_public_catalog_query('GetCategoryItems', {'categoryName': category_name}, DATA_CONNECT_URL)
        return data.get('items', [])


    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetCategoryItems",
            "variables": {
                "categoryName": category_name,
            },
        },
        timeout=15,
    )

    response.raise_for_status()
    result = response.json()

    if result.get("errors"):
        raise ValueError(f"Data connect category query failed: {result['errors']}")

    return result.get("data", {}).get("items", [])


# Get historical item prices
def get_item_prices(item_id: str, id_token: Optional[str] = None):
    if not id_token:
        from app.service.public_catalog import execute_public_catalog_query
        data = execute_public_catalog_query('GetItemPrices', {'itemId': item_id}, DATA_CONNECT_URL)
        return data.get('priceRecords', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetItemPrices",
            "variables": {"itemId": item_id},
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError("Data connect price history query failed")

    return result.get("data", {}).get("priceRecords", [])


# Create prices
def create_price(
    item_id: str, store_id: str, price: float, is_public: bool, id_token: str
):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "CreatePrice",
            "variables": {
                "itemId": item_id,
                "storeId": store_id,
                "price": price,
                "isPublic": is_public,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Price submission failed"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {})


# Create item
def create_item(
    item_name: str,
    brand: Optional[str],
    unit_amount: Optional[float],
    unit: Optional[str],
    id_token: str,
):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "CreateItem",
            "variables": {
                "itemName": item_name,
                "brand": brand,
                "unitAmount": unit_amount,
                "unit": unit,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError(f"Data connect item creation failed: {result['errors']}")

    return result.get("data", {}).get("item_insert", {})


# Assign the category of an item
def assign_item_category(
    item_id: str,
    category_name: str,
    id_token: str,
):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "AssignItemCategory",
            "variables": {
                "itemId": item_id,
                "categoryName": category_name,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError(f"Data Connect category assignment failed: {result['errors']}")

    return result.get("data", {}).get("assignedCategory")


# Create User profile
def create_user_profile(username: str, first_name: str, last_name: str, id_token: str):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "CreateUserProfile",
            "variables": {
                "username": username,
                "firstName": first_name,
                "lastName": last_name,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError(f"Data connect profile creation failed: {result['errors']}")

    return result.get("data", {}).get("user_insert", {})


# Update a user's existing price submission
def update_price(price_record_id: str, price: float, id_token: str):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "UpdatePrice",
            "variables": {
                "priceRecordId": price_record_id,
                "price": price,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Price update failed"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {})


# Submit or change a vote on a price
def submit_price_vote(price_record_id: str, is_upvote: bool, id_token: str):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "SubmitPriceVote",
            "variables": {
                "priceRecordId": price_record_id,
                "isUpvote": is_upvote,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Price vote failed"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {})


# remove the logged in users vote from a price


def remove_price_vote(price_record_id: str, id_token: str):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "RemovePriceVote",
            "variables": {
                "priceRecordId": price_record_id,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Failed to remove price vote"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {})


def get_price_votes(
    price_record_id: str,
    limit: int,
    offset: int,
    id_token: Optional[str],
):
    if id_token is None:
        from app.service.model_data import execute_model_query
        data = execute_model_query('GetPriceVotes', {'priceRecordId': price_record_id, 'limit': limit, 'offset': offset}, DATA_CONNECT_URL)
        return data.get('votes', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetPriceVotes",
            "variables": {
                "priceRecordId": price_record_id,
                "limit": limit,
                "offset": offset,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Failed to retrieve price votes"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {}).get("votes", [])


# get user statistics for reputation


def get_user_stats(user_id: str, id_token: Optional[str]):
    if id_token is None:
        from app.service.model_data import execute_model_query
        data = execute_model_query('GetUserStats', {'userId': user_id}, DATA_CONNECT_URL)
        return data

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetUserStats",
            "variables": {
                "userId": user_id,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get("message", "Failed to retrieve user statistics"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {})


def get_submitter_vote_history(
    user_id: str,
    limit: int,
    offset: int,
    id_token: Optional[str],
):
    if id_token is None:
        from app.service.model_data import execute_model_query
        data = execute_model_query('GetSubmitterVoteHistory', {'userId': user_id, 'limit': limit, 'offset': offset}, DATA_CONNECT_URL)
        return data.get('priceHistory', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetSubmitterVoteHistory",
            "variables": {
                "userId": user_id,
                "limit": limit,
                "offset": offset,
            },
        },
        timeout=15,
    )

    response.raise_for_status()
    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]

        raise DataConnectError(
            message=error.get(
                "message",
                "Failed to retrieve submitter vote history",
            ),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )

    return result.get("data", {}).get("priceHistory", [])


# Get Users who submitted a price record
def get_price_submitters(
    price_record_id: str, id_token: Optional[str], limit: int = 100, offset: int = 0
):
    if id_token is None:
        from app.service.model_data import execute_model_query
        data = execute_model_query('GetPriceSubmitters', {'priceRecordId': price_record_id, 'limit': limit, 'offset': offset}, DATA_CONNECT_URL)
        return data.get('submitters', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetPriceSubmitters",
            "variables": {
                "priceRecordId": price_record_id,
                "limit": limit,
                "offset": offset,
            },
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        raise ValueError("Data Connect price submitters query failed")

    return result.get("data", {}).get("submitters", [])


# Get Price record data for confidence calculation


def get_price_confidence_data(price_record_id: str, id_token: Optional[str]):
    if id_token is None:
        from app.service.model_data import execute_model_query
        data = execute_model_query('GetPriceConfidenceData', {'priceRecordId': price_record_id}, DATA_CONNECT_URL)
        return data.get('priceRecords', [])

    response = requests.post(
        DATA_CONNECT_URL,
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "GetPriceConfidenceData",
            "variables": {"priceRecordId": price_record_id},
        },
        timeout=15,
    )

    response.raise_for_status()

    result = response.json()

    if result.get("errors"):
        print("Data Connect confidence errors:", result["errors"])
        raise ValueError("Data Connect price confidence query failed")

    return result.get("data", {}).get("priceRecords", [])


def create_store(
    store_name: str,
    store_location: Optional[str],
    latitude: Optional[float],
    longitude: Optional[float],
    id_token: str,
):
    response = requests.post(
        DATA_CONNECT_URL.replace(":executeQuery", ":executeMutation"),
        headers={
            "X-FireBase-Auth-Token": id_token,
            "Content-Type": "application/json",
        },
        json={
            "operationName": "CreateStore",
            "variables": {
                "storeName": store_name,
                "storeLocation": store_location,
                "latitude": latitude,
                "longitude": longitude,
            },
        },
        timeout=15,
    )

    response.raise_for_status()
    result = response.json()

    if result.get("errors"):
        error = result["errors"][0]
        raise DataConnectError(
            message=error.get("message", "Store creation failed"),
            code=error.get("extensions", {}).get("code", "UNKNOWN"),
        )
    return result.get("data", {}).get("store_insert", {})
