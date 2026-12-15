#!/usr/bin/env python3
"""SPX V5: reproduction of main daily, monthly, and regime experiments.
Historical experiments originally ran in JS on retrieved CSVs. This Python port
uses the same definitions, split dates and model settings; full remote rerun
was not possible in the offline audit environment. No live trading approval.
"""
import argparse, base64, hashlib, io, json, math, pathlib, urllib.request
import numpy as np
import pandas as pd
from numpy.lib.stride_tricks import sliding_window_view
from scipy.stats import rankdata

ROOT=pathlib.Path(__file__).resolve().parent
SOURCES={
 'sp':('posit-dev/great-tables','great_tables/data/04-sp500.csv','91587cf651a6ca523266d627b3c07af1770d0335'),
 'wg':('TeoBako/Master-Thesis','PredictorData2024_Monthly.csv','9c9d72b907193498176ea8b879957741fed8897e'),
 'vix':('datasets/finance-vix','data/vix-daily.csv','21fca047717fe055b0e01456d6e45037894ed92a')}
KEYS=['floor2','fall9.8','trend63','entry6','positive63']
PRICE=6984.58; TARGET=6300/PRICE
NAMES=['DD252','DD63','SMA200gap','SMA20gap','ROC5','ROC21','ROC63','ROC126','Vol21','Vol63','RSI14','Rebound21low','SMA200slope','VolRatio','VIX','VIXminusRealizedVariance','VIXchange21','EarningsYield','DividendYield','BookMarket','CreditSpread','TermSpread','BillRate','LongYield','InflationYoY','CreditChange3','TermChange3','BillChange6','InflationChange6','NetIssuance','VarianceLag1']
TECH=list(range(14)); VIX=list(range(17)); MACRO=list(range(17,31)); MIX=TECH+MACRO; ALL=VIX+MACRO

def load(name, data_dir):
    repo,path,sha=SOURCES[name]; file=data_dir/f'{name}.csv'
    if not file.exists():
        url=f'https://api.github.com/repos/{repo}/git/blobs/{sha}'
        req=urllib.request.Request(url,headers={'User-Agent':'SPX-V5-research','Accept':'application/vnd.github+json'})
        with urllib.request.urlopen(req,timeout=60) as f: content=base64.b64decode(json.load(f)['content'])
        file.parent.mkdir(parents=True,exist_ok=True); file.write_bytes(content)
    content=file.read_bytes(); actual=hashlib.sha1(f'blob {len(content)}\0'.encode()+content).hexdigest()
    if actual!=sha: raise ValueError(f'{file}: blob SHA {actual}, expected {sha}. Use exact data version for reproduction.')
    return pd.read_csv(io.BytesIO(content),thousands=',')

