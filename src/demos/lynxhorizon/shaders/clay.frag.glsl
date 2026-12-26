#version 300 es
precision highp float;out vec4 o;
uniform vec2 C;uniform float S,F;uniform vec3 ro,R,U,W;uniform vec4 A[4];uniform vec4 P[4];uniform vec4 L;uniform vec3 hd;uniform float seed;uniform vec2 J,B;
uniform int Z; // always 0: a loop bound the compiler cannot see, so Direct3D leaves the loop rolled
// A = base position xyz, w unused; P = radius, half height, rounding, on
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+1.),f.x),f.y),f.z);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float el(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a;float l2=dot(ba,ba),rr=r1-r2,a2=l2-rr*rr,il=1./l2;vec3 pa=p-a;float y=dot(pa,ba),z=y-l2;vec3 q=pa*l2-ba*y;float x2=dot(q,q),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il-r2;if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il-r1;return(sqrt(x2*a2*il)+y*rr)*il-r1;}
vec3 hp(vec3 p){p-=vec3(0,1.5,.1);float c=cos(hd.x),s=sin(hd.x);p.xz=mat2(c,s,-s,c)*p.xz;c=cos(hd.y);s=sin(hd.y);p.yz=mat2(c,s,-s,c)*p.yz;return p+vec3(0,1.5,.1);}
float scoop(vec3 q){return rc(q,vec3(.405,2.42,.42),vec3(.515,2.80,.36),.205,.05);}
vec2 lynx(vec3 p){
 vec3 q=vec3(abs(p.x),p.yz);
 float d=el(p-vec3(0,.8,-.05),vec3(.66,.86,.62));
 d=sm(d,el(q-vec3(.47,.36,.12),vec3(.33,.38,.5)),.16);
 d=sm(d,rc(q,vec3(.23,.85,.38),vec3(.25,.17,.62),.19,.17),.1);
 d=sm(d,el(q-vec3(.25,.13,.72),vec3(.19,.14,.24)),.07);
 d=sm(d,rc(p,vec3(.45,.25,-.5),vec3(.86,.5,-.62),.17,.2),.12);
 vec3 h=hp(p);q=vec3(abs(h.x),h.yz);
 float e=el(h-vec3(0,2.02,.16),vec3(.8,.62,.62));
 e=sm(e,rc(q,vec3(.5,1.86,.14),vec3(.88,1.5,.1),.3,.06),.2);
 e=sm(e,el(q-vec3(.13,1.83,.72),vec3(.2,.165,.17)),.08);
 vec3 z=vec3(q.xy,(q.z-.16)*1.35);float ear=rc(z,vec3(.40,2.36,0),vec3(.555,2.93,0),.30,.055)/1.15;
 ear=max(ear,-scoop(q));e=sm(e,ear,.05);
 e=sm(e,rc(q,vec3(.55,2.90,.16),vec3(.60,3.12,.13),.05,.014),.05);
 d=sm(d,e,.07);vec2 r=vec2(d,1.);
 vec3 t=p-vec3(0,1.42,.1);t.y-=t.z*-.18;float co=length(vec2(length(t.xz)-.5,t.y))-.125;if(co<r.x)r=vec2(co,2.);
 float ey=el(q-vec3(.3,2.08,.73),vec3(.1,max(.13*hd.z,.018),.07));if(ey<r.x)r=vec2(ey,3.);
 float no=el(h-vec3(0,1.95,.88),vec3(.1,.07,.06));if(no<r.x)r=vec2(no,3.);
 return r;}
