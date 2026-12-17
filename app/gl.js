// GPU particle renderer: draws every snowflake, clump, spray puff and confetti piece
// in one instanced WebGL2 draw call. Falls back to 2D canvas if WebGL2 is missing.
(function (root) {
  'use strict';
  const STRIDE = 10; // x, y, sx, sy, rot, r, g, b, a, cell
  const CELLS = 3;   // atlas cells: 0 soft flake, 1 crystal, 2 star; cell 3 = solid rectangle

  const VS = `#version 300 es
  layout(location=0) in vec2 corner;
  layout(location=1) in vec4 posSize;   // x, y, sx, sy
  layout(location=2) in vec4 rotRGB;    // rot, r, g, b
  layout(location=3) in vec2 alphaCell; // a, cell
  uniform vec2 res;
  out vec2 uv; out vec4 col; flat out float cell;
  void main() {
    float c = cos(rotRGB.x), s = sin(rotRGB.x);
    vec2 q = corner * posSize.zw;
    vec2 p = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + posSize.xy;
    vec2 clip = p / res * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    uv = corner + 0.5;
    col = vec4(rotRGB.yzw, alphaCell.x);
    cell = alphaCell.y;
  }`;
  const FS = `#version 300 es
  precision mediump float;
  in vec2 uv; in vec4 col; flat in float cell;
  uniform sampler2D tex;
  out vec4 o;
  void main() {
    if (cell > 2.5) { o = vec4(col.rgb * col.a, col.a); return; }
    vec4 t = texture(tex, vec2((uv.x + cell) / ${CELLS}.0, uv.y));
    o = vec4(t.rgb * col.rgb, t.a) * col.a;
  }`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function createGL(canvas, atlas) {
    let gl;
    try { gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch (e) { gl = null; }
    if (!gl) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const uRes = gl.getUniformLocation(prog, 'res');

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const cb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    const B = STRIDE * 4;
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, B, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 16); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 32); gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let cap = 8192, data = new Float32Array(cap * STRIDE), n = 0;
    let lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });

    return {
      kind: 'webgl2',
      isLost: () => lost || gl.isContextLost(),
      begin() { n = 0; },
      push(x, y, sx, sy, rot, r, g, b, a, cell) {
        if (n >= cap) { const d2 = new Float32Array(cap * 2 * STRIDE); d2.set(data); data = d2; cap *= 2; }
        const o = n * STRIDE;
        data[o] = x; data[o + 1] = y; data[o + 2] = sx; data[o + 3] = sy; data[o + 4] = rot;
        data[o + 5] = r; data[o + 6] = g; data[o + 7] = b; data[o + 8] = a; data[o + 9] = cell;
        n++;
      },
      flush(W, H) {
        if (lost) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (!n) return;
        gl.useProgram(prog);
        gl.uniform2f(uRes, W, H);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, ib);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * STRIDE), gl.STREAM_DRAW);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        gl.bindVertexArray(null);
      },
      count: () => n,
      get lost() { return lost; },
    };
  }

  // Same interface on a 2D canvas, for machines without WebGL2.
  function create2D(canvas, atlas, cellPx) {
    const ctx = canvas.getContext('2d');
    let items = [];
    return {
      kind: '2d',
      begin() { items = []; },
      push(x, y, sx, sy, rot, r, g, b, a, cell) { items.push([x, y, sx, sy, rot, r, g, b, a, cell]); },
      flush(W, H) {
        const dpr = canvas.width / W;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (const [x, y, sx, sy, rot, r, g, b, a, cell] of items) {
          ctx.globalAlpha = Math.max(0, Math.min(1, a));
          if (cell > 2.5) {
            ctx.fillStyle = `rgb(${(r * 255) | 0},${(g * 255) | 0},${(b * 255) | 0})`;
            ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillRect(-sx / 2, -sy / 2, sx, sy); ctx.restore();
          } else if (rot) {
            ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
            ctx.drawImage(atlas, cell * cellPx, 0, cellPx, cellPx, -sx / 2, -sy / 2, sx, sy); ctx.restore();
          } else {
            ctx.drawImage(atlas, cell * cellPx, 0, cellPx, cellPx, x - sx / 2, y - sy / 2, sx, sy);
          }
        }
        ctx.globalAlpha = 1;
      },
      count: () => items.length,
      lost: false,
    };
  }

  root.SnowGL = { createGL, create2D };
})(window);