def daily_panel(sp,wg,vix):
    a=sp.iloc[:,[0,4]].copy(); a.columns=['date','close']; a=a.dropna().sort_values('date').reset_index(drop=True)
    d=a.date.astype(str).to_numpy(); p=a.close.to_numpy(float); n=len(p)
    S=pd.Series(p); r=np.r_[0,np.diff(np.log(p))]; R=pd.Series(r); diff=np.r_[0,np.diff(p)]
    gg=ll=0.; rsi=[]
    for dx in diff:
        gg=(gg*13+max(0,dx))/14; ll=(ll*13+max(0,-dx))/14; rsi.append(100-100/(1+gg/max(1e-12,ll)))
    ma200=S.rolling(200).mean(); v21=R.rolling(21).std(ddof=0)*np.sqrt(252); v63=R.rolling(63).std(ddof=0)*np.sqrt(252)
    vx=pd.Series(vix.iloc[:,4].to_numpy(float)/100,index=vix.iloc[:,0].astype(str)).reindex(d).reset_index(drop=True)
    xx=[S/S.rolling(252).max()-1,S/S.rolling(63).max()-1,S/ma200-1,S/S.rolling(20).mean()-1,*[S/S.shift(k)-1 for k in [5,21,63,126]],v21,v63,rsi,S/S.rolling(21).min()-1,ma200/ma200.shift(21)-1,v21/v63,vx,vx**2-v21**2,vx/vx.shift(21)-1]
    WG=wg.apply(pd.to_numeric,errors='coerce').to_numpy(float); lookup={str(int(row[0])):j for j,row in enumerate(WG) if np.isfinite(row[0])}
    mac=np.full((n,14),np.nan)
    for i,dt in enumerate(d):
        j=lookup.get(dt[:7].replace('-',''))
        if j is None or j<20: continue
        b,c,e=WG[j-4],WG[j-1],WG[j-7]; inf=np.prod(1+WG[j-13:j-1,11])-1; old=np.prod(1+WG[j-19:j-7,11])-1
        mac[i]=[b[3]/p[i],b[2]/p[i],b[4],c[7]-c[6],c[8]-c[5],c[5],c[8],inf,(c[7]-c[6])-(b[7]-b[6]),(c[8]-c[5])-(b[8]-b[5]),c[5]-e[5],inf-old,b[9],c[14]]
    X=np.column_stack([*xx,mac]); i=np.arange(252,n-126); i=i[d[i]>='1957-03-04'];
    mn=sliding_window_view(p,64).min(axis=1)[i]; mn6=sliding_window_view(p,127).min(axis=1)[i]; f=p[i+63]/p[i]-1; f6=p[i+126]/p[i]-1
    Y=np.column_stack([mn/p[i]>=.98,mn/p[i]<=TARGET,(f>=.05)&(p[i+21]>p[i])&(p[i+42]>p[i]),(f6>0)&(mn6/p[i]>=.95),f>0]).astype(float)
    frame=pd.DataFrame(X[i],columns=NAMES); frame.insert(0,'i',i); frame.insert(1,'date',d[i]);frame.insert(2,'end',d[i+126]);frame[KEYS]=Y;frame['draw63']=mn/p[i]-1;frame['r63']=f;frame['r126']=f6
    return frame,a,r

def xy(df,cols): return df[NAMES].to_numpy(float)[:,cols],df[KEYS].to_numpy(float)

def finite(df,cols): return df[np.isfinite(df[NAMES].to_numpy(float)[:,cols]).all(1)]

def baseline(train):
    x,y=xy(train,TECH); mean=y.mean(0); b=np.digitize(-x[:,0],[.05,.10,.20]);
    table=np.array([(y[b==k].sum(0)+100*mean)/((b==k).sum()+100) for k in range(4)])
    return lambda x:np.broadcast_to(mean,(len(x),len(KEYS))), lambda x:table[np.digitize(-x[:,0],[.05,.1,.2])]

def ridge(train,cols):
    x,y=xy(finite(train,cols),cols); mu=x.mean(0); s=np.maximum(x.std(0),1e-8); m=y.mean(0); z=(x-mu)/s
    W=np.linalg.solve(z.T@z/len(z)+np.eye(z.shape[1]),z.T@(y-m)/len(z))
    return lambda x:np.clip(m+np.clip((x[:,cols]-mu)/s,-5,5)@W,.005,.995)

def logit(train,cols):
    x,y=xy(train,cols); mu=x.mean(0); s=np.maximum(x.std(0),1e-12); m=y.mean(0); z=np.column_stack([np.ones(len(x)),np.clip((x-mu)/s,-5,5)]); W=np.zeros((z.shape[1],5)); W[0]=np.log((m+1e-6)/(1-m+1e-6)); reg=np.ones((len(W),1))*.1; reg[0]=0
    for _ in range(55):
        p=1/(1+np.exp(-np.clip(z@W,-30,30))); W-=.15*(z.T@(p-y)/len(z)+reg*W)
    return lambda x:1/(1+np.exp(-np.clip(np.column_stack([np.ones(len(x)),np.clip((x[:,cols]-mu)/s,-5,5)])@W,-30,30)))

