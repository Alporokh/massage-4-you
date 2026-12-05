/* Massage 4 You: Christmas mosaic over the homepage hero.
   Based on the supplied m4y-xmas-hero.js mosaic (fine tiles cut by thin gaps,
   a slow flowing wave, thin light streaks), recoloured white and given a row
   of icicles hanging from just under the header. The hero photo stays
   underneath; the canvas only adds light on top of it.

   Settings come from data attributes on the canvas:
     data-pixel-size  tile size in px (3-24, default 6)
     data-opacity     strength of the whole layer (0-1, default 0.9)
     data-wave        strength of the flowing wave (0-1, default 0.22)
     data-speed       animation speed, 0 stops it (default 0.8)
     data-ice         icicle colour, data-snow wave colour
     data-cover       0-1: lay a dark silver mosaic curtain over the whole
                      photo; the value is how dark the dark tiles are
     data-icicles     "0" hides the icicles
   Remove after the holidays together with xmas-ice.css (see memory note). */
(function () {
  function hex(h) {
    var s = (h || '#000000').replace('#', '');
    if (s.length === 3) s = s.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hash(n) {
    var x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }
  function num(v, def) {
    var n = parseFloat(v);
    return isNaN(n) ? def : n;
  }

  function init(canvas) {
    var d = canvas.dataset;
    var cfg = {
      size: Math.max(3, Math.min(24, num(d.pixelSize, 6))),
      opacity: num(d.opacity, 0.9),
      wave: num(d.wave, 0.22),
      speed: num(d.speed, 0.8),
      snow: hex(d.snow || '#FFFFFF'),
      ice: hex(d.ice || '#EAF4FF'),
      // cover mode: a dark silver curtain over the whole photo (0 = off)
      cover: Math.max(0, Math.min(1, num(d.cover, 0))),
      dark: hex(d.dark || '#3B3F47'),
      silver: hex(d.silver || '#F3F5F9'),
      gold: hex(d.gold || '#C9A46A'),
      blue: hex(d.blue || '#8FA9C6'),
      icicles: d.icicles !== '0'
    };
    var ctx = canvas.getContext('2d');
    var off = document.createElement('canvas');
    var octx = off.getContext('2d');
    var W = 0, H = 0, raf = 0, running = false, t0 = performance.now();
    var img = null, grid = null, lastKey = '', icicles = null, top = 0;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var header = document.querySelector('.header');

    function resize() {
      var r = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(1, Math.round(r.width));
      H = Math.max(1, Math.round(r.height));
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // icicles hang from just under the fixed header, so the nav stays clear
      top = header ? Math.round(header.getBoundingClientRect().height) : 0;
      lastKey = '';
      if (!running) draw(performance.now());
    }

    // Icicle length per tile column. Built from a hash of the column number,
    // so a resize does not reshuffle them: a few long ones, many short ones,
    // each tapering to a point.
    function buildIcicles(cols, rows) {
      // longest icicle: about an eighth of the hero, 50-110px, so tips stop above the text
      var maxLen = Math.max(50, Math.min(110, rows * cfg.size * 0.12)) / cfg.size;
      var len = new Float32Array(cols);
      for (var i = 0; i < cols; i++) len[i] = 2 + 2 * hash(i * 0.73 + 11); // ragged frost rim
      var i0 = 0;
      while (i0 < cols) {
        var w = 3 + 2 * Math.floor(hash(i0 + 0.5) * 3);          // 3, 5 or 7 tiles wide
        var long = hash(i0 * 1.7 + 3.1);
        var L = maxLen * (long > 0.8 ? 0.75 + 0.25 * hash(i0 + 9) : 0.18 + 0.5 * long * long);
        var mid = i0 + (w - 1) / 2, half = (w + 1) / 2;
        for (var k = 0; k < w; k++) {
          var col = i0 + k;
          if (col >= cols) break;
          // full length in the middle column, shorter towards the sides: a pointed tip
          var v = L * (1 - Math.pow(Math.abs(col - mid) / half, 1.25));
          if (v > len[col]) len[col] = v;
        }
        i0 += w + 1 + Math.floor(hash(i0 * 2.3) * 4);            // gaps of 1-4 tiles
      }
      return len;
    }

    function draw(now) {
      var size = cfg.size;
      var t = ((now - t0) / 1000) * cfg.speed;
      var cols = Math.ceil(W / size), rows = Math.ceil(H / size);
      var topRow = Math.round(top / size);
      var key = cols + 'x' + rows + 'x' + size + 'x' + topRow;
      if (key !== lastKey) {
        lastKey = key;
        off.width = cols;
        off.height = rows;
        img = octx.createImageData(cols, rows);
        icicles = buildIcicles(cols, rows);
        var g = document.createElement('canvas');
        g.width = size; g.height = size;
        var gc = g.getContext('2d');
        gc.fillStyle = '#000';
        gc.fillRect(size - 1, 0, 1, size);
        gc.fillRect(0, size - 1, size, 1);
        grid = ctx.createPattern(g, 'repeat');
      }
      var px = img.data;
      var maxWaveRows = Math.max(6, Math.round(70 / size));
      var cSnow = cfg.snow, cIce = cfg.ice;
      for (var i = 0; i < cols; i++) {
        var nx = i / cols;
        var curtain = 0.5 + 0.5 * Math.sin(nx * 48 + 2.2 * Math.sin(nx * 6 + t * 0.3));
        var isLine = hash(i + 0.37) > 0.975;
        var lineStr = 0.2 + 0.25 * hash(i + 7.7);
        var L = icicles[i];
        // a glint that slides down each icicle now and then
        var glint = (t * 0.35 + hash(i * 0.9 + 4)) % 1.6;
        var coverLine = hash(i + 0.37) > 0.9;
        var coverLineCol = hash(i + 3.3) < 0.25 ? cfg.gold : hash(i + 5.1) < 0.45 ? cfg.blue : cfg.silver;
        for (var j = 0; j < rows; j++) {
          var ny = j / rows;
          var k = (j * cols + i) * 4;

          if (cfg.cover > 0) {
            // dark silver curtain: vertical folds plus a slow diagonal sheen,
            // the dark tiles stay partly see-through so the photo shows behind
            var cf = 0.5 + 0.5 * Math.sin(nx * 10 - ny * 5 + t * 0.9 + 1.4 * Math.sin(nx * 3 - t * 0.4));
            var sh = cf * cf * cf * cf;
            var I = 1.35 * (sh * (0.35 + 0.65 * curtain) + 0.22 * Math.pow(curtain, 8)) + 0.12 * curtain;
            var lc = cfg.silver;
            if (coverLine) {
              var cl = (0.25 + 0.35 * hash(i + 7.7)) * (0.6 + 0.4 * Math.sin(ny * 6 + t + i));
              if (cl > I) { I = cl; lc = coverLineCol; }
            }
            // calmer behind the text: left half on wide screens, everywhere
            // below the header on phones, where the text runs full width
            var tx = W < 860 ? 1 : Math.max(0, Math.min(1, (0.62 - nx) / 0.14));
            var ty = Math.max(0, Math.min(1, (ny - 0.12) / 0.15));
            I *= 1 - 0.65 * tx * ty;
            // and behind the opening hours (bottom right) and the menu bar
            if (W >= 860) {
              var hx = Math.max(0, Math.min(1, (nx - 0.74) / 0.08));
              var hy = Math.max(0, Math.min(1, (ny - 0.7) / 0.08));
              I *= 1 - 0.7 * hx * hy;
            }
            I *= 1 - 0.35 * Math.max(0, Math.min(1, (0.13 - ny) / 0.05));
            I = Math.min(1, I);
            px[k] = cfg.dark[0] + (lc[0] - cfg.dark[0]) * I;
            px[k + 1] = cfg.dark[1] + (lc[1] - cfg.dark[1]) * I;
            px[k + 2] = cfg.dark[2] + (lc[2] - cfg.dark[2]) * I;
            px[k + 3] = (cfg.cover + (1 - cfg.cover) * I) * cfg.opacity * 255;
            if (!cfg.icicles) continue;
          }
          var r = 0, gg = 0, b = 0, v = 0;

          // flowing white wave, strongest high up, fading out before the text
          // only a thin band under the header, so the photo keeps no screen-door grid
          var fade = Math.max(0, 1 - Math.max(0, j - topRow) / (maxWaveRows));
          var fold = 0.5 + 0.5 * Math.sin(nx * 10 - ny * 5 + t * 0.9 + 1.4 * Math.sin(nx * 3 - t * 0.4));
          v = fold * fold * fold * fold * (0.55 + 0.45 * curtain) * cfg.wave * fade;
          r = cSnow[0]; gg = cSnow[1]; b = cSnow[2];

          // thin white streaks, also only in the upper part
          if (isLine && fade > 0) {
            var lv = lineStr * fade * (0.6 + 0.4 * Math.sin(ny * 6 + t + i));
            if (lv > v) v = lv;
          }

          // icicles
          var y = j - topRow;
          if (y >= 0 && y < L) {
            var depth = y / L;                                   // 0 at the root, 1 at the tip
            var iv = 0.95 - 0.55 * depth;
            var gp = Math.abs(depth - glint);
            if (gp < 0.12) iv = Math.min(1, iv + 0.45 * (1 - gp / 0.12));
            if (iv > v) {
              v = iv;
              var m = depth * 0.7;                               // whiter root, icier tip
              r = cSnow[0] * (1 - m) + cIce[0] * m;
              gg = cSnow[1] * (1 - m) + cIce[1] * m;
              b = cSnow[2] * (1 - m) + cIce[2] * m;
            }
          } else if (L > 10 && y >= L) {
            // a drop that forms at the tip of the long icicles and falls
            var cyc = (t * 0.25 + hash(i + 21)) % 1;
            var dropY = L + cyc * cyc * rows * 0.5;
            if (Math.abs(y - dropY) < 0.8) {
              var dv = 0.8 * (1 - cyc);
              if (dv > v) { v = dv; r = cIce[0]; gg = cIce[1]; b = cIce[2]; }
            }
          }

          if (cfg.cover > 0 && !(y >= 0 && y < L)) continue;   // keep the curtain tile
          px[k] = r; px[k + 1] = gg; px[k + 2] = b;
          px[k + 3] = Math.min(1, v) * cfg.opacity * 255;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, 0, 0, cols * size, rows * size);
      // cut thin gaps between tiles
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = grid;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }

    function loop(now) {
      draw(now);
      raf = requestAnimationFrame(loop);
    }
    function play() {
      if (running || reduce.matches || cfg.speed === 0) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function pause() {
      running = false;
      cancelAnimationFrame(raf);
    }

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);

    // animate only while the hero is on screen (saves battery and CPU)
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) play(); else pause();
      }).observe(canvas);
    } else {
      play();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pause(); else play();
    });
    // visitors who turned off animations in their system settings see one still frame
    if (reduce.addEventListener) {
      reduce.addEventListener('change', function () {
        if (reduce.matches) { pause(); draw(performance.now()); } else { play(); }
      });
    }
  }

  function boot() {
    document.querySelectorAll('canvas[data-ice-mosaic]').forEach(init);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
