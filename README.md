# Financial Analysis Platform

A full-stack financial analysis platform with backtesting, risk analysis, portfolio optimization, stress testing, correlations, and custom technical indicators.

## Quick Start

### 1. Backend (Python / FastAPI)

```bash
# Create virtual environment and install dependencies
python3 -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt

# Start the API server
uvicorn backend.main:app --reload --port 8000
```

### 2. Frontend (Vite)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Tools

| Tool | Description | API Endpoint |
|------|-------------|--------------|
| **Backtesting** | RSI, SMA crossover, momentum, mean-reversion strategies vs SPY | `POST /api/backtest` |
| **VaR / CVaR** | Historical & parametric Value-at-Risk at 90/95/99% confidence | `POST /api/risk` |
| **Optimization** | Max Sharpe, min volatility, risk parity + efficient frontier | `POST /api/optimize` |
| **Stress Tests** | Recession, inflation, rate shock, crash, stagflation scenarios | `POST /api/stress` |
| **Correlations** | Static & rolling correlation matrices with heatmap | `POST /api/correlations` |
| **Indicators** | SMA, EMA, MACD, Bollinger Bands, RSI overlays | `POST /api/indicators` |

## Tech Stack

- **Backend**: Python 3.11+, FastAPI, yfinance, NumPy, Pandas, SciPy
- **Frontend**: Vite, Vanilla JS, Plotly.js, Inter font
- **API**: RESTful JSON endpoints with Pydantic validation