def tree(train,cols):
    x,y=xy(train,ALL); base=y.mean(0) # ALL covers 0..30; macro common sample VIX can be NaN, unused
    thresholds={c:np.sort(x[:,c])[np.floor(np.array([.1,.25,.5,.75,.9])*len(x)).astype(int)] for c in cols}
    def build(ix,k,dep):
        n=len(ix); p=(y[ix,k].sum()+100*base[k])/(n+100); best=None
        if dep==0 or n<500:return p
        raw=y[ix,k].mean(); bs=n*raw*(1-raw)
        for c in cols:
            for q in thresholds[c]:
                mask=x[ix,c]<=q; l=ix[mask]; r=ix[~mask]
                if min(len(l),len(r))<250:continue
                a,b=y[l,k].mean(),y[r,k].mean();gain=bs-len(l)*a*(1-a)-len(r)*b*(1-b)
                if best is None or gain>best[0]:best=(gain,c,q,l,r)
        if best is None or best[0]<1:return p
        _,c,q,l,r=best;return(c,q,build(l,k,dep-1),build(r,k,dep-1))
    ts=[build(np.arange(len(x)),k,2) for k in range(5)]
    def pred(t,x):
        if not isinstance(t,tuple):return np.full(len(x),t)
        c,q,l,r=t;return np.where(x[:,c]<=q,pred(l,x),pred(r,x))
    return lambda x:np.column_stack([pred(t,x) for t in ts])

def auc(y,p):
    n=y.sum(); m=len(y)-n
    return float((rankdata(p)[y==1].sum()-n*(n+1)/2)/(n*m)) if n and m else None

def metrics(y,p):return {'n':len(y),'rate':float(y.mean()),'brier':float(np.mean((y-p)**2)),'auc':auc(y,p)}

def blockskill(d,y,p,b):
    # JS LCG to reproduce the block draw order exactly.
    v=(y-b)**2-(y-p)**2; years=np.array([int(t[:4]) for t in d]); ids=(years-2010)//2; groups=[(v[ids==k].sum(),(ids==k).sum()) for k in sorted(set(ids))]; vals=[];seed=20261215
    for _ in range(4000):
        s=n=0
        for _ in groups:
            seed=(1664525*seed+1013904223)&0xffffffff; j=int(seed/2**32*len(groups)); a,z=groups[j];s+=a;n+=z
        vals.append(s/n)
    obs=sum(x[0] for x in groups); signs=[sum((1 if mask>>j&1 else -1)*x[0] for j,x in enumerate(groups)) for mask in range(2**len(groups))];vsort=sorted(vals)
    return {'blocks':len(groups),'delta':obs/len(y),'ci':[vsort[int(.025*len(vals))],vsort[int(.975*len(vals))]],'p':sum(abs(s)>=abs(obs)-1e-10 for s in signs)/len(signs)}

def run_static(df):
    data=finite(df[df.date<='2024-12-31'],MIX); names=['hist','state','technical','macro','mixed','tree','ensemble']; results=[]; pred_frames=[]
    for cutoff,stop in [('2000-01-01','2010-01-01'),('2010-01-01','2025-01-01')]:
        train=data[data.end<cutoff]; test=data[(data.date>=cutoff)&(data.date<stop)&((data.end<stop) if stop=='2010-01-01' else True)].copy();x=test[NAMES].to_numpy(float); h,b=baseline(train); funcs=[logit(train,c) for c in [TECH,MACRO,MIX]]+[tree(train,MIX)]; p=[f(x) for f in funcs]; preds=[h(x),b(x),*p,np.mean(p,0)]; pred_frames.append((test,preds)); results.append({'train':len(train),'test':len(test),'corr':int((test.DD252<=-.05).sum())})
    return summarize(pred_frames,names,results)

