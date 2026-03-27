"""
Stress testing module.
Applies factor-based shocks to portfolio returns and computes stressed P&L.
"""

import numpy as np
import pandas as pd


# ---------------------------------------------------------------------------
# Predefined scenarios
# ---------------------------------------------------------------------------
SCENARIOS = {
    "recession": {
        "label": "Recession (2008-style)",
        "equity_shock": -0.35,
        "rate_change": -0.02,
        "description": "Severe equity drawdown with rate cuts",
    },
    "inflation": {
        "label": "High Inflation",
        "equity_shock": -0.15,
        "rate_change": 0.03,
        "description": "Moderate equity decline, rising rates",
    },
    "rate_shock": {
        "label": "Rate Shock (+200bp)",
        "equity_shock": -0.10,
        "rate_change": 0.02,
        "description": "Sharp rate increase, mild equity decline",
    },
    "crash": {
        "label": "Flash Crash",
        "equity_shock": -0.20,
        "rate_change": -0.005,
        "description": "Sudden sharp equity sell-off",
    },
    "stagflation": {
        "label": "Stagflation",
        "equity_shock": -0.25,
        "rate_change": 0.04,
        "description": "Economic stagnation with high inflation",
    },
}


def _daily_returns(prices: pd.DataFrame) -> pd.DataFrame:
    return prices.pct_change().dropna()


def stress_test(
    prices: pd.DataFrame,
    weights: list[float] | None = None,
    scenario: str = "recession",
    custom_shock: float | None = None,
) -> dict:
    """
    Apply a stress scenario to the portfolio.
    Returns baseline and stressed metrics.
    """
    rets = _daily_returns(prices)
    n = rets.shape[1]
    if weights is None:
        weights = [1.0 / n] * n
    w = np.array(weights)

    # Portfolio returns
    port_rets = rets.values @ w

    # Baseline stats
    baseline_total = float(np.prod(1 + port_rets) - 1)
    baseline_vol = float(np.std(port_rets) * np.sqrt(252))

    # Scenario shock
    if scenario == "custom" and custom_shock is not None:
        shock = custom_shock
        label = f"Custom ({shock*100:+.0f}%)"
        description = f"User-defined shock of {shock*100:+.1f}%"
    elif scenario in SCENARIOS:
        shock = SCENARIOS[scenario]["equity_shock"]
        label = SCENARIOS[scenario]["label"]
        description = SCENARIOS[scenario]["description"]
    else:
        raise ValueError(f"Unknown scenario: {scenario}. Choose from {list(SCENARIOS)} or 'custom'")

    # Apply shock: scale the worst-performing days by the factor
    stressed_rets = port_rets.copy()
    # Simple approach: add the shock uniformly distributed over 10 days
    n_shock_days = min(10, len(stressed_rets))
    shock_per_day = shock / n_shock_days
    stressed_rets[:n_shock_days] = stressed_rets[:n_shock_days] + shock_per_day

    # Compute stressed equity curve
    initial_value = 10_000
    baseline_equity = initial_value * np.cumprod(1 + port_rets)
    stressed_equity = initial_value * np.cumprod(1 + stressed_rets)

    stressed_total = float(np.prod(1 + stressed_rets) - 1)
    stressed_vol = float(np.std(stressed_rets) * np.sqrt(252))

    # Max drawdown
    def max_drawdown(equity):
        peak = np.maximum.accumulate(equity)
        dd = (equity - peak) / peak
        return float(np.min(dd))

    # Per-asset impact
    per_asset = []
    for i, col in enumerate(prices.columns):
        asset_rets = rets.iloc[:, i].values
        asset_baseline = float(np.prod(1 + asset_rets) - 1)
        stressed_asset = asset_rets.copy()
        stressed_asset[:n_shock_days] = stressed_asset[:n_shock_days] + shock_per_day
        asset_stressed = float(np.prod(1 + stressed_asset) - 1)
        per_asset.append({
            "ticker": str(col),
            "weight": round(float(weights[i]), 4),
            "baseline_return": round(asset_baseline * 100, 2),
            "stressed_return": round(asset_stressed * 100, 2),
            "impact": round((asset_stressed - asset_baseline) * 100, 2),
        })

    dates = rets.index.strftime("%Y-%m-%d").tolist()

    return {
        "scenario": label,
        "description": description,
        "shock": round(shock * 100, 2),
        "baseline": {
            "total_return": round(baseline_total * 100, 2),
            "volatility": round(baseline_vol * 100, 2),
            "max_drawdown": round(max_drawdown(baseline_equity) * 100, 2),
            "final_value": round(float(baseline_equity[-1]), 2),
        },
        "stressed": {
            "total_return": round(stressed_total * 100, 2),
            "volatility": round(stressed_vol * 100, 2),
            "max_drawdown": round(max_drawdown(stressed_equity) * 100, 2),
            "final_value": round(float(stressed_equity[-1]), 2),
        },
        "per_asset": per_asset,
        "equity_curve": {
            "dates": dates,
            "baseline": [round(float(x), 2) for x in baseline_equity],
            "stressed": [round(float(x), 2) for x in stressed_equity],
        },
    }
