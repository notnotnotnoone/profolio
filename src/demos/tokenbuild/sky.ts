const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
/** r: size in px. n: how far the night has gone (0..1). s: seconds, for the twinkling and the clouds. */
const FRAGMENT = `precision highp float;uniform vec2 r;uniform float n,s;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float a=.5,o=0.;for(int i=0;i<5;i++){o+=a*v(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return o;}
void main(){
  vec2 u=gl_FragCoord.xy/r;vec2 q=(gl_FragCoord.xy-vec2(.5*r.x,0.))/r.x;
  float d=smoothstep(.55,1.,n);           // how much day there is
  float g=smoothstep(.42,.72,n)*(1.-smoothstep(.86,1.05,n)*.55); // the glow before sunrise
  vec3 top=mix(vec3(.022,.034,.115),vec3(.20,.47,.86),d);
  vec3 low=mix(vec3(.075,.10,.30),vec3(.98,.80,.62),d);
  low=mix(low,vec3(1.,.42,.26),g*.85);
  vec3 col=mix(low,top,smoothstep(.12,.95,u.y+.10*(1.-g)));
  // stars
  vec2 k=gl_FragCoord.xy/r.x*95.;vec2 id=floor(k);float st=h(id);
  float tw=.6+.4*sin(s*2.+st*50.);
  col+=step(.955,st)*smoothstep(.33,.0,length(fract(k)-.5-.25*(vec2(h(id+3.),h(id+7.))-.5)))*tw*(1.-smoothstep(.3,.62,n))*(.35+u.y);
  // moon goes down on the left, sun comes up on the right
  float hgt=r.y/r.x;
  vec2 m=vec2(mix(.26,-.62,n),hgt*mix(.60,.30,n*1.2));float md=length(q-m);
  vec2 cr=q-m-vec2(-.045,.03);
  float moon=smoothstep(.108,.104,md)*smoothstep(.092,.098,length(cr));
  float lo=smoothstep(.108,.104,md);
  col+=vec3(.55,.62,1.)*.13*exp(-md*6.)*(1.-d);
  col=mix(col,vec3(1.,.95,.84)*(.90+.16*f(q*24.)),lo*(.08+.92*moon)*(1.-d));
  vec2 sn=vec2(mix(.55,.17,smoothstep(.4,1.,n)),hgt*mix(-.12,.52,smoothstep(.45,1.,n)));float sd=length(q-sn);
  col+=vec3(1.,.55,.25)*.55*exp(-sd*4.2)*smoothstep(.4,.7,n);
  col=mix(col,vec3(1.,.96,.82),smoothstep(.108,.1,sd)*smoothstep(.45,.55,n));
  // three banks of cloud, lit from the sun's side
  for(int i=0;i<3;i++){float z=float(i);
    vec2 p=vec2(q.x*(2.6-z*.55)+s*(.012+z*.012)+z*9.,(q.y)*(4.6-z*.8));
    float a=f(p),b=f(p+vec2(.10,.12)*(d*.9+.35));
    float line=hgt*(.50-z*.125);
    float body=smoothstep(.0,.10,a*.42+line-q.y-.16);
    float lit=clamp((a-b)*3.2+.45,0.,1.);
    vec3 dark=mix(vec3(.045,.06,.19)*(1.+z*.28),mix(vec3(.62,.40,.52),vec3(.70,.78,.92),d),smoothstep(.42,.95,n));
    vec3 hi=mix(vec3(.17,.21,.47),mix(vec3(1.,.55,.38),vec3(1.,.95,.88),d),smoothstep(.42,.9,n));
    col=mix(col,mix(dark,hi,lit),body*(.80+z*.07));}
  col+=(h(gl_FragCoord.xy+s)-.5)*.018;
  gl_FragColor=vec4(col,1.);}`

/** The night sky as one picture: stars and a moon at 0, the sun up at 1. Null without WebGL. */
export function createSky() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { antialias: false })
  const program = gl?.createProgram()
  if (!gl || !program) return null
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[tokenbuild] sky off:', gl.getProgramInfoLog(program))
    return null
  }
  gl.useProgram(program)
  // One triangle that covers everything.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(p)
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  const [r, n, s] = ['r', 'n', 's'].map((name) => gl.getUniformLocation(program, name))

  return {
    canvas,
    draw(width: number, height: number, night: number, seconds: number) {
      const ratio = Math.min(1.25, window.devicePixelRatio)
      const w = Math.round(width * ratio)
      const h = Math.round(height * ratio)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      gl.uniform2f(r, w, h)
      gl.uniform1f(n, night)
      gl.uniform1f(s, seconds)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    },
  }
}