def summarize(pred_frames,names,counts):
    tables={}; selections=[]
    for split,(d,pred) in zip(['dev','test'],pred_frames):
        b=d.DD252.to_numpy()<=-.05;y=d[KEYS].to_numpy(float)[b];tables[split]={n:[metrics(y[:,k],p[b,k]) for k in range(5)] for n,p in zip(names,pred)}
    d,p=pred_frames[1];b=d.DD252.to_numpy()<=-.05;y=d[KEYS].to_numpy(float)[b]
    for k,key in enumerate(KEYS):
        j=min(range(len(names)),key=lambda i:tables['dev'][names[i]][k]['brier']);bi=min(range(min(3,len(names))) if 'recentState' in names else range(2),key=lambda i:tables['dev'][names[i]][k]['brier']);selections.append({'key':key,'model':names[j],'benchmark':names[bi],'test':tables['test'][names[j]][k],'skill':blockskill(d.date.to_numpy()[b],y[:,k],p[j][b,k],p[bi][b,k])})
    return {'counts':counts,'metrics':tables,'chosen_including_baselines':selections}

def run_dynamic(df):
    names=['hist','state','recentState','technical','technical10y','vix','vix10y','macro','mixed','all','combination','shrunken']; preds=[];frames=[]; counts=[]
    for yr in range(2000,2025):
        cutoff=f'{yr}-01-01'; train=df[df.end<cutoff]; recent=train[train.end>=f'{yr-10}-01-01']; test=finite(df[(df.date>=cutoff)&(df.date<f'{yr+1}-01-01')],ALL).copy()
        if not len(test):continue
        x=test[NAMES].to_numpy(float);h,b=baseline(train);_,recent_b=baseline(recent); p=[ridge(t,c)(x) for t,c in [(train,TECH),(recent,TECH),(train,VIX),(recent,VIX),(train,MACRO),(train,MIX),(train,ALL)]];co=np.mean(p,0);pred=[h(x),b(x),recent_b(x),*p,co,(co+b(x))/2];preds.append(pred);frames.append(test);counts.append((yr,len(train),len(test)))
    d=pd.concat(frames,ignore_index=True);p=[np.concatenate([z[k] for z in preds]) for k in range(len(names))]; masks=[d.date<'2010-01-01',d.date>='2010-01-01']; pf=[(d[m].copy(),[z[m.to_numpy()] for z in p]) for m in masks];return summarize(pf,names,counts),d,p

def quant(a,q):return np.sort(a)[max(0,int(np.ceil(q*len(a)))-1)]

def cohort(df,spaced=False,block=5):
    t=df[(df.DD252<=-.1)&(df.DD252>=-.15)].copy()
    if spaced:
        ids=[];last=-10**9
        for i,j in enumerate(t.i):
            if j-last>=63:ids.append(i);last=j
        t=t.iloc[ids]
    targets=np.array([6910.39,6844.8884,6700,6500,6300,6100,5900]);draw=t.draw63.to_numpy(); ev=np.column_stack([t[KEYS].to_numpy(),draw[:,None]<=targets[None,:]/PRICE-1]);years=t.date.str[:4].astype(int).to_numpy()//block; blocks=[(ev[years==k].sum(0),(years==k).sum()) for k in sorted(set(years))]; seed=20261215; boot=[]
    for _ in range(4000):
        z=np.zeros(ev.shape[1]);n=0
        for _ in blocks:
            seed=(1664525*seed+1013904223)&0xffffffff;j=int(seed/2**32*len(blocks));a,b=blocks[j];z+=a;n+=b
        boot.append(z/n)
    B=np.sort(np.array(boot),axis=0); ci=np.stack([B[int(np.ceil(.025*len(B)))-1],B[int(np.ceil(.975*len(B)))-1]],axis=1);return {'n':len(t),'blocks':len(blocks),'names':KEYS+targets.tolist(),'hits':ev.sum(0).tolist(),'p':ev.mean(0).tolist(),'ci':ci.tolist(),'drawQ':[float(quant(draw,q)) for q in [.05,.1,.25,.5,.75,.9,.95]],'r63Q':[float(quant(t.r63.to_numpy(),q)) for q in [.05,.1,.25,.5,.75,.9,.95]]}

