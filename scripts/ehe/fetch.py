# usage: python3 fetch.py <statusfile> <lang>
import json,sys,re,subprocess,os
F,L=sys.argv[1],sys.argv[2]
ids=json.load(open(f'ids_{L}.json'))
m={}
for k,v in ids['speech'].items(): m[v[0]]=('hook_'+k,'mp3')
for k,v in ids['mid'].items(): m[v]=('mid_'+k,'mp3')
for k,v in ids['lipsync'].items(): m[v]=((k if k.startswith('end') else k+'_a'),'mp4')
d=json.load(open(F))
wf=f'words_{L}.json'; W=json.load(open(wf)) if os.path.exists(wf) else {}
def find(o):
    if isinstance(o,dict):
        if 'fallback_download_url' in o: return o['fallback_download_url']
        for v in o.values():
            r=find(v)
            if r: return r
    if isinstance(o,list):
        for v in o:
            r=find(v)
            if r: return r
FB={}
for gl in d.get('generation_links',[]):
    import re as _r
    mm=_r.search(r'content_generation/[^/]+/([^/]+)/',gl.get('fallback_download_url',''))
    if mm: FB[mm.group(1)]=gl['fallback_download_url']
for g in d['media']:
    u=FB.get(g['generation_id'])
    s=re.search(r'content_generation/([^/]+)/',g['url']).group(1)
    if s not in m: print('unknown',s); continue
    name,ext=m[s]; out=f'src/{L}_{name}.{ext}'
    if not os.path.exists(out) or os.path.getsize(out)<1000:
        r=subprocess.run(['curl','-sSL','-o',out,u])
        if r.returncode: print('FAIL',out); continue
    if ext=='mp3' and g.get('words'): W[name]=g['words']
    print('ok',out,os.path.getsize(out))
json.dump(W,open(wf,'w'),ensure_ascii=False)
