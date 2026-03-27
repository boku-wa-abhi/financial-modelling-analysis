"""
Data download module with disk persistence and in-memory cache.
Downloads via yfinance, saves to data/ folder as CSV, and provides
detailed error messages for all failure cases.
"""

import hashlib
import logging
import os
import time
from pathlib import Path
from typing import List, Optional

import pandas as pd
import yfinance as yf

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Data directory
# ---------------------------------------------------------------------------
_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
_DATA_DIR.mkdir(exist_ok=True)

# ---------------------------------------------------------------------------
# In-memory cache: key → (timestamp, DataFrame)
# ---------------------------------------------------------------------------
_cache: dict = {}
_CACHE_TTL = 600  # seconds (10 min)


def _cache_key(tickers: List[str], start: str, end: str, interval: str) -> str:
    raw = f"{sorted(tickers)}|{start}|{end}|{interval}"
    return hashlib.md5(raw.encode()).hexdigest()


def _csv_path(tickers: List[str], start: str, end: str, interval: str) -> Path:
    """Build a deterministic CSV filename inside data/."""
    name = "_".join(sorted(t.upper() for t in tickers))
    return _DATA_DIR / f"{name}_{start}_{end}_{interval}.csv"


def _validate_tickers(tickers: List[str]) -> List[str]:
    """Clean and validate ticker symbols."""
    cleaned = []
    for t in tickers:
        t = t.strip().upper()
        if not t:
            continue
        if not all(c.isalnum() or c in ("-", ".", "=", "^") for c in t):
            raise ValueError(
                f"Invalid ticker symbol: '{t}'. "
                "Tickers should contain only letters, numbers, and characters like - . = ^"
            )
        cleaned.append(t)
    if not cleaned:
        raise ValueError(
            "No valid ticker symbols provided. "
            "Please enter at least one ticker (e.g., AAPL, MSFT, SPY)."
        )
    return cleaned


def download_prices(
    tickers: List[str],
    start: str,
    end: str,
    interval: str = "1d",
) -> pd.DataFrame:
    """
    Download adjusted-close prices for *tickers* between *start* and *end*.
    Returns a DataFrame indexed by Date with one column per ticker.

    Data flow:
    1. Check in-memory cache
    2. Check disk cache (data/ folder)
    3. Download from yfinance and save to disk
    """
    tickers = _validate_tickers(tickers)
    key = _cache_key(tickers, start, end, interval)
    now = time.time()

    # 1) In-memory cache hit
    if key in _cache:
        ts, df = _cache[key]
        if now - ts < _CACHE_TTL:
            logger.info(f"Cache hit (memory) for {tickers}")
            return df

    # 2) Disk cache hit
    csv_path = _csv_path(tickers, start, end, interval)
    if csv_path.exists():
        try:
            df = pd.read_csv(csv_path, index_col=0, parse_dates=True)
            if not df.empty:
                logger.info(f"Cache hit (disk) for {tickers}: {csv_path}")
                _cache[key] = (now, df)
                return df
        except Exception:
            pass  # corrupted file → re-download

    # 3) Download from yfinance
    logger.info(f"Downloading from yfinance: {tickers} [{start} → {end}]")
    try:
        raw = yf.download(
            tickers,
            start=start,
            end=end,
            interval=interval,
            auto_adjust=True,
            progress=False,
        )
    except Exception as e:
        raise ValueError(
            f"Failed to connect to Yahoo Finance. "
            f"Please check your internet connection and try again. "
            f"Detail: {e}"
        )

    if raw is None or raw.empty:
        raise ValueError(
            f"No market data found for {', '.join(tickers)} "
            f"between {start} and {end}. "
            f"Please verify the ticker symbols are correct and the date range "
            f"contains trading days. Common issues:\n"
            f"  • Ticker may be delisted or not yet available\n"
            f"  • Weekend/holiday date range with no trading days\n"
            f"  • Future dates selected"
        )

    # yfinance 1.x always returns multi-level columns (Price, Ticker)
    if isinstance(raw.columns, pd.MultiIndex):
        # Extract Close prices
        if "Close" in raw.columns.get_level_values(0):
            df = raw["Close"].copy()
        else:
            df = raw.iloc[:, :len(tickers)].copy()

        # If single ticker, the result may be a Series → convert to DataFrame
        if isinstance(df, pd.Series):
            df = df.to_frame(name=tickers[0])
        # Ensure column names match ticker symbols (not sub-level names)
        if len(tickers) == 1 and df.columns.tolist() != tickers:
            df.columns = tickers
    else:
        df = raw[["Close"]].rename(columns={"Close": tickers[0]})

    df.index = pd.to_datetime(df.index)
    df = df.dropna(how="all")

    if df.empty:
        raise ValueError(
            f"Data was downloaded but all values were NaN for {', '.join(tickers)}. "
            f"This usually means the tickers are invalid."
        )

    # Check for missing tickers in multi-ticker download
    if len(tickers) > 1:
        missing = [t for t in tickers if t not in df.columns]
        if missing:
            logger.warning(f"No data found for tickers: {missing}. Proceeding with available data.")
            if df.columns.size == 0:
                raise ValueError(
                    f"None of the requested tickers returned data: {', '.join(missing)}. "
                    f"Please verify the ticker symbols."
                )

    # Save to disk
    try:
        df.to_csv(csv_path)
        logger.info(f"Saved to {csv_path}")
    except Exception as e:
        logger.warning(f"Could not save to disk: {e}")

    # Update memory cache
    _cache[key] = (now, df)
    return df


