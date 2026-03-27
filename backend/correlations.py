"""
Correlation analysis module.
Static and rolling correlation matrices, cross-asset correlations.
"""

import numpy as np
import pandas as pd


def _daily_returns(prices: pd.DataFrame) -> pd.DataFrame:
    return prices.pct_change().dropna()


def correlation_matrix(
    prices: pd.DataFrame,
    window: int | None = None,
) -> dict:
    """
    Compute the correlation matrix for the given price DataFrame.
    If *window* is given, use only the last *window* trading days.
    """
    rets = _daily_returns(prices)
    if window:
        rets = rets.iloc[-window:]

    corr = rets.corr()
    tickers = corr.columns.tolist()

    # Build a matrix in a format friendly for heatmap rendering
    matrix = []
    for i, t1 in enumerate(tickers):
        for j, t2 in enumerate(tickers):
            matrix.append({
                "x": t1,
                "y": t2,
                "value": round(float(corr.iloc[i, j]), 4),
            })

    return {
        "tickers": tickers,
        "matrix": matrix,
        "window": window,
        "n_observations": len(rets),
    }


def rolling_correlation(
    prices: pd.DataFrame,
    ticker_a: str,
    ticker_b: str,
    window: int = 60,
) -> dict:
    """
    Compute rolling correlation between two assets.
    Returns time-series data for plotting.
    """
    rets = _daily_returns(prices)
    if ticker_a not in rets.columns or ticker_b not in rets.columns:
        available = list(rets.columns)
        raise ValueError(
            f"Ticker not found. Available: {available}"
        )

    rolling_corr = rets[ticker_a].rolling(window).corr(rets[ticker_b])
    rolling_corr = rolling_corr.dropna()

    return {
        "ticker_a": ticker_a,
        "ticker_b": ticker_b,
        "window": window,
        "data": [
            {"date": d.strftime("%Y-%m-%d"), "correlation": round(float(v), 4)}
            for d, v in zip(rolling_corr.index, rolling_corr.values)
        ],
    }


def compute_correlations(
    prices: pd.DataFrame,
    window: int | None = None,
) -> dict:
    """Full correlation analysis including matrix and pairwise rolling."""
    result = correlation_matrix(prices, window)

    tickers = list(prices.columns)
    rolling = []
    if len(tickers) >= 2:
        # Compute rolling for the first pair
        rolling_data = rolling_correlation(
            prices, tickers[0], tickers[1], window=window or 60
        )
        rolling.append(rolling_data)

    result["rolling"] = rolling
    return result