def monthly(wg):
    g=wg.apply(pd.to_numeric,errors='coerce').to_numpy(float);data=[]
    for j in range(20,len(g)-3):
        a,b,c,e=g[j],g[j-4],g[j-1],g[j-7];date=str(int(a[0]));
        if date<'192701':continue
        past=g[j-11:j+1];ret=lambda rows,k:np.prod(1+rows[:,k])-1;stock=ret(g[j+1:j+4],16);cash=ret(g[j+1:j+4],10);dd=a[1]/past[:,1].max()-1;inf=ret(g[j-13:j-1],11);old=ret(g[j-19:j-7],11)
        x=[dd,a[1]/past[2:,1].mean()-1,a[1]/g[j-3,1]-1,a[1]/g[j-6,1]-1,ret(past,16),past[:,16].std()*np.sqrt(12),b[3]/a[1],b[2]/a[1],b[4],c[7]-c[6],c[8]-c[5],c[5],c[8],inf,(c[7]-c[6])-(b[7]-b[6]),(c[8]-c[5])-(b[8]-b[5]),c[5]-e[5],inf-old,b[9],c[14],c[13]-c[12]]
        if np.isfinite(x).all() and np.isfinite([stock,cash]).all():data.append((j,date,np.array(x),stock,cash,stock-cash,dd))
    j=np.array([z[0] for z in data]);dates=np.array([z[1] for z in data]);X=np.array([z[2] for z in data]);stock=np.array([z[3] for z in data]);cash=np.array([z[4] for z in data]);y=stock-cash;dd=X[:,0];out=[]
    for t in np.where(dates>='196001')[0]:
        ix=j+3<=j[t];ids=np.where(ix)[0];m=y[ix].mean();
        if len(ids)<180:continue
        def f(cols,lam=1):
            x=X[ix][:,cols];mu=x.mean(0);s=np.maximum(x.std(0),1e-12);z=np.clip((x-mu)/s,-5,5);w=np.linalg.solve(z.T@z/len(z)+lam*np.eye(len(cols)),z.T@(y[ix]-m)/len(z));return m+np.clip((X[t,cols]-mu)/s,-5,5)@w
        te,ma,mi=f(list(range(6))),f(list(range(6,21))),f(list(range(21)));uni=np.mean([f([k],.1) for k in range(21)]);recent=y[ids[-120:]].mean();state=ix&((dd<=-.1)==(dd[t]<=-.1));cond=(y[state].sum()+60*m)/(state.sum()+60);out.append((t,[m,te,ma,mi,uni,.5*m+.5*np.mean([te,ma,mi,uni]),recent,cond]))
    ix=np.array([t for t,_ in out]);p=np.array([z for _,z in out]);names=['hist','tech','macro','mixed','univariate-average','shrink-combination','recent-hist','state-hist'];masks=[dates[ix]<'200501',dates[ix]>='200501'];res={}
    for label,b in zip(['dev','test'],masks):
        yy=y[ix[b]];pp=p[b];err=np.mean((yy[:,None]-pp)**2,axis=0);res[label]={n:float(1-err[k]/err[0]) for k,n in enumerate(names)}
    k=max(range(1,len(names)),key=lambda k:res['dev'][names[k]]);strategies=[]
    for offset in range(3):
        b=masks[1]&np.array([int(t[-2:])%3==offset for t in dates[ix]]);t=ix[b];w=(p[b,k]>0).astype(float);turn=np.abs(np.diff(np.r_[1,w]));rr=w*stock[t]+(1-w)*cash[t]-.001*turn;strategies.append({'offset':offset,'n':len(t),'annual':float(np.prod(1+rr)**(4/len(t))-1),'buyhold':float(np.prod(1+stock[t])**(4/len(t))-1),'stockWeight':float(w.mean()),'switches':float(turn.sum())})
    return {'data':len(data),'predictions':len(ix),'r2':res,'chosen':names[k],'strategies':strategies}

# Baum-Welch with scaled filter; fit once at each chronological cutoff. This is
# the simple Gaussian HMM tested here, not the TVTP-PCA paper's full architecture.
def forward(r,pi,A,mu,var):
    E=np.maximum(1e-100,np.exp(-.5*(r[:,None]-mu)**2/var)/np.sqrt(2*np.pi*var));F=np.zeros_like(E);C=np.zeros(len(r))
    for t in range(len(r)):
        F[t]=(pi if t==0 else F[t-1]@A)*E[t];C[t]=F[t].sum();F[t]/=C[t]
    return F,C,E

