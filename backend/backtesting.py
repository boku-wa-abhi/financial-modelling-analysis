"""
Backtesting engine.
Strategies: RSI, SMA crossover, momentum, mean-reversion.
Compares against a buy-and-hold benchmark.
"""

from dataclasses import dataclass
from typing import Optional

import numpy as np
import pandas as pd

from backend.indicators import rsi as calc_rsi, sma as calc_sma


# ---------------------------------------------------------------------------
# Result container
# ---------------------------------------------------------------------------
@dataclass
class BacktestResult:
    equity_curve: list[dict]          # [{date, portfolio, benchmark}]
    trades: list[dict]                # [{date, action, price, shares}]
    metrics: dict                     # {cagr, sharpe, max_drawdown, …}
    benchmark_metrics: dict


def _metrics(equity: pd.Series) -> dict:
    """Compute summary performance metrics from an equity curve."""
    returns = equity.pct_change().dropna()
    total_days = (equity.index[-1] - equity.index[0]).days or 1
    years = total_days / 365.25
    cagr = (equity.iloc[-1] / equity.iloc[0]) ** (1 / years) - 1 if years > 0 else 0.0
    sharpe = (returns.mean() / returns.std() * np.sqrt(252)) if returns.std() != 0 else 0.0
    cummax = equity.cummax()
    drawdown = (equity - cummax) / cummax
    max_dd = drawdown.min()
    total_return = equity.iloc[-1] / equity.iloc[0] - 1
    return {
        "total_return": round(float(total_return) * 100, 2),
        "cagr": round(float(cagr) * 100, 2),
        "sharpe": round(float(sharpe), 3),
        "max_drawdown": round(float(max_dd) * 100, 2),
        "volatility": round(float(returns.std() * np.sqrt(252)) * 100, 2),
    }


# ---------------------------------------------------------------------------
# Strategy runners
# ---------------------------------------------------------------------------

def _run_rsi_strategy(
    close: pd.Series,
    buy_threshold: int = 30,
    sell_threshold: int = 70,
    period: int = 14,
) -> tuple[pd.Series, list[dict]]:
    """Buy when RSI < buy_threshold, sell when RSI > sell_threshold."""
    rsi_vals = calc_rsi(close, period)
    cash = 10_000.0
    shares = 0.0
    equity = []
    trades = []
    position_open = False

    for i, (date, price) in enumerate(close.items()):
        r = rsi_vals.iloc[i] if i < len(rsi_vals) else 50
        if not position_open and r < buy_threshold and cash > 0:
            shares = cash / price
            cash = 0
            position_open = True
            trades.append({"date": str(date.date()), "action": "BUY", "price": round(float(price), 2), "shares": round(shares, 4)})
        elif position_open and r > sell_threshold:
            cash = shares * price
            trades.append({"date": str(date.date()), "action": "SELL", "price": round(float(price), 2), "shares": round(shares, 4)})
            shares = 0
            position_open = False
        equity.append(cash + shares * price)

    return pd.Series(equity, index=close.index), trades


def _run_sma_crossover(
    close: pd.Series,
    short_window: int = 50,
    long_window: int = 200,
) -> tuple[pd.Series, list[dict]]:
    """Buy when short SMA crosses above long SMA, sell on cross below."""
    short = calc_sma(close, short_window)
    long_ = calc_sma(close, long_window)
    cash = 10_000.0
    shares = 0.0
    equity = []
    trades = []
    position_open = False

    for i, (date, price) in enumerate(close.items()):
        s = short.iloc[i] if i < len(short) else None
        l = long_.iloc[i] if i < len(long_) else None
        if s is not None and l is not None and not np.isnan(s) and not np.isnan(l):
            if not position_open and s > l and cash > 0:
                shares = cash / price
                cash = 0
                position_open = True
                trades.append({"date": str(date.date()), "action": "BUY", "price": round(float(price), 2), "shares": round(shares, 4)})
            elif position_open and s < l:
                cash = shares * price
                trades.append({"date": str(date.date()), "action": "SELL", "price": round(float(price), 2), "shares": round(shares, 4)})
                shares = 0
                position_open = False
        equity.append(cash + shares * price)

    return pd.Series(equity, index=close.index), trades