float slab(vec3 p,vec3 h){vec3 q=abs(p)-h+1.2;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-1.2;}
// Beyond `reach` (lynx units) a bounding sphere stands in for the lynx. Shadow and occlusion widen it
// to their own range, or the sphere's smaller distance shows up as a swirl behind the lynx.
float reach=.4;
vec2 map(vec3 p){vec2 r=vec2(1e5,0);
 if(B.x>.02){vec3 b=p/B.x;float t=slab(b-vec3(0,1.5,0),vec3(22,1.5,3.3))*B.x,f=slab(b-vec3((B.y-22.3)*.5,1.6,0),vec3((B.y+22.3)*.5,1.75,3.6))*B.x;r=vec2(t,4.);if(f<t)r=vec2(f,2.);}
 for(int i=Z;i<4;i++){if(P[i].x<.02)continue;vec3 q=p-A[i].xyz;q.y-=P[i].y;vec2 d=vec2(length(q.xz)-P[i].x+P[i].z,abs(q.y)-P[i].y+P[i].z);float e=min(max(d.x,d.y),0.)+length(max(d,0.))-P[i].z;
  if(e<r.x)r=vec2(e,10.+float(i));}
 vec3 q=(p-L.xyz)/L.w;float b=length(q-vec3(0,1.6,0))-2.;if(b>reach){if(b*L.w<r.x)r=vec2(b*L.w,1.);}else{vec2 l=lynx(q);if(l.x*L.w<r.x)r=vec2(l.x*L.w,l.y);}
 return r;}