def fit_hmm(r,K):
    pi=np.full(K,1/K);A=np.full((K,K),.04/(K-1));np.fill_diagonal(A,.96);mu=np.full(K,r.mean());var=(r.std()*(.55+1.6*np.arange(K)/(K-1)))**2
    for _ in range(55):
        F,C,E=forward(r,pi,A,mu,var);B=np.ones_like(F)
        for t in range(len(r)-2,-1,-1):B[t]=A@(E[t+1]*B[t+1])/C[t+1]
        G=F*B;G/=G.sum(1,keepdims=True);pi=G[0];cnt=G.sum(0);mu=G.T@r/cnt;var=np.maximum(1e-8,G.T@(r*r)/cnt-mu*mu);tr=A*((F[:-1].T)@((E[1:]*B[1:])/C[1:,None]));A=(tr+1e-4)/(tr.sum(1,keepdims=True)+K*1e-4)
    o=np.argsort(var);return pi[o],A[o][:,o],mu[o],var[o]

def regime(df,a,r):
    d=a.date.astype(str).to_numpy();results={}; PRED={}
    for K in [2,3]:
        pf=[]; final={}
        for cutoff,stop in [('2000-01-01','2010-01-01'),('2010-01-01','2026-01-01'),('2026-01-01','2027-01-01')]:
            cut=np.searchsorted(d,cutoff); pi,A,mu,var=fit_hmm(r[1:cut],K);F,_,_=forward(r[1:],pi,A,mu,var);train=df[df.end<cutoff];test=df[(df.date>=cutoff)&(df.date<stop)&((df.end<stop) if stop=='2010-01-01' else True)].copy();x,y=xy(train,TECH);m=y.mean(0);b=np.digitize(-x[:,0],[.05,.1,.2]);state=np.array([(y[b==z].sum(0)+100*m)/((b==z).sum()+100) for z in range(4)]);w=F[train.i.to_numpy(int)-1];risk=np.array([((w[b==z].T@y[b==z])+100*state[z])/(w[b==z].sum(0)[:,None]+100) for z in range(4)]);uncond=(w.T@y+100*m)/(w.sum(0)[:,None]+100)
            if cutoff=='2026-01-01':final={'pi':pi.tolist(),'A':A.tolist(),'mu':mu.tolist(),'var':var.tolist(),'posterior':F[-1].tolist(),'lastPrice':float(a.close.iloc[-1]),'risk':risk.tolist(),'uncond':uncond.tolist()};continue
            tx=test[NAMES].to_numpy(float);tb=np.digitize(-tx[:,0],[.05,.1,.2]);tw=F[test.i.to_numpy(int)-1];preds=[np.broadcast_to(m,(len(test),5)),state[tb],np.einsum('nk,nkj->nj',tw,risk[tb]),tw@uncond];pf.append((test,preds))
        results[str(K)]={'backtest':summarize(pf,['hist','state','hmm','regimeOnly'],[]),'final':final}
    return results

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--data-dir',type=pathlib.Path,default=ROOT/'data');ap.add_argument('--out',type=pathlib.Path,default=ROOT/'reproduccion');ap.add_argument('--skip-hmm',action='store_true');args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    sp,wg,vix=[load(k,args.data_dir) for k in ['sp','wg','vix']];df,a,r=daily_panel(sp,wg,vix);static=run_static(df);dynamic,d,p=run_dynamic(df);result={'n':len(df),'static':static,'dynamic':dynamic,'cohort':cohort(df),'cohort_spaced':cohort(df,True),'monthly':monthly(wg)}
    if not args.skip_hmm:result['hmm']=regime(df,a,r)
    (args.out/'resultados.json').write_text(json.dumps(result,indent=2,ensure_ascii=False));d[['date','end','DD252',*KEYS]].to_csv(args.out/'fechas_evaluadas.csv',index=False); print('Wrote',args.out/'resultados.json')

if __name__=='__main__':main()