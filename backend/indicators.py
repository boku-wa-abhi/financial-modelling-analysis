"""
Custom technical indicators: SMA, EMA, MACD, Bollinger Bands, RSI.
All functions accept a pandas Series (close prices) and return Series/DataFrames.
"""

import numpy as np
import pandas as pd


def sma(close: pd.Series, window: int = 20) -> pd.Series:
    """Simple Moving Average."""
    return close.rolling(window=window).mean()


def ema(close: pd.Series, span: int = 20) -> pd.Series:
    """Exponential Moving Average."""
    return close.ewm(span=span, adjust=False).mean()


def rsi(close: pd.Series, period: int = 14) -> pd.Series:
    """Relative Strength Index (0-100)."""
    delta = close.diff()
    gain = delta.clip(lower=0)
    loss = -delta.clip(upper=0)
    avg_gain = gain.ewm(com=period - 1, min_periods=period).mean()
    avg_loss = loss.ewm(com=period - 1, min_periods=period).mean()
    rs = avg_gain / avg_loss
    return 100 - (100 / (1 + rs))


def macd(
    close: pd.Series,
    fast: int = 12,
    slow: int = 26,
    signal: int = 9,
) -> pd.DataFrame:
    """MACD line, signal line, and histogram."""
    ema_fast = close.ewm(span=fast, adjust=False).mean()
    ema_slow = close.ewm(span=slow, adjust=False).mean()
    macd_line = ema_fast - ema_slow
    signal_line = macd_line.ewm(span=signal, adjust=False).mean()
    histogram = macd_line - signal_line
    return pd.DataFrame(
        {"macd": macd_line, "signal": signal_line, "histogram": histogram},
        index=close.index,
    )


def bollinger_bands(
    close: pd.Series, window: int = 20, num_std: float = 2.0
) -> pd.DataFrame:
    """Bollinger Bands: middle, upper, lower."""
    middle = close.rolling(window=window).mean()
    std = close.rolling(window=window).std()
    upper = middle + num_std * std
    lower = middle - num_std * std
    return pd.DataFrame(
        {"upper": upper, "middle": middle, "lower": lower},
        index=close.index,
    )


# ---------------------------------------------------------------------------
# Dispatcher — call by name
# ---------------------------------------------------------------------------
INDICATOR_REGISTRY = {
    "sma": sma,
    "ema": ema,
    "rsi": rsi,
    "macd": macd,
    "bollinger": bollinger_bands,
}


def compute_indicators(
    close: pd.Series,
    names: list[str],
    params: dict | None = None,
) -> dict:
    """
    Compute multiple indicators at once.
    *params* is an optional dict keyed by indicator name, e.g.
    ``{"sma": {"window": 50}, "rsi": {"period": 21}}``.
    Returns dict of {name: list-of-dicts} ready for JSON serialization.
    """
    params = params or {}
    results: dict = {}
    for name in names:
        fn = INDICATOR_REGISTRY.get(name)
        if fn is None:
            raise ValueError(f"Unknown indicator: {name}")
        kw = params.get(name, {})
        out = fn(close, **kw)
        if isinstance(out, pd.DataFrame):
            results[name] = {
                col: _series_to_records(out[col]) for col in out.columns
            }
        else:
            results[name] = _series_to_records(out)
    return results


def _series_to_records(s: pd.Series) -> list[dict]:
    s = s.dropna()
    return [
        {"date": d.isoformat(), "value": round(float(v), 4)}
        for d, v in zip(s.index, s.values)
    ]
