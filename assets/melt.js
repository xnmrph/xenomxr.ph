/* Melt: a word whose lower edge runs down the page as split light.
   new Melt(canvas, {word, font, fit, maxH, x, y, reach, invert}) */
(function () {
  var VS = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D A,B; uniform float m,t,y0,reach,asp,inv,surge; uniform vec3 ptr; uniform vec4 vw; uniform float drop;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
float src(vec2 u,float l,int ch){ u=vec2((u.x-vw.x)/vw.y+.5,(u.y-y0)/vw.y+vw.z); if(u.x<0.||u.x>1.) return 0.; return mix(textureLod(A,u,l)[ch],textureLod(B,u,l)[ch],m);}
vec3 layer(int ch,float yl){
  vec3 c=vec3(0.);
  float d=max(0.,yl-v.y);
  float k=d/reach;
  float gx=(v.x-ptr.x)*asp;
  float pull=exp(-gx*gx*14.)*ptr.z;
  for(int i=0;i<3;i++){
    float f=float(i)-1.;
    float wave=(sin(k*7.-t*1.15+f*.75+v.x*9.)*.0065+sin(k*15.-t*1.9+f*1.3+v.x*21.)*.0022)*smoothstep(0.,.5,k);
    float split=f*(.0011+.017*smoothstep(0.,1.,k)*(1.+surge*1.5+pull));
    float bend=-gx*pull*k*.55;
    float x=v.x+(wave+split)/max(asp,.6)*1.5+bend/asp;
    float y=max(v.y,yl);
    float r=(.0006+.0042*k)/asp;
    float s=0.;
    for(int j=-3;j<=3;j++){ float w=1.-abs(float(j))*.22; s+=src(vec2(x+float(j)*r,y),0.,ch)*w; }
    s/=4.36;
    float len=(.62+.5*n1(x*26.+f*2.+t*.22))*(1.+.16*sin(t*.6+f*1.9))*(1.+surge*.5+pull*.5);
    float fade=pow(clamp(1.-k/len,0.,1.),1.35);
    c[i]=s*mix(1.,min(1.,fade*1.45),step(.00001,d));
  }
  float g=src(vec2(v.x,max(v.y,yl)),5.,ch)*exp(-k*2.6)*.2*(1.-smoothstep(.5,1.2,k))*(1.-inv*.6);
  return c+vec3(g*1.3,g*.35,g*.8);
}
void main(){
  vec3 c=layer(0,y0);
  if(drop>0.) c=max(c,layer(1,y0-drop*vw.y));
  c=clamp(c,0.,1.);
  o=vec4(mix(c,1.-c,inv),1.);
}`;
  function Melt(canvas, opt) {
    this.c = canvas;
    this.o = Object.assign({ word: 'mx', font: '"Melt Black"', fit: 0.6, maxH: 0.5, x: 0.5, y: 0.45, reach: 0.45, invert: false }, opt);
    this.inv = this.o.invert ? 1 : 0;
    this.p = [0.5, 0, 0]; this.pt = [0.5, 0, 0];
    this.view = { cx: 0.5, cy: null, maxW: 1, k: 1 }; this.ww = []; this.cx = 0.5; this.z = 1; this.vk = 0; this.cy = 0.7;
    this.m = 1; this.surge = 0; this.t = 3; this.alive = true; this.seen = true;
    this.mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var self = this, gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
    this.gl = gl;
    this.tc = document.createElement('canvas');
    if (gl) {
      var pr = gl.createProgram();
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
        gl.attachShader(pr, sh);
      });
      gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      this.u = {}; ['A', 'B', 'm', 't', 'y0', 'reach', 'asp', 'inv', 'surge', 'ptr', 'vw', 'drop'].forEach(function (n) { self.u[n] = gl.getUniformLocation(pr, n); });
      this.tx = [gl.createTexture(), gl.createTexture()];
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    }
    this.prev = this.o.word;
    this.ro = new ResizeObserver(function () { self.size(); }); this.ro.observe(canvas);
    this.io = new IntersectionObserver(function (e) { self.seen = e[0].isIntersecting; self.kick(); }); this.io.observe(canvas);
    this.onmq = function () { self.kick(); }; this.mq.addEventListener('change', this.onmq);
    this.size();
    document.fonts.load('80px ' + this.o.font, 'mxrph').then(function () { if (self.alive) self.size(); }, function () {});
  }
  Melt.prototype = {
    size: function () {
      var w = this.c.clientWidth, h = this.c.clientHeight; if (!w || !h) return;
      var s = Math.min(window.devicePixelRatio || 1, 1.5, 2200 / w);
      this.c.width = Math.round(w * s); this.c.height = Math.round(h * s);
      this.tc.width = this.c.width; this.tc.height = this.c.height;
      this.put(0, this.prev); this.put(1, this.o.word); this.kick();
    },
    put: function (i, word) {
      var W = this.tc.width, H = this.tc.height, x = this.tc.getContext('2d'), o = this.o;
      x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
      x.font = '100px ' + o.font + ', serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      var fs = Math.min(100 * W * o.fit / x.measureText(word).width, H * o.maxH);
      x.font = fs + 'px ' + o.font + ', serif'; x.fillStyle = '#fff';
      // Letters with tails go in the green channel, so the melt can start below the tail
      var whole = x.measureText(word).width, left = W * o.x - whole / 2, tails = /[gjpqy]/;
      x.textAlign = 'left'; x.globalCompositeOperation = 'lighter';
      for (var n = 0; n < word.length; n++) {
        x.fillStyle = !this.gl ? '#fff' : tails.test(word[n]) ? '#0f0' : '#f00';
        x.fillText(word[n], left + x.measureText(word.slice(0, n + 1)).width - x.measureText(word[n]).width, H * o.y);
      }
      x.globalCompositeOperation = 'source-over';
      this.drops = this.drops || [0, 0];
      this.drops[i] = tails.test(word) ? (x.measureText('g').actualBoundingBoxDescent * 0.86 + fs * 0.13) / H : 0;
      this.ww[i] = x.measureText(word).width / W;
      this.y0 = 1 - o.y + 0.13 * (H * o.maxH) / H * Math.min(1, fs / (H * o.maxH));
      this.y0s = this.y0s || []; this.y0s[i] = this.y0;
      var gl = this.gl;
      if (!gl) { this.flat(); return; }
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tx[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.tc);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    flat: function () { var x = this.c.getContext('2d'); if (!x) return; x.filter = this.o.invert ? 'invert(1)' : 'none'; x.drawImage(this.tc, 0, 0); },
    setWord: function (w) {
      if (w === this.o.word) return;
      this.prev = this.o.word; this.o.word = w;
      if (!this.tc.width) return;
      this.put(0, this.prev); this.put(1, w);
      this.m = 0; this.surge = 1; this.kick();
    },
    setInvert: function (b) { this.o.invert = b; if (!this.gl) this.size(); this.kick(); },
    setView: function (v, snap) { this.view = v; if (v.cy != null) this.cy = v.cy; if (snap) this.snap = true;
      if (!this.gl) { // no WebGL: redraw the flat word in its new place
        var o = this.o, b = this.base || (this.base = { maxH: o.maxH, y: o.y });
        o.x = v.cx; o.fit = v.maxW; o.maxH = b.maxH * v.k; o.y = v.cy == null ? b.y : 1.05 - v.cy; this.size();
      }
      this.kick(); },
    point: function (x, y, on) { this.pt = [x, y, on ? 1 : 0]; if (on && this.p[2] < 0.05) this.p[0] = x; this.kick(); },
    kick: function () {
      var s = this; if (this.raf || !this.alive) return;
      this.last = 0; this.raf = requestAnimationFrame(function f(n) { s.raf = 0; s.step(n); if (s.alive && s.seen && !s.mq.matches) s.raf = requestAnimationFrame(f); });
    },
    step: function (n) {
      var still = this.mq.matches, dt = this.last ? Math.min(0.05, (n - this.last) / 1000) : 0.016; this.last = n;
      var e = function (r) { return 1 - Math.exp(-dt * r); }, iv = this.o.invert ? 1 : 0;
      if (still) { this.m = 1; this.surge = 0; this.inv = iv; this.p[2] = 0; }
      else {
        this.t += dt; this.m = Math.min(1, this.m + dt * 3.2); this.surge *= Math.exp(-dt * 2.2); this.inv += (iv - this.inv) * e(7);
        this.p[0] += (this.pt[0] - this.p[0]) * e(6); this.p[2] += (this.pt[2] - this.p[2]) * e(4);
      }
      var gl = this.gl, u = this.u; if (!gl || !this.y0s) return;
      var V = this.view, zt = Math.min(V.k, V.maxW / (this.ww[1] || 0.3)), kt = V.cy == null ? 0 : 1, q = still || this.snap ? 1 : e(5.5);
      this.snap = false; this.cx += (V.cx - this.cx) * q; this.z += (zt - this.z) * q; this.vk += (kt - this.vk) * q;
      var ty = this.y0s[0] + (this.y0s[1] - this.y0s[0]) * this.m, sy = ty + (this.cy - ty) * this.vk;
      gl.uniform4f(u.vw, this.cx, this.z, ty, 0);
      var d0 = this.drops[0] || this.drops[1], d1 = this.drops[1] || this.drops[0];
      gl.uniform1f(u.drop, d0 + (d1 - d0) * this.m);
      gl.viewport(0, 0, this.c.width, this.c.height);
      gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1); gl.uniform1f(u.m, this.m); gl.uniform1f(u.t, this.t);
      gl.uniform1f(u.y0, sy); gl.uniform1f(u.reach, this.o.reach * (1 - 0.45 * this.vk));
      gl.uniform1f(u.asp, this.c.width / this.c.height); gl.uniform1f(u.inv, this.inv); gl.uniform1f(u.surge, this.surge);
      gl.uniform3f(u.ptr, this.p[0], 0, this.p[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy: function () {
      this.alive = false; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); this.mq.removeEventListener('change', this.onmq);
      var x = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    }
  };
  window.Melt = Melt;
})();
