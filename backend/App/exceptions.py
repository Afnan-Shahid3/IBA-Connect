from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler


def _messages(detail, prefix=""):
    if isinstance(detail, dict):
        out = []
        for key, value in detail.items():
            out += _messages(value, key)
        return out
    if isinstance(detail, list):
        out = []
        for item in detail:
            out += _messages(item, prefix)
        return out
    return [f"{prefix}: {detail}" if prefix else str(detail)]


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, ValidationError):
        message = " ".join(_messages(exc.detail))
    elif isinstance(response.data, dict):
        message = str(response.data.get("detail", "Request failed."))
    else:
        message = "Request failed."
    response.data = {"code": response.status_code, "message": message}
    return response