def download_ohlcv(
    ticker: str,
    start: str,
    end: str,
    interval: str = "1d",
) -> pd.DataFrame:
    """Download full OHLCV for a single ticker with disk persistence."""
    ticker = ticker.strip().upper()
    if not ticker:
        raise ValueError("Ticker symbol cannot be empty.")

    ohlcv_path = _DATA_DIR / f"{ticker}_ohlcv_{start}_{end}_{interval}.csv"

    # Check disk cache
    if ohlcv_path.exists():
        try:
            df = pd.read_csv(ohlcv_path, index_col=0, parse_dates=True)
            if not df.empty:
                logger.info(f"OHLCV cache hit (disk): {ohlcv_path}")
                return df
        except Exception:
            pass

    # Download
    logger.info(f"Downloading OHLCV from yfinance: {ticker}")
    try:
        raw = yf.download(
            ticker,
            start=start,
            end=end,
            interval=interval,
            auto_adjust=True,
            progress=False,
        )
    except Exception as e:
        raise ValueError(
            f"Failed to download data for {ticker}. "
            f"Check your internet connection. Detail: {e}"
        )

    if raw is None or raw.empty:
        raise ValueError(
            f"No OHLCV data found for '{ticker}' between {start} and {end}. "
            f"The ticker may be invalid, delisted, or the date range may not "
            f"contain any trading days."
        )

    # Flatten multi-level columns if present (yfinance 1.x format)
    if isinstance(raw.columns, pd.MultiIndex):
        raw.columns = [col[0] if isinstance(col, tuple) else col for col in raw.columns]
    # Deduplicate column names if needed
    if raw.columns.duplicated().any():
        raw = raw.loc[:, ~raw.columns.duplicated()]

    raw.index = pd.to_datetime(raw.index)

    # Save to disk
    try:
        raw.to_csv(ohlcv_path)
        logger.info(f"Saved OHLCV to {ohlcv_path}")
    except Exception as e:
        logger.warning(f"Could not save OHLCV to disk: {e}")

    return raw


def list_cached_data() -> list:
    """List all cached CSV files in the data directory."""
    files = []
    for f in _DATA_DIR.glob("*.csv"):
        stat = f.stat()
        files.append({
            "filename": f.name,
            "size_kb": round(stat.st_size / 1024, 1),
            "modified": pd.Timestamp(stat.st_mtime, unit="s").isoformat(),
        })
    return sorted(files, key=lambda x: x["modified"], reverse=True)