uniform vec3 K;
float tex(vec3 p){float v=0.;for(int i=Z;i<4;i++)v+=ns(p*(i==0?2.2:i==1?11.:i==2?46.:110.))*(i==0?.5:i==1?.10:i==2?.06:.04);return v;}
// Direct3D copies map() (and with it the whole lynx) into every place that calls it, and compiling those
// copies takes many seconds. So main() calls it from one place and walks through the jobs in turn.
// A shadow ray's smallest step grows as it goes: crawling at a fixed one, rays near the lynx ran out of
// steps early and drew pale arcs in its shadow.
const int MARCH=0,NORMAL=1,SHADOW=2,OCCLUDE=3,DONE=4;
void main(){vec2 uv=(gl_FragCoord.xy+J-C)/S;vec3 rd=normalize(uv.x*R+uv.y*U+F*W);float tp=-ro.y/rd.y,t=max(0.,(75.-ro.y)/rd.y),px=1./(S*F);float m=0.,near=1e5,nt=0.,nm=0.,cov=1.;bool hit=false;
 vec3 blue=vec3(.030,.098,.70);float jt=.5+.35*h1(vec3(gl_FragCoord.xy,seed*13.));
 // the point being lit: the clay under this pixel first, then the floor (for empty pixels and soft edges)
 vec3 p=vec3(0),n=vec3(0),so=vec3(0),ap=vec3(0),an=vec3(0),hitN=vec3(0);float e=0.,sc=0.,asc=0.,spx=0.,st=0.,s=1.,a=0.,w=0.,h=0.;
 vec2 sh=vec2(1),oc=vec2(1);int job=MARCH,i=0,face=0;
 for(int step=Z;step<260;step++){
  vec3 x;vec3 k=vec3(i==0||i==3?1.:-1.,i>=2?1.:-1.,i==1||i==3?1.:-1.);
  if(job==MARCH){reach=.4;x=ro+rd*t;}
  else if(job==NORMAL){reach=.4;x=p+k*e;}
  else if(job==SHADOW){reach=max(.4,.17*st/L.w);x=so+K*st;}
  else{reach=max(.4,h/L.w);x=ap+an*h;}
  vec2 r=map(x);
  bool toShadow=false;
  if(job==MARCH){
   bool end=false;
   if(r.x<px*t*.35){hit=true;m=r.y;end=true;}
   else{float nr=r.x/(px*t);if(nr<near){near=nr;nt=t;nm=r.y;}t+=r.x*.93;i++;end=t>tp||i>=110;}
   if(end){
    if(!hit&&near<1.35){hit=true;t=nt;m=nm;cov=1.-smoothstep(.35,1.35,near);}
    i=0;
    if(hit){job=NORMAL;p=ro+rd*t;e=max(px*t*1.2,.0008);}else{face=1;toShadow=true;}
   }
  }else if(job==NORMAL){
   n+=k*r.x;i++;
   if(i==4){n=normalize(n);hitN=n;sc=m>9.?P[int(m-9.5)].x:L.w;toShadow=true;}
  }else if(job==SHADOW){
   float d=r.x;s=min(s,.5+.5*d/(.17*st));i++;
   bool end=s<0.||st>170.;
   if(!end){st+=clamp(d*jt,max(spx*2.,.035*st),14.);end=i>=64;}
   if(end){s=max(s,0.);sh[face]=s*s*(3.-2.*s);job=OCCLUDE;i=0;a=0.;w=.5;h=asc*.06;}
  }else{
   float d=min(r.x,x.y);a+=w*clamp((h-d)/h,0.,1.);w*=.72;h*=2.1;i++;
   if(i==5){oc[face]=clamp(1.-a*.62,0.,1.);if(face==0&&cov<1.){face=1;toShadow=true;}else job=DONE;}
  }
  if(toShadow){
   if(face==0){so=p+n*px*t*3.;spx=px*t;ap=p;an=n;asc=sc*(m>9.?1.:1.4);}
   else{vec3 f=ro+rd*tp;so=f+vec3(0,px*tp*2.,0);spx=px*tp;ap=f;an=vec3(0,1,0);asc=L.w*.9;}
   job=SHADOW;i=0;st=spx*3.;s=1.;
  }
  if(job==DONE)break;
 }
 vec3 c=vec3(0),cg=vec3(0);
 if(hit){vec3 n=hitN;
  vec3 q;float sc,al=1.;if(m>9.){int i=int(m-9.5);sc=P[i].x;q=(p-A[i].xyz)/sc*1.6+float(i)*7.;}else{sc=L.w;q=(p-L.xyz)/sc;}
  float g=.006;vec4 tv=vec4(0);for(int i=Z;i<4;i++)tv[i]=tex(q+g*vec3(i==1,i==2,i==3));vec3 gr=(tv.yzw-tv.x)/g;gr-=n*dot(gr,n);vec3 nn=normalize(n-gr*(m==3.?0.:.034));
  vec3 a=vec3(.040,.135,.80);if(m==2.)a=vec3(1.,.15,.035);if(m==3.)a=vec3(.004,.008,.05);if(m==1.){vec3 h=hp(q);h.x=abs(h.x);a=mix(a,vec3(.010,.022,.17),max(smoothstep(2.84,2.97,h.y),.55*smoothstep(.03,.0,scoop(h))*smoothstep(.004,.03,el(h-vec3(0,2.02,.16),vec3(.8,.62,.62)))));}if(m==4.)a=vec3(.010,.022,.17);
  float nl=dot(nn,K),wr=max(0.,(nl+.28)/1.28),sha=sh.x;float occ=oc.x;
  float up=.5+.5*nn.y;vec3 amb=mix(vec3(.12,.16,.40),vec3(.42,.46,.60),up)*occ;
  vec3 lit=vec3(1.50,1.42,1.30)*wr*mix(.0,1.,sha);
  c=a*(lit+amb);c+=blue*.10*(1.-up)*occ;
  vec3 v=-rd,hv=normalize(K+v);float nh=max(dot(nn,hv),0.);c+=vec3(.42,.55,1.)*(pow(nh,26.)*.15+pow(nh,6.)*.03)*sha*(m==3.?3.:1.);if(m==3.)c+=vec3(1)*pow(nh,260.)*1.6;
  float fr=pow(1.-max(dot(nn,v),0.),3.2);c+=vec3(.10,.22,1.)*fr*.34*(.35+.65*up)*occ;
 }if(!hit||cov<1.){float sha=sh.y,occ=oc.y;
  cg=blue*(vec3(.62,.60,.58)*mix(.06,1.,sha)+vec3(.17,.18,.21)*occ);float v=length((uv-vec2(-.1,.2))*vec2(.55,.7));cg*=mix(1.12,.50,smoothstep(.1,1.7,v));}c=hit?mix(cg,c,cov):cg;
 c=1.-exp(-c*1.32);c=pow(c,vec3(1./2.2));c+=(h1(vec3(gl_FragCoord.xy,seed))-.5)/170.;o=vec4(c,1);}
