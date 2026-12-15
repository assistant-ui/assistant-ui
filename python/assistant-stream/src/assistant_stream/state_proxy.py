import json
from typing import Any

from assistant_stream.state import StateProxy


class StateProxyJSONEncoder(json.JSONEncoder):
    """Custom JSON encoder that can handle StateProxy objects.

    NaN and Infinity are written as null, as `JSON.stringify` does: they are
    not JSON, so a client drops the whole frame that holds one. This covers
    `json.dumps`; `json.dump` and `iterencode` write in parts and skip it.
    """

    def encode(self, o: Any) -> str:
        encoded = super().encode(o)
        # The names may also be plain text, where the second pass changes nothing.
        if "NaN" in encoded or "Infinity" in encoded:
            return super().encode(json.loads(encoded, parse_constant=lambda _: None))
        return encoded

    def default(self, obj: Any) -> Any:
        if isinstance(obj, StateProxy):
            return obj._get_value()
        return super().default(obj)
