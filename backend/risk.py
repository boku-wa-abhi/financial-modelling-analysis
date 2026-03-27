"""
Risk metrics: Value-at-Risk and Conditional VaR (Expected Shortfall).
Supports historical and parametric methods at configurable confidence levels.
"""

import numpy as np
import pandas as pd
from scipy import stats


def _daily_returns(prices: pd.DataFrame) -> pd.DataFrame:
    return prices.pct_change().dropna()


def historical_var(
    prices: pd.DataFrame,
    weights: list[float] | None = None,
    confidence: float = 0.95,
    window: int | None = None,
) -> dict:
    """
    Historical VaR and CVaR for a portfolio.
    *prices*: DataFrame with one column per asset.
    *weights*: portfolio weights (equal-weight if None).
    Returns dict with var, cvar, and the return distribution.
    """
    rets = _daily_returns(prices)
    if window:
        rets = rets.iloc[-window:]

    n = rets.shape[1]
    if weights is None:
        weights = [1.0 / n] * n
    w = np.array(weights)

    port_rets = rets.values @ w
    var_pct = np.percentile(port_rets, (1 - confidence) * 100)
    cvar_pct = port_rets[port_rets <= var_pct].mean() if (port_rets <= var_pct).any() else var_pct

    return {
        "method": "historical",
        "confidence": confidence,
        "var": round(float(var_pct) * 100, 4),
        "cvar": round(float(cvar_pct) * 100, 4),
        "var_dollar": round(float(var_pct) * 10_000, 2),  # per $10k
        "cvar_dollar": round(float(cvar_pct) * 10_000, 2),
        "distribution": [round(float(x) * 100, 4) for x in sorted(port_rets)],
    }


def parametric_var(
    prices: pd.DataFrame,
    weights: list[float] | None = None,
    confidence: float = 0.95,
    window: int | None = None,
) -> dict:
    """Parametric (Gaussian) VaR and CVaR."""
    rets = _daily_returns(prices)
    if window:
        rets = rets.iloc[-window:]

    n = rets.shape[1]
    if weights is None:
        weights = [1.0 / n] * n
    w = np.array(weights)

    port_rets = rets.values @ w
    mu = port_rets.mean()
    sigma = port_rets.std()

    z = stats.norm.ppf(1 - confidence)
    var_pct = mu + z * sigma
    # CVaR for normal distribution
    cvar_pct = mu - sigma * stats.norm.pdf(z) / (1 - confidence)

    return {
        "method": "parametric",
        "confidence": confidence,
        "var": round(float(var_pct) * 100, 4),
        "cvar": round(float(cvar_pct) * 100, 4),
        "var_dollar": round(float(var_pct) * 10_000, 2),
        "cvar_dollar": round(float(cvar_pct) * 10_000, 2),
        "mean_return": round(float(mu) * 100, 4),
        "std_return": round(float(sigma) * 100, 4),
    }


def compute_risk(
    prices: pd.DataFrame,
    weights: list[float] | None = None,
    confidence: float = 0.95,
    window: int | None = None,
) -> dict:
    """Compute both historical and parametric VaR/CVaR."""
    hist = historical_var(prices, weights, confidence, window)
    para = parametric_var(prices, weights, confidence, window)
    return {"historical": hist, "parametric": para}
