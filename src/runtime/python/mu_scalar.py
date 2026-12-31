"""Standalone IEEE-754 helpers for generated Python scalar source."""
import math

def _mu_div(a, b):
    if b == 0.0:
        if a == 0.0 or math.isnan(a):
            return math.nan
        return math.copysign(math.inf, math.copysign(1.0, a) * math.copysign(1.0, b))
    return a / b

def _mu_sqrt(x):
    return math.nan if x < 0.0 else math.sqrt(x)

def _mu_floor(x):
    return x if not math.isfinite(x) or x == 0.0 else float(math.floor(x))

def _mu_ceil(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    result = float(math.ceil(x))
    return math.copysign(result, x) if result == 0.0 else result

def _mu_trunc(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    result = float(math.trunc(x))
    return math.copysign(result, x) if result == 0.0 else result

def _mu_abs(x):
    return abs(x)

def _mu_sign(x):
    return x if math.isnan(x) or x == 0.0 else math.copysign(1.0, x)

def _mu_round(x):
    if not math.isfinite(x) or x == 0.0:
        return x
    if -0.5 <= x < 0.0:
        return -0.0
    base = _mu_floor(x)
    return base + (1.0 if x - base >= 0.5 else 0.0)

def _mu_min(*values):
    result = math.inf
    for x in values:
        if math.isnan(x):
            return math.nan
        if x < result or (x == result == 0.0 and math.copysign(1.0, x) < 0.0):
            result = x
    return result

def _mu_max(*values):
    result = -math.inf
    for x in values:
        if math.isnan(x):
            return math.nan
        if x > result or (x == result == 0.0 and math.copysign(1.0, x) > 0.0):
            result = x
    return result
