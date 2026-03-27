"""
FastAPI REST routers for every analysis tool.
"""

from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend import data as data_mod
from backend import backtesting as bt_mod
from backend import risk as risk_mod
from backend import optimizer as opt_mod
from backend import stress as stress_mod
from backend import correlations as corr_mod
from backend import indicators as ind_mod

router = APIRouter(prefix="/api")


# ── Request / response models ──────────────────────────────────────────────

class PricesRequest(BaseModel):
    tickers: list[str]
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class BacktestRequest(BaseModel):
    ticker: str
    strategy: str = "rsi"
    params: dict = Field(default_factory=dict)
    benchmark: str = "SPY"
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class RiskRequest(BaseModel):
    tickers: list[str]
    weights: list[float] | None = None
    confidence: float = 0.95
    window: int | None = None
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class OptimizeRequest(BaseModel):
    tickers: list[str]
    method: str = "max_sharpe"
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class StressRequest(BaseModel):
    tickers: list[str]
    weights: list[float] | None = None
    scenario: str = "recession"
    custom_shock: float | None = None
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class CorrelationsRequest(BaseModel):
    tickers: list[str]
    window: int | None = None
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())

class IndicatorsRequest(BaseModel):
    ticker: str
    indicators: list[str] = Field(default_factory=lambda: ["sma", "rsi"])
    params: dict = Field(default_factory=dict)
    start: str = Field(default_factory=lambda: (date.today() - timedelta(days=365*2)).isoformat())
    end: str = Field(default_factory=lambda: date.today().isoformat())


# ── Endpoints ──────────────────────────────────────────────────────────────

@router.post("/prices")
async def get_prices(req: PricesRequest):
    try:
        df = data_mod.download_prices(req.tickers, req.start, req.end)
        records = []
        for d, row in df.iterrows():
            rec = {"date": str(d.date())}
            for col in df.columns:
                rec[col] = round(float(row[col]), 4) if not __import__("numpy").isnan(row[col]) else None
            records.append(rec)
        return {"tickers": req.tickers, "data": records}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/backtest")
async def backtest(req: BacktestRequest):
    try:
        prices = data_mod.download_prices([req.ticker], req.start, req.end)
        bench_prices = data_mod.download_prices([req.benchmark], req.start, req.end)
        close = prices[req.ticker]
        bench_close = bench_prices[req.benchmark]
        result = bt_mod.run_backtest(close, bench_close, req.strategy, req.params)
        return {
            "ticker": req.ticker,
            "strategy": req.strategy,
            "benchmark": req.benchmark,
            "equity_curve": result.equity_curve,
            "trades": result.trades,
            "metrics": result.metrics,
            "benchmark_metrics": result.benchmark_metrics,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/risk")
async def risk(req: RiskRequest):
    try:
        prices = data_mod.download_prices(req.tickers, req.start, req.end)
        result = risk_mod.compute_risk(prices, req.weights, req.confidence, req.window)
        return {"tickers": req.tickers, **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/optimize")
async def optimize(req: OptimizeRequest):
    try:
        prices = data_mod.download_prices(req.tickers, req.start, req.end)
        result = opt_mod.optimize_portfolio(prices, req.method)
        return {"tickers": req.tickers, **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/stress")
async def stress(req: StressRequest):
    try:
        prices = data_mod.download_prices(req.tickers, req.start, req.end)
        result = stress_mod.stress_test(prices, req.weights, req.scenario, req.custom_shock)
        return {"tickers": req.tickers, **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/correlations")
async def correlations(req: CorrelationsRequest):
    try:
        prices = data_mod.download_prices(req.tickers, req.start, req.end)
        result = corr_mod.compute_correlations(prices, req.window)
        return {"tickers": req.tickers, **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/indicators")
async def indicators(req: IndicatorsRequest):
    try:
        ohlcv = data_mod.download_ohlcv(req.ticker, req.start, req.end)
        close = ohlcv["Close"]
        result = ind_mod.compute_indicators(close, req.indicators, req.params)
        # Also return the price data for overlay charting
        price_data = [
            {"date": d.strftime("%Y-%m-%d"), "value": round(float(v), 4)}
            for d, v in zip(close.index, close.values)
        ]
        return {
            "ticker": req.ticker,
            "prices": price_data,
            "indicators": result,
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
