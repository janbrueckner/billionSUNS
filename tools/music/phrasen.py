"""billionSUNS – misst, welche Töne die Phrasen der „Cello Moods“ spielen.

  cd <render>/mac/wav/phrasen && python3 phrasen.py vc_awe vc_mel vc_wist [weitere Zustände]

Erwartet <zustand>_0|1|2.wav (tasten_0|1|2.mid, Tasten 42–80, je 14 s) und schreibt phrasen.json.
Weiße Tasten halten meist einen Ton, schwarze Tasten spielen kleine Melodien in Fis-Dur-Pentatonik (= es-Moll):
−1 Halbton → d-Moll, +1 → G-Dur, −3 → c-Moll/Es-Dur.
"""
import soundfile as sf,numpy as np,sys,json
from multiprocessing import Pool
N='C C# D Eb E F F# G Ab A Bb B'.split(); nm=lambda r:f'{N[r%12]}{r//12-1}'
def f0(x,sr):
    x=x-x.mean();n=2*len(x);r=np.fft.irfft(np.abs(np.fft.rfft(x*np.hanning(len(x)),n))**2)[:len(x)]
    a,b=int(sr/1100),int(sr/55);q=r[a:b]/(r[0]+1e-12);m=q.max();i=a+int(np.argmax(q>m*.9))
    while i+1<b and r[i+1]>r[i]: i+=1
    return sr/i,m
def eins(a):
    z,t=a;x,sr=sf.read(f'{z}_{t}.wav',always_2d=True);m=x.mean(1);o=[]
    for i,k in enumerate(range(42+13*t,55+13*t)):
        s=1+i*14;tr=[];lv=[]
        for j in np.arange(0,13.5,.25):
            q=m[int((s+j)*sr):int((s+j+.2)*sr)]
            if len(q)<100: break
            l=20*np.log10(np.sqrt((q**2).mean())+1e-9);lv.append(round(l,1))
            tr.append(None if l<-50 else round(69+12*np.log2(f0(q,sr)[0]/440)))
        o.append((z,k,tr,lv))
    return o
if __name__=='__main__':
    zs=sys.argv[1:]
    with Pool(8) as p: r=sum(p.map(eins,[(z,t) for z in zs for t in(0,1,2)]),[])
    aus=[]
    for z,k,tr,lv in r:
        # Laufform; Oktavfehler zählen als gleicher Ton
        seg=[]
        for j,v in enumerate(tr):
            if v is None: continue
            if seg and (v-seg[-1][0])%12==0: seg[-1][2]=j*.25+.25
            elif seg and j+1<len(tr) and tr[j+1] is not None and (tr[j+1]-seg[-1][0])%12==0: continue
            else: seg.append([v,j*.25,j*.25+.25])
        seg=[s for s in seg if s[2]-s[1]>=.5]
        aus.append(dict(z=z,k=k,seg=seg,max=max(lv)))
        print(z,k,nm(k),'|',' '.join(f'{nm(a)}:{b:.1f}-{c:.1f}' for a,b,c in seg),'| max',max(lv))
    alt=json.load(open('phrasen.json')) if __import__('os').path.exists('phrasen.json') else []
    json.dump([q for q in alt if q['z'] not in zs]+aus,open('phrasen.json','w'))
