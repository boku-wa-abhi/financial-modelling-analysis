"""
Data download and caching module.
Uses yfinance to fetch OHLCV data with in-memory TTL cache.
"""

import hashlib
import time
from typing import Optional

import pandas as pd
import yfinance as yf

# ---------------------------------------------------------------------------
# In-memory cache: key → (timestamp, DataFrame)
# ---------------------------------------------------------------------------
_cache: dict[str, tuple[float, pd.DataFrame]] = {}
_CACHE_TTL = 600  # seconds (10 min)


def _cache_key(tickers: list[str], start: str, end: str, interval: str) -> str:
    raw = f"{sorted(tickers)}|{start}|{end}|{interval}"
    return hashlib.md5(raw.encode()).hexdigest()


def download_prices(
    tickers: list[str],
    start: str,
    end: str,
    interval: str = "1d",
) -> pd.DataFrame:
    """
    Download adjusted-close prices for *tickers* between *start* and *end*.
    Returns a DataFrame indexed by Date with one column per ticker.
    Results are cached in-memory for ``_CACHE_TTL`` seconds.
    """
    key = _cache_key(tickers, start, end, interval)
    now = time.time()

    if key in _cache:
        ts, df = _cache[key]
        if now - ts < _CACHE_TTL:
            return df

    raw = yf.download(
        tickers,
        start=start,
        end=end,
        interval=interval,
        auto_adjust=True,
        progress=False,
    )

    if raw.empty:
        raise ValueError(f"No data returned for {tickers} ({start} → {end})")

    # yfinance returns multi-level columns when >1 ticker
    if isinstance(raw.columns, pd.MultiIndex):
        df = raw["Close"]
    else:
        df = raw[["Close"]].rename(columns={"Close": tickers[0]})

    df.index = pd.to_datetime(df.index)
    df = df.dropna(how="all")

    _cache[key] = (now, df)
    return df


def download_ohlcv(
    ticker: str,
    start: str,
    end: str,
    interval: str = "1d",
) -> pd.DataFrame:
    """Download full OHLCV for a single ticker."""
    raw = yf.download(
        ticker,
        start=start,
        end=end,
        interval=interval,
        auto_adjust=True,
        progress=False,
    )
    if raw.empty:
        raise ValueError(f"No data for {ticker} ({start} → {end})")

    # Flatten multi-level columns if present
    if isinstance(raw.columns, pd.MultiIndex):
        raw.columns = raw.columns.get_level_values(0)

    raw.index = pd.to_datetime(raw.index)
    return raw
