"""Refresh the simulator snapshot. Only ETFIQ's redistributable TRI is persisted."""
import gzip, json, math
from pathlib import Path
from subprocess import check_output
from concurrent.futures import ThreadPoolExecutor

tickers = "SPY URTH QQQ EEM VGK GLD IBIT ETHA".split()

def read(ticker):
    d = json.loads(check_output(["curl","-fsSL","--retry","2","--max-time","25",f"https://etfiq.com/data/series/{ticker.lower()}.json"]))
    assert d['ticker'] == ticker and 'tri' in d['cite']['etfiq_fields']
    dates, tri = d['dates'], d['tri']
    assert len(dates) == len(tri) == d['count'] and len(dates) > 100
    assert dates == sorted(set(dates))
    assert all(isinstance(x, (float, int)) and math.isfinite(x) and x > 0 for x in tri)
    return ticker, dict(asOf=d['asOf'], dates=dates, tri=tri)

if __name__ == '__main__':
    with ThreadPoolExecutor() as pool:
        out = dict(pool.map(read, tickers))
    dest = Path(__file__).resolve().parents[1] / 'simulador' / 'datos'
    dest.mkdir(exist_ok=True)
    for ticker, series in out.items():
        payload = json.dumps(series, separators=(',', ':')).encode()
        (dest / f'{ticker.lower()}.json.gz').write_bytes(gzip.compress(payload, mtime=0))
