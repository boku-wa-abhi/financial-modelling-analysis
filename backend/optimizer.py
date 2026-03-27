"""
Portfolio optimization: mean-variance, max Sharpe, min volatility, risk parity.
Uses scipy.optimize for constrained optimization.
"""

import numpy as np
import pandas as pd
from scipy.optimize import minimize


def _daily_returns(prices: pd.DataFrame) -> pd.DataFrame:
    return prices.pct_change().dropna()


def _portfolio_stats(weights, mean_rets, cov, rf=0.0):
    w = np.array(weights)
    ret = np.sum(mean_rets * w) * 252
    vol = np.sqrt(w @ cov @ w) * np.sqrt(252)
    sharpe = (ret - rf) / vol if vol != 0 else 0
    return ret, vol, sharpe


def max_sharpe(prices: pd.DataFrame, rf: float = 0.0) -> dict:
    rets = _daily_returns(prices)
    mean_rets = rets.mean().values
    cov = rets.cov().values
    n = len(mean_rets)

    def neg_sharpe(w):
        r, v, s = _portfolio_stats(w, mean_rets, cov, rf)
        return -s

    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1}]
    bounds = [(0, 1)] * n
    x0 = np.ones(n) / n
    result = minimize(neg_sharpe, x0, method="SLSQP", bounds=bounds, constraints=constraints)
    ret, vol, sharpe = _portfolio_stats(result.x, mean_rets, cov, rf)

    return {
        "method": "max_sharpe",
        "weights": {col: round(float(w), 4) for col, w in zip(prices.columns, result.x)},
        "expected_return": round(float(ret) * 100, 2),
        "volatility": round(float(vol) * 100, 2),
        "sharpe": round(float(sharpe), 3),
    }


def min_volatility(prices: pd.DataFrame) -> dict:
    rets = _daily_returns(prices)
    mean_rets = rets.mean().values
    cov = rets.cov().values
    n = len(mean_rets)

    def portfolio_vol(w):
        return np.sqrt(w @ cov @ w) * np.sqrt(252)

    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1}]
    bounds = [(0, 1)] * n
    x0 = np.ones(n) / n
    result = minimize(portfolio_vol, x0, method="SLSQP", bounds=bounds, constraints=constraints)
    ret, vol, sharpe = _portfolio_stats(result.x, mean_rets, cov)

    return {
        "method": "min_volatility",
        "weights": {col: round(float(w), 4) for col, w in zip(prices.columns, result.x)},
        "expected_return": round(float(ret) * 100, 2),
        "volatility": round(float(vol) * 100, 2),
        "sharpe": round(float(sharpe), 3),
    }


def risk_parity(prices: pd.DataFrame) -> dict:
    rets = _daily_returns(prices)
    cov = rets.cov().values
    n = cov.shape[0]

    def risk_budget_obj(w):
        port_vol = np.sqrt(w @ cov @ w)
        mrc = cov @ w / port_vol
        rc = w * mrc
        target = port_vol / n
        return np.sum((rc - target) ** 2)

    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1}]
    bounds = [(0.01, 1)] * n
    x0 = np.ones(n) / n
    result = minimize(risk_budget_obj, x0, method="SLSQP", bounds=bounds, constraints=constraints)
    mean_rets = rets.mean().values
    ret, vol, sharpe = _portfolio_stats(result.x, mean_rets, cov)

    return {
        "method": "risk_parity",
        "weights": {col: round(float(w), 4) for col, w in zip(prices.columns, result.x)},
        "expected_return": round(float(ret) * 100, 2),
        "volatility": round(float(vol) * 100, 2),
        "sharpe": round(float(sharpe), 3),
    }


def efficient_frontier(prices: pd.DataFrame, n_points: int = 30) -> list[dict]:
    """Compute points on the efficient frontier."""
    rets = _daily_returns(prices)
    mean_rets = rets.mean().values
    cov = rets.cov().values
    n = len(mean_rets)

    min_ret_p = min_volatility(prices)
    max_sharpe_p = max_sharpe(prices)
    min_r = min_ret_p["expected_return"] / 100
    max_r = max_sharpe_p["expected_return"] / 100 * 1.5
    target_returns = np.linspace(min_r, max_r, n_points)
    frontier = []

    for target in target_returns:
        def portfolio_vol(w):
            return np.sqrt(w @ cov @ w) * np.sqrt(252)

        constraints = [
            {"type": "eq", "fun": lambda w: np.sum(w) - 1},
            {"type": "eq", "fun": lambda w: np.sum(mean_rets * w) * 252 - target},
        ]
        bounds = [(0, 1)] * n
        x0 = np.ones(n) / n
        result = minimize(portfolio_vol, x0, method="SLSQP", bounds=bounds, constraints=constraints)
        if result.success:
            vol = float(result.fun)
            frontier.append({
                "return": round(target * 100, 2),
                "volatility": round(vol * 100, 2),
            })

    return frontier


def optimize_portfolio(prices: pd.DataFrame, method: str = "max_sharpe") -> dict:
    """Dispatcher for optimization methods."""
    methods = {
        "max_sharpe": max_sharpe,
        "min_volatility": min_volatility,
        "risk_parity": risk_parity,
    }
    fn = methods.get(method)
    if fn is None:
        raise ValueError(f"Unknown method: {method}. Choose from {list(methods)}")
    result = fn(prices)
    result["frontier"] = efficient_frontier(prices)
    return result
