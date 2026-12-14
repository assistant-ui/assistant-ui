import json
import math
from typing import Any

from assistant_stream.state import StateProxy


def _null_non_finite(value: Any) -> Any:
    if isinstance(value, StateProxy):
        value = value._get_value()
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, dict):
        return {key: _null_non_finite(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_null_non_finite(item) for item in value]
    return value


class StateProxyJSONEncoder(json.JSONEncoder):
    """Custom JSON encoder that can handle StateProxy objects.

    NaN and Infinity are written as null, as `JSON.stringify` does: they are
    not JSON, so a client drops the whole frame that holds one.
    """

    def encode(self, o: Any) -> str:
        encoded = super().encode(o)
        # The names may also be plain text, where the second pass changes nothing.
        if "NaN" in encoded or "Infinity" in encoded:
            return super().encode(_null_non_finite(o))
        return encoded

    def default(self, obj: Any) -> Any:
        if isinstance(obj, StateProxy):
            return obj._get_value()
        return super().default(obj)
