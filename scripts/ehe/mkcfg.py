import json,sys,subprocess
L=sys.argv[1]
T=json.load(open(f'texts_{L}.json')); W=json.load(open(f'words_{L}.json'))
def ww(k): return [[w['text'],w['start'],w['end']] for w in W[k] if w.get('type','word')=='word']
def dur(p): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
C={}
for k,v in T.items():
    if k.startswith('end'): continue
    p=v['p']; mw=ww('mid_'+k)
    idx=0; items=[]
    for sp,card in v['items']:
        items.append([mw[idx][1],card]); 
        print(k,'item@',mw[idx][0],'| expect',sp.split()[0])
        idx+=len(sp.split())
    print(k,'quote@',mw[idx][0],'| expect',v['quote'][0].split()[0])
    q=[mw[idx][1],v['quote'][1],v['quote'][2]]
    full=f'{L}_mid_{k}.mp3'; d=dur('src/'+full)
    C[k]={'img':p+'.png','full':full,'a':f'{L}_{k}_a.mp4','b':f'{L}_end_{p}.mp4','title':v['title'],
          'mid':[0.125,min(mw[-1][2]+0.35,d-0.02)],'head':v['head'],'items':items,'quote':q,
          'wa':ww('hook_'+k),'wb':ww('hook_end_'+p)}
    if len(mw)!=idx+len(v['quote'][0].split()): print('  WORDCOUNT',k,len(mw),idx+len(v['quote'][0].split()))
json.dump(C,open(f'cfg_{L}.json','w'),ensure_ascii=False)
