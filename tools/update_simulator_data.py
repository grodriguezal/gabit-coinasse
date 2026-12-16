"""Refresh the educational simulator: ETFIQ TRI and Coin Metrics PriceUSD (CC BY-NC 4.0)."""
import gzip, json, math
from pathlib import Path
from subprocess import check_output
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from urllib.parse import urlencode, urlsplit

tickers = "SPY URTH QQQ EEM VGK GLD".split()

def read(ticker):
    d = json.loads(check_output(["curl","-fsSL","--retry","2","--max-time","25",f"https://etfiq.com/data/series/{ticker.lower()}.json"]))
    assert d['ticker'] == ticker and 'tri' in d['cite']['etfiq_fields']
    dates, tri = d['dates'], d['tri']
    assert len(dates) == len(tri) == d['count'] and len(dates) > 100
    assert dates == sorted(set(dates))
    assert all(isinstance(x, (float, int)) and math.isfinite(x) and x > 0 for x in tri)
    return ticker, dict(asOf=d['asOf'], dates=dates, tri=tri)

def spot(ticker):
    endpoint = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics'
    query = {'assets':ticker.lower(),'metrics':'PriceUSD','frequency':'1d','start_time':'2015-01-01','page_size':5000}
    url=endpoint+'?'+urlencode(query)
    rows={}
    while url:
        p=urlsplit(url)
        assert p.scheme=='https' and p.hostname=='community-api.coinmetrics.io' and p.path=='/v4/timeseries/asset-metrics'
        payload=json.loads(check_output(['curl','-fsSL','--retry','2','--max-time','25',url]))
        for row in payload['data']:
            assert row['asset']==ticker.lower()
            if row.get('PriceUSD'):
                v=float(row['PriceUSD'])
                if math.isfinite(v) and v>0: rows[row['time'][:10]]=v
        url=payload.get('next_page_url')
    dates=sorted(rows)
    assert dates[0]<'2016-01-01' and len(dates)>3652
    assert (date.fromisoformat(dates[-1])-date.fromisoformat(dates[0])).days + 1 == len(dates)
    base=rows[dates[0]]
    return ticker,dict(asOf=dates[-1],dates=dates,tri=[round(rows[d]/base*100,7) for d in dates])

if __name__ == '__main__':
    with ThreadPoolExecutor() as pool:
        out = dict(pool.map(read, tickers))
        out.update(pool.map(spot, ('BTC', 'ETH')))
    end = date.fromisoformat(min(s['dates'][-1] for s in out.values()))
    try:
        decade_start = end.replace(year=end.year-10)
    except ValueError:
        decade_start = end.replace(year=end.year-10, day=28)
    assert all(date.fromisoformat(s['dates'][0]) <= decade_start for s in out.values())
    dest = Path(__file__).resolve().parents[1] / 'simulador' / 'datos'
    dest.mkdir(exist_ok=True)
    for ticker, series in out.items():
        payload = json.dumps(series, separators=(',', ':')).encode()
        (dest / f'{ticker.lower()}.json.gz').write_bytes(gzip.compress(payload, mtime=0))
