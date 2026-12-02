// Hero em vídeo (protótipo, abre com /?hero=video): o guindaste real da Sermavil, recortado do fundo
// quadro a quadro, toca uma vez ao abrir (a câmera gira em volta dele) e depois responde à rolagem
// (rolar para baixo afasta a câmera de volta).
//
// O vídeo é um MP4 "empilhado": cor na metade de cima, transparência (cinza) na de baixo. É H.264
// comum, então decodifica por hardware em qualquer navegador, Safari incluído; um shader junta as
// duas metades. Baseado no alpha-video.js do pacote open-3d-skills (MIT, exploraX).

const VERT = `attribute vec2 p; varying vec2 uv;
void main() { uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `precision mediump float; uniform sampler2D tex; varying vec2 uv;
void main() {
  vec3 c = texture2D(tex, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(tex, vec2(uv.x, 0.5 + uv.y * 0.5)).g;
  gl_FragColor = vec4(c * a, a);
}`;

type Opts = { reduced: boolean; onReady: () => void };

export async function createVideoHero(canvas: HTMLCanvasElement, { reduced, onReady }: Opts) {
  const small = matchMedia('(max-width: 860px)').matches;
  const meta = await fetch('/video/guindaste.json').then((r) => r.json()) as { w: number; h: number; dur: number; files: Record<string, string> };
  canvas.style.aspectRatio = `${meta.w} / ${meta.h}`;

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) throw new Error('sem WebGL');
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // o arquivo inteiro vai para a memória antes de tocar: a rolagem pede quadros fora de ordem e
  // nenhum pedido pode esperar pela rede
  const src = small ? meta.files.sm : meta.files.lg;
  const blob = await fetch(src).then((r) => r.blob());
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto', loop: false });
  video.setAttribute('muted', ''); video.setAttribute('playsinline', '');
  video.src = URL.createObjectURL(blob);
  await new Promise<void>((res) => video.addEventListener('loadeddata', () => res(), { once: true }));
  const dur = video.duration || meta.dur;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; last = -1; }
  };
  let last = -1, visible = true;
  new ResizeObserver(resize).observe(canvas);
  const draw = () => {
    if (!visible || video.readyState < 2 || video.currentTime === last) return;
    last = video.currentTime;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  resize();

  // abertura: toca o giro inteiro; depois a rolagem leva o quadro de volta (até 60% do caminho)
  let intro = !reduced, scroll = 0, shown = 0, ready = false;
  const end = dur - 0.05;
  if (reduced) video.currentTime = end;
  else video.play().catch(() => { intro = false; video.currentTime = end; });
  video.addEventListener('ended', () => { intro = false; shown = 0; });

  const tick = () => {
    requestAnimationFrame(tick);
    if (!intro) {
      shown += (scroll - shown) * (reduced ? 1 : 0.14);           // suaviza os degraus da roda do mouse
      const t = end - shown * dur * 0.6;
      if (Math.abs(video.currentTime - t) > 1 / 48 && !video.seeking) video.currentTime = t;
    }
    draw();
    if (!ready && last >= 0) { ready = true; onReady(); }
  };
  requestAnimationFrame(tick);

  return {
    setScroll(p: number) { scroll = Math.min(Math.max(p, 0), 1); },
    setVisible(v: boolean) { visible = v; if (!v && intro) video.pause(); else if (v && intro) video.play().catch(() => {}); },
  };
}
