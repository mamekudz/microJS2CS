"""Python 3.10+ client for a generated µJS2XXL Rust cdylib (ABI 1).

Explicit ownership, thread affinity, JSON copies or native reference arguments.
No executable JavaScript, implicit native-library discovery, or Python callbacks.
"""
import ctypes
import json
import math
import struct
import threading
from pathlib import Path

UNDEFINED = object()


class NativeError(RuntimeError):
    pass


class NativeCore:
    def __init__(self, path):
        self._thread = threading.current_thread()
        self._closed = False
        self._handles = set()
        self._lib = ctypes.CDLL(str(Path(path).resolve(strict=True)))
        signatures = {"abi": ([], ctypes.c_uint32), "begin": ([], None),
                      "append": ([ctypes.c_uint32], ctypes.c_uint32),
                      "run": ([], ctypes.c_uint32), "unit": ([ctypes.c_uint32], ctypes.c_uint32)}
        for name, (args, result) in signatures.items():
            fn = getattr(self._lib, "mu_py_" + name)
            fn.argtypes, fn.restype = args, result
        self._bulk = hasattr(self._lib, "mu_py_append_units") and hasattr(self._lib, "mu_py_copy_output")
        if self._bulk:
            for name in ["mu_py_append_units", "mu_py_copy_output"]:
                fn = getattr(self._lib, name)
                fn.argtypes = [ctypes.POINTER(ctypes.c_uint16), ctypes.c_uint32]
                fn.restype = ctypes.c_uint32
        if self._lib.mu_py_abi() != 1:
            raise NativeError("Unsupported native ABI")

    def _check(self):
        if threading.current_thread() is not self._thread:
            raise NativeError("NativeCore is thread-affine")
        if self._closed:
            raise NativeError("NativeCore is closed")

    def _encode(self, value):
        if isinstance(value, NativeValue):
            value._check()
            if value._core is not self:
                raise NativeError("Reference belongs to another core")
            return {"kind": "ref", "id": value._id}
        if value is UNDEFINED:
            return {"kind": "undefined"}
        if isinstance(value, float):
            return {"kind": "number", "bits": str(struct.unpack("<Q", struct.pack("<d", value))[0])}
        self._json_value(value)
        return {"kind": "json", "value": value}

    def _json_value(self, value, depth=0):
        if depth > 128:
            raise ValueError("JSON copy depth limit")
        if value is None or isinstance(value, (str, bool)):
            return
        if isinstance(value, int) and abs(value) <= 9007199254740991:
            return
        if isinstance(value, float) and math.isfinite(value):
            return
        if isinstance(value, list):
            for item in value:
                self._json_value(item, depth + 1)
            return
        if isinstance(value, dict) and all(isinstance(k, str) for k in value):
            for item in value.values():
                self._json_value(item, depth + 1)
            return
        raise TypeError("Expected JSON copy data, binary64 float, UNDEFINED or NativeValue")

    def _request(self, op, **fields):
        self._check()
        data = json.dumps({"op": op, **fields}, ensure_ascii=True, allow_nan=False).encode("utf-16-le")
        if len(data) > 2 * 1048576:
            raise ValueError("Request size limit")
        self._lib.mu_py_begin()
        if self._bulk:
            units = (ctypes.c_uint16 * (len(data) // 2))(*[unit for (unit,) in struct.iter_unpack("<H", data)])
            if not self._lib.mu_py_append_units(units, len(units)):
                raise NativeError("Native request rejected")
        else:
            for (unit,) in struct.iter_unpack("<H", data):
                if not self._lib.mu_py_append(unit):
                    raise NativeError("Native request rejected")
        length = self._lib.mu_py_run()
        if length > 1048576:
            raise NativeError("Invalid native response size")
        if self._bulk:
            output = (ctypes.c_uint16 * length)()
            if self._lib.mu_py_copy_output(output, length) != length:
                raise NativeError("Native response copy failed")
            raw = b"".join(struct.pack("<H", unit) for unit in output)
        else:
            raw = b"".join(struct.pack("<H", self._lib.mu_py_unit(i)) for i in range(length))
        result = json.loads(raw.decode("utf-16-le", errors="surrogatepass"))
        if not result["ok"]:
            raise NativeError(result["value"])
        return result["value"]

    def _value(self, handle):
        self._handles.add(handle)
        return NativeValue(self, handle)

    def value(self, value):
        return self._value(self._request("value", value=self._encode(value)))

    def call(self, name, *args):
        return self._value(self._request("call", name=name, args=[self._encode(x) for x in args]))

    def create(self, name, *args):
        return self._value(self._request("create", name=name, args=[self._encode(x) for x in args]))

    def collect(self):
        return self._request("collect")

    def stats(self):
        """Returns library/thread-wide [held values, registered graph nodes]."""
        return self._request("stats")

    def close(self):
        if self._closed:
            return
        self._check()
        for handle in list(self._handles):
            self._request("release", id=handle)
            self._handles.remove(handle)
        self.collect()
        self._closed = True

    def __enter__(self):
        self._check()
        return self

    def __exit__(self, *exc):
        self.close()


class NativeValue:
    def __init__(self, core, handle):
        self._core, self._id = core, handle

    def _check(self):
        self._core._check()
        if self._id not in self._core._handles:
            raise NativeError("NativeValue is closed")

    def method(self, name, *args):
        self._check()
        return self._core._value(self._core._request("method", id=self._id, name=name, args=[self._core._encode(x) for x in args]))

    def get(self, key):
        self._check()
        return self._core._value(self._core._request("get", id=self._id, key=self._core._encode(key)))

    def set(self, key, value):
        self._check()
        self._core._request("set", id=self._id, key=self._core._encode(key), value=self._core._encode(value))

    def same(self, other):
        self._check()
        return self._core._request("same", id=self._id, value=self._core._encode(other))

    def to_json(self):
        """JSON snapshot: standard JSON losses apply; cycles are rejected."""
        self._check()
        return self._core._request("json", id=self._id)

    def to_python(self):
        return json.loads(self.to_json())

    def number(self):
        """Preserves binary64 values, including NaN, infinity and signed zero."""
        self._check()
        bits = int(self._core._request("number", id=self._id))
        return struct.unpack("<d", struct.pack("<Q", bits))[0]

    def close(self):
        self._core._check()
        if self._id in self._core._handles:
            self._core._request("release", id=self._id)
            self._core._handles.remove(self._id)

    def __enter__(self):
        self._check()
        return self

    def __exit__(self, *exc):
        self.close()
