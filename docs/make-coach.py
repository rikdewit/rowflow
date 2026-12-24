# Makes the calls of the coach: a person with a bit of chicken in the voice. A person clucks (Flite, voice rms), the pitch is replaced by that of
# an excited hen (WORLD), and a squawk built from scratch follows exactly the same pitch, so the two become one animal.
# Needs flite, numpy and pyworld. python make-coach.py <mp3>; needs ffmpeg too. It prints LINES for sound.js
import numpy as np,pyworld as pw,wave,json,subprocess,sys,tempfile,os
R=22050;rng=np.random.default_rng(7);tmp=tempfile.mkdtemp()
# text, pitch in Hz of the calls, how much chicken (0 to 1)
L={'up1':("yah hey hup bogga gah!",300,.17),'up2':("hey hey hobba yah!",315,.15),'up3':("wah hup hup gah hey!",310,.17),
'down1':("oy oy oy hubba hup gah!",330,.2),'down2':("nah nah nah gah hup!",325,.17),'down3':("oh oh oh hobba yah!",315,.17),
'ten':("hup hup hup hup gah hey!",315,.17),'n2':("yah hup!",305,.15),'n3':("hey hah!",315,.17),'n4':("hup hey!",310,.15),'n5':("hobba hup!",325,.17),'n6':("hey gah!",315,.17),
'n7':("yah hah!",330,.17),'n8':("hup hoy!",335,.17),'n9':("hey hey hup!",345,.17),'last':("hup hup hobba yaah!",345,.2)}
def squawk(f0,F,rough):
    n=len(f0);ph=2*np.pi*np.cumsum(f0)/R
    env=lambda h:.03+sum(g/(1+((h-a)/(a*.13+60))**2) for a,g in zip(F,(1,.8,.35)))
    y=sum(np.sin(k*ph+k*k*.7)*env(k*f0)/k**.35*(k*f0<9000) for k in range(1,20))
    y+=rough*sum(np.sin((k+.5)*ph+k)*env((k+.5)*f0)/(k+1)**.35 for k in range(14))
    return y+.12*np.convolve(rng.normal(0,1,n),np.hanning(7)/3,'same')
def make(text,high,hen):
    f=os.path.join(tmp,'a.wav');subprocess.run(['flite','-voice','rms','--setf','duration_stretch=1.0','-t',text,'-o',f],check=True)
    w=wave.open(f);q=w.getframerate();x=np.frombuffer(w.readframes(1<<30),np.int16)/32768.
    f0,tt=pw.harvest(x,q,f0_floor=60,f0_ceil=300);sp=pw.cheaptrick(x,f0,tt,q);ap=pw.d4c(x,f0,tt,q)
    loud=np.sqrt(sp.sum(1));ok=np.where(loud>.02*loud.max())[0]
    pick=np.arange(ok[0],ok[-1],1.45).astype(int);f0,sp,ap=f0[pick],sp[pick],ap[pick]                     # a lot faster
    v=f0>0;runs=[];i=0
    while i<len(v):
        j=i
        while j<len(v) and v[j]:j+=1
        if j-i>4:
            # cut long stretches of voice into calls of about 0.13 s; the last call may be longer
            last=not v[j:].any() or j>len(v)-14;hang=min(j-i,60 if j-i>90 else 36) if last else 0;n=j-i-hang;m=round(n/27)
            if m==0:hang,n=(j-i,0) if last else (0,j-i);m=0 if last else 1
            runs+=[(i+n*a//m,i+n*(a+1)//m) for a in range(m)]
            if hang:runs.append((i+n,j))
        i=max(j,i+1)
    g=np.zeros(len(v));lvl=np.ones(len(v))
    for r,(a,b) in enumerate(runs):
        c=np.linspace(0,1,b-a);end=r==len(runs)-1
        # clucks jump up and drop; the last one leaps nearly an octave, hangs and falls over
        g[a:b]=high*(1+.05*r)*((.95+1.0*np.sin(np.pi*c**.55)**.8) if end else (.85+.6*np.sin(np.pi*c**.6)))
        lvl[a:b]=np.minimum(1,np.minimum(c,1-c)*6+.15)*(1.15 if end else 1)
    n=sp.shape[1];bins=np.arange(n)/1.1;sp=np.array([np.interp(bins,np.arange(n),s) for s in sp])
    y=pw.synthesize(g,sp.copy(order='C'),ap.copy(order='C'),q);t=np.arange(int(len(y)*R/q))/R
    y=np.interp(t,np.arange(len(y))/q,y);at=t/.005;k=np.arange(len(g));y/=np.abs(y).max()
    y*=np.interp(at,k,lvl);z=np.zeros(len(y))
    for r,(a,b) in enumerate(runs):
        s,e=int(a*.005*R),min(len(y),int(b*.005*R));end=r==len(runs)-1;f=np.interp(np.arange(s,e)/R/.005,k[a:b],g[a:b]);nn=e-s
        f=f*(1+np.interp(np.arange(nn),np.arange(0,nn+130,130),rng.normal(0,.02,len(np.arange(0,nn+130,130)))))
        h=squawk(f,(1250,2700,4300) if end else (900,1900,3600),.35 if end else .15)
        c=np.linspace(0,1,nn);h*=np.minimum(1,c*14)*np.minimum(1,(1-c)*4);h*=1-.35*(.5+.5*np.sin(2*np.pi*70*np.arange(nn)/R))
        z[s:e]+=h/np.abs(h).max()
    lev=lambda u:np.sqrt((u**2).mean());y=(1-hen)*y/lev(y)+hen*z/lev(z);y=np.tanh(1.3*y/np.abs(y).max()*1.6)
    # the megaphone: only the middle tones get in, the amplifier is far too loud and clips, the horn rings, and only the middle comes out
    def horn(y,low,high,rings=()):
        X=np.fft.rfft(y);h=np.maximum(np.fft.rfftfreq(len(y),1/R),1);g=1/(1+(low/h)**6)**.5/(1+(h/high)**8)**.5
        for f,a in rings:g=g*(1+a/(1+((h-f)/(f*.09))**2))
        return np.fft.irfft(X*g,len(y))
    y=horn(y,480,4200);y/=lev(y);y=np.clip(2.6*y+.35,-1,1)+.3*np.sign(y)*(np.abs(y)>.25);y=horn(y,560,3600,((1050,1.6),(1900,2.2),(2900,1.5)))
    e=int(.09*R);o=np.concatenate([y,np.zeros(e)]);o[e:]+=.2*y;return o*.9/np.abs(o).max(),g[g>0],len(runs)
t=.1;m={};out=[np.zeros(int(.1*R))]
for k,a in L.items():
    y,g,r=make(*a);d=len(y)/R;m[k]=[round(t,3),round(d,3)];out+=[y,np.zeros(int(.15*R))];t+=d+.15
    print(k,f'{d:.2f}s {r} calls {g.min():.0f}-{g.max():.0f} Hz',file=sys.stderr)
x=np.concatenate(out);f=os.path.join(tmp,'b.wav');w=wave.open(f,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32000).astype(np.int16).tobytes());w.close()
subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-b:a','64k','-map_metadata','-1',sys.argv[1]],check=True)
print('const LINES = {'+', '.join(f'{k}: [{a}, {d}]' for k,(a,d) in m.items())+'};')