def _run_momentum(
    close: pd.Series,
    lookback: int = 20,
) -> tuple[pd.Series, list[dict]]:
    """Buy when price > price[lookback] (positive momentum), else hold cash."""
    cash = 10_000.0
    shares = 0.0
    equity = []
    trades = []
    position_open = False

    for i, (date, price) in enumerate(close.items()):
        if i >= lookback:
            mom = price / close.iloc[i - lookback] - 1
            if not position_open and mom > 0 and cash > 0:
                shares = cash / price
                cash = 0
                position_open = True
                trades.append({"date": str(date.date()), "action": "BUY", "price": round(float(price), 2), "shares": round(shares, 4)})
            elif position_open and mom <= 0:
                cash = shares * price
                trades.append({"date": str(date.date()), "action": "SELL", "price": round(float(price), 2), "shares": round(shares, 4)})
                shares = 0
                position_open = False
        equity.append(cash + shares * price)

    return pd.Series(equity, index=close.index), trades


def _run_mean_reversion(
    close: pd.Series,
    window: int = 20,
    entry_z: float = -1.5,
    exit_z: float = 0.0,
) -> tuple[pd.Series, list[dict]]:
    """Buy when z-score < entry_z, sell when z-score > exit_z."""
    ma = close.rolling(window).mean()
    std = close.rolling(window).std()
    cash = 10_000.0
    shares = 0.0
    equity = []
    trades = []
    position_open = False

    for i, (date, price) in enumerate(close.items()):
        m = ma.iloc[i] if i < len(ma) else np.nan
        s = std.iloc[i] if i < len(std) else np.nan
        if not np.isnan(m) and not np.isnan(s) and s != 0:
            z = (price - m) / s
            if not position_open and z < entry_z and cash > 0:
                shares = cash / price
                cash = 0
                position_open = True
                trades.append({"date": str(date.date()), "action": "BUY", "price": round(float(price), 2), "shares": round(shares, 4)})
            elif position_open and z > exit_z:
                cash = shares * price
                trades.append({"date": str(date.date()), "action": "SELL", "price": round(float(price), 2), "shares": round(shares, 4)})
                shares = 0
                position_open = False
        equity.append(cash + shares * price)

    return pd.Series(equity, index=close.index), trades


STRATEGIES = {
    "rsi": _run_rsi_strategy,
    "sma_crossover": _run_sma_crossover,
    "momentum": _run_momentum,
    "mean_reversion": _run_mean_reversion,
}


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def run_backtest(
    close: pd.Series,
    benchmark_close: pd.Series,
    strategy: str = "rsi",
    params: dict | None = None,
) -> BacktestResult:
    """
    Run a backtest of *strategy* on *close* prices, benchmarked against
    *benchmark_close* (typically SPY).
    """
    fn = STRATEGIES.get(strategy)
    if fn is None:
        raise ValueError(f"Unknown strategy: {strategy}. Choose from {list(STRATEGIES)}")
    params = params or {}
    equity, trades = fn(close, **params)

    # Benchmark: buy-and-hold
    bench_shares = 10_000.0 / benchmark_close.iloc[0]
    bench_equity = benchmark_close * bench_shares

    # Align lengths
    common_idx = equity.index.intersection(bench_equity.index)
    equity = equity.loc[common_idx]
    bench_equity = bench_equity.loc[common_idx]

    curve = [
        {
            "date": str(d.date()),
            "portfolio": round(float(equity.loc[d]), 2),
            "benchmark": round(float(bench_equity.loc[d]), 2),
        }
        for d in common_idx
    ]

    return BacktestResult(
        equity_curve=curve,
        trades=trades,
        metrics=_metrics(equity),
        benchmark_metrics=_metrics(bench_equity),
    )
