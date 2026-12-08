/* ============================================================================
   DIP — a small digital image processing engine for the lab bench.
   Pure JavaScript: every operation is written out, no libraries, no uploads.
   Images are plain {w, h, data: Uint8ClampedArray RGBA}.
   ========================================================================== */
(function () {
  "use strict";

  var DIP = {};

  /* ------------------------------------------------------------------ utils */
  DIP.loadImage = function (src) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      image.decoding = "async";
      image.onload = function () {
        var canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        var ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(image, 0, 0);
        var pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        resolve({ w: canvas.width, h: canvas.height, data: pixels.data });
      };
      image.onerror = function () {
        reject(new Error("Could not load " + src));
      };
      image.src = src;
    });
  };

  function clamp8(value) {
    return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
  }

  DIP.gray = function (img) {
    var data = img.data;
    var out = new Uint8ClampedArray(img.w * img.h);
    for (var i = 0, p = 0; i < data.length; i += 4, p += 1) {
      out[p] = (0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] + 0.5) | 0;
    }
    return out;
  };

  DIP.histogram = function (gray) {
    var hist = new Uint32Array(256);
    for (var i = 0; i < gray.length; i += 1) hist[gray[i]] += 1;
    return hist;
  };

  DIP.rgba = function (gray, w, h) {
    var out = new Uint8ClampedArray(w * h * 4);
    for (var i = 0, p = 0; i < gray.length; i += 1, p += 4) {
      out[p] = out[p + 1] = out[p + 2] = gray[i];
      out[p + 3] = 255;
    }
    return { w: w, h: h, data: out };
  };

  DIP.binaryRGBA = function (mask, w, h) {
    var out = new Uint8ClampedArray(w * h * 4);
    for (var i = 0, p = 0; i < mask.length; i += 1, p += 4) {
      var value = mask[i] ? 255 : 0;
      out[p] = out[p + 1] = out[p + 2] = value;
      out[p + 3] = 255;
    }
    return { w: w, h: h, data: out };
  };

  DIP.clone = function (img) {
    return { w: img.w, h: img.h, data: new Uint8ClampedArray(img.data), color: img.color };
  };

  function stretch(gray) {
    var lo = 255;
    var hi = 0;
    for (var i = 0; i < gray.length; i += 1) {
      if (gray[i] < lo) lo = gray[i];
      if (gray[i] > hi) hi = gray[i];
    }
    if (hi <= lo) return gray;
    var out = new Uint8ClampedArray(gray.length);
    var scale = 255 / (hi - lo);
    for (var j = 0; j < gray.length; j += 1) out[j] = (gray[j] - lo) * scale;
    return out;
  }

  /* -------------------------------------------------------------- thresholds */
  DIP.otsu = function (hist) {
    var total = 0;
    var sum = 0;
    for (var i = 0; i < 256; i += 1) {
      total += hist[i];
      sum += i * hist[i];
    }
    var sumB = 0;
    var weightB = 0;
    var best = 0;
    var bestT = 0;
    for (var t = 0; t < 256; t += 1) {
      weightB += hist[t];
      if (weightB === 0) continue;
      var weightF = total - weightB;
      if (weightF === 0) break;
      sumB += t * hist[t];
      var meanB = sumB / weightB;
      var meanF = (sum - sumB) / weightF;
      var between = weightB * weightF * (meanB - meanF) * (meanB - meanF);
      if (between > best) {
        best = between;
        bestT = t;
      }
    }
    return bestT;
  };

  /* Kittler & Illingworth, reproduced as written in the lab's clusterKittler.m */
  DIP.kittler = function (gray) {
    var hist = DIP.histogram(gray);
    var total = gray.length;
    var p = new Float64Array(256);
    var w0 = new Float64Array(256);
    var mi = new Float64Array(256);
    var i;
    for (i = 0; i < 256; i += 1) p[i] = hist[i] / total;
    var accP = 0;
    var accM = 0;
    for (i = 0; i < 256; i += 1) {
      accP += p[i];
      accM += p[i] * (i + 1);
      w0[i] = accP;
      mi[i] = accM;
    }
    var miT = mi[255];
    var best = Infinity;
    var bestT = 128;
    for (var T = 1; T <= 256; T += 1) {
      var idx = T - 1;
      var w = w0[idx];
      var wOther = 1 - w;
      if (w <= 0 || wOther <= 0) continue;
      var mean0 = mi[idx] / w;
      var mean1 = (miT - mi[idx]) / wOther;
      var s0 = 0;
      var k;
      for (k = 0; k < T; k += 1) {
        var d0 = k + 1 - mean0;
        s0 += d0 * d0 * p[k];
      }
      s0 = Math.sqrt(s0 / w);
      var s1 = 0;
      for (k = T; k < 256; k += 1) {
        var d1 = k + 1 - mean1;
        s1 += d1 * d1 * p[k];
      }
      s1 = Math.sqrt(s1 / wOther);
      if (!(s0 > 0) || !(s1 > 0)) continue;
      var J =
        1 +
        2 * (w * Math.log10(s0) + wOther * Math.log10(s1)) -
        2 * (w * Math.log10(w) + wOther * Math.log10(wOther));
      if (isFinite(J) && J < best) {
        best = J;
        bestT = T;
      }
    }
    return bestT;
  };

  /* Yen entropy, reproduced as written in the lab's entropyYen.m */
  DIP.yen = function (gray) {
    var hist = DIP.histogram(gray);
    var total = gray.length;
    var p = new Float64Array(256);
    var P = new Float64Array(256);
    var i;
    var acc = 0;
    for (i = 0; i < 256; i += 1) {
      p[i] = hist[i] / total;
      acc += p[i];
      P[i] = acc;
    }
    var HH = new Float64Array(256);
    for (var T = 1; T <= 256; T += 1) {
      var idx = T - 1;
      var hf;
      var hb;
      if (p[idx] === 0 || P[idx] <= 0) {
        hf = -Infinity;
      } else {
        var sum = 0;
        for (i = 0; i < T; i += 1) {
          var z = p[i] / P[idx];
          sum += z * z;
        }
        hf = sum > 0 ? -Math.log(sum) : Infinity;
      }
      if (p[idx] === 1 || P[idx] >= 1) {
        hb = -Infinity;
      } else {
        var sumB = 0;
        for (i = T; i < 256; i += 1) {
          var zz = p[i] / (1 - P[idx]);
          sumB += zz * zz;
        }
        hb = sumB > 0 ? -Math.log(sumB) : Infinity;
      }
      HH[idx] = hf + hb;
    }
    var best = -Infinity;
    var bestT = 0;
    for (var t = 0; t < 256; t += 1) {
      if (isFinite(HH[t]) && HH[t] > best) {
        best = HH[t];
        bestT = t;
      }
    }
    return bestT;
  };

  DIP.thresholdMask = function (gray, t, above) {
    var mask = new Uint8Array(gray.length);
    var ink = 0;
    for (var i = 0; i < gray.length; i += 1) {
      var on = above === false ? gray[i] <= t : gray[i] > t;
      mask[i] = on ? 1 : 0;
      if (on) ink += 1;
    }
    return { mask: mask, ink: ink };
  };

  DIP.adaptive = function (gray, w, h, window, offset) {
    var r = Math.max(1, window >> 1);
    var integral = new Float64Array((w + 1) * (h + 1));
    var stride = w + 1;
    var x;
    var y;
    for (y = 0; y < h; y += 1) {
      var rowSum = 0;
      for (x = 0; x < w; x += 1) {
        rowSum += gray[y * w + x];
        integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + rowSum;
      }
    }
    var mask = new Uint8Array(w * h);
    var ink = 0;
    for (y = 0; y < h; y += 1) {
      var y1 = Math.max(0, y - r);
      var y2 = Math.min(h, y + r + 1);
      for (x = 0; x < w; x += 1) {
        var x1 = Math.max(0, x - r);
        var x2 = Math.min(w, x + r + 1);
        var area = (x2 - x1) * (y2 - y1);
        var sum =
          integral[y2 * stride + x2] -
          integral[y1 * stride + x2] -
          integral[y2 * stride + x1] +
          integral[y1 * stride + x1];
        var mean = sum / area;
        var p = y * w + x;
        if (gray[p] > mean - offset) {
          mask[p] = 1;
          ink += 1;
        }
      }
    }
    return { mask: mask, ink: ink };
  };

  /* --------------------------------------------------------------- channels */
  DIP.channel = function (img, index) {
    var data = img.data;
    var gray = new Uint8ClampedArray(img.w * img.h);
    for (var i = 0, p = 0; i < data.length; i += 4, p += 1) {
      if (index < 3) {
        gray[p] = data[i + index];
      } else {
        gray[p] = (0.2989 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) | 0;
      }
    }
    return gray;
  };

  DIP.hsvChannel = function (img, which) {
    var data = img.data;
    var gray = new Uint8ClampedArray(img.w * img.h);
    for (var i = 0, p = 0; i < data.length; i += 4, p += 1) {
      var r = data[i] / 255;
      var g = data[i + 1] / 255;
      var b = data[i + 2] / 255;
      var max = Math.max(r, g, b);
      var min = Math.min(r, g, b);
      var d = max - min;
      var value;
      if (which === 0) {
        var h = 0;
        if (d !== 0) {
          if (max === r) h = ((g - b) / d) % 6;
          else if (max === g) h = (b - r) / d + 2;
          else h = (r - g) / d + 4;
          h /= 6;
          if (h < 0) h += 1;
        }
        value = h * 255;
      } else if (which === 1) {
        value = (max === 0 ? 0 : d / max) * 255;
      } else {
        value = max * 255;
      }
      gray[p] = value;
    }
    return gray;
  };

  /* ------------------------------------------------------------- morphology */
  DIP.seOffsets = function (shape, size) {
    var r = (size - 1) >> 1;
    var offsets = [];
    for (var dy = -r; dy <= r; dy += 1) {
      for (var dx = -r; dx <= r; dx += 1) {
        var keep;
        if (shape === "hline") keep = dy === 0;
        else if (shape === "vline") keep = dx === 0;
        else if (shape === "cross") keep = dx === 0 || dy === 0;
        else if (shape === "diamond") keep = Math.abs(dx) + Math.abs(dy) <= r;
        else keep = true;
        if (keep) offsets.push([dx, dy]);
      }
    }
    return offsets;
  };

  function morphGray(gray, w, h, offsets, dilate, iterations) {
    var src = gray;
    var rounds = iterations || 1;
    for (var round = 0; round < rounds; round += 1) {
      var out = new Uint8ClampedArray(w * h);
      for (var y = 0; y < h; y += 1) {
        for (var x = 0; x < w; x += 1) {
          var best = dilate ? -Infinity : Infinity;
          for (var k = 0; k < offsets.length; k += 1) {
            var nx = x + offsets[k][0];
            var ny = y + offsets[k][1];
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            var value = src[ny * w + nx];
            if (dilate ? value > best : value < best) best = value;
          }
          out[y * w + x] = best === Infinity || best === -Infinity ? src[y * w + x] : best;
        }
      }
      src = out;
    }
    return src;
  }

  DIP.morph = function (gray, w, h, shape, size, dilate, iterations) {
    return morphGray(gray, w, h, DIP.seOffsets(shape, size), dilate, iterations);
  };

  function morphRGBA(img, shape, size, dilate) {
    var offsets = DIP.seOffsets(shape, size);
    var out = new Uint8ClampedArray(img.data.length);
    for (var c = 0; c < 3; c += 1) {
      var plane = new Uint8ClampedArray(img.w * img.h);
      for (var i = 0, p = 0; i < img.data.length; i += 4, p += 1) plane[p] = img.data[i + c];
      var res = morphGray(plane, img.w, img.h, offsets, dilate, 1);
      for (var j = 0, q = 0; j < out.length; j += 4, q += 1) out[j + c] = res[q];
    }
    for (var a = 3; a < out.length; a += 4) out[a] = 255;
    return { w: img.w, h: img.h, data: out };
  }

  function erodeBinary(mask, w, h, offsets) {
    var out = new Uint8Array(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var keep = 1;
        for (var k = 0; k < offsets.length; k += 1) {
          var nx = x + offsets[k][0];
          var ny = y + offsets[k][1];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          if (!mask[ny * w + nx]) {
            keep = 0;
            break;
          }
        }
        out[y * w + x] = keep;
      }
    }
    return out;
  }

  function dilateBinary(mask, w, h, offsets) {
    var out = new Uint8Array(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        if (!mask[y * w + x]) continue;
        for (var k = 0; k < offsets.length; k += 1) {
          var nx = x + offsets[k][0];
          var ny = y + offsets[k][1];
          if (nx >= 0 && nx < w && ny >= 0 && ny < h) out[ny * w + nx] = 1;
        }
      }
    }
    return out;
  }

  function invertMask(mask) {
    var out = new Uint8Array(mask.length);
    for (var i = 0; i < mask.length; i += 1) out[i] = mask[i] ? 0 : 1;
    return out;
  }

  DIP.zhangSuen = function (mask, w, h, iterations) {
    var cur = new Uint8Array(mask);
    var maxRounds = iterations && iterations > 0 ? iterations : 120;
    for (var round = 0; round < maxRounds; round += 1) {
      var changed = 0;
      for (var step = 0; step < 2; step += 1) {
        var remove = [];
        for (var y = 1; y < h - 1; y += 1) {
          for (var x = 1; x < w - 1; x += 1) {
            var p = y * w + x;
            if (!cur[p]) continue;
            var p2 = cur[p - w];
            var p3 = cur[p - w + 1];
            var p4 = cur[p + 1];
            var p5 = cur[p + w + 1];
            var p6 = cur[p + w];
            var p7 = cur[p + w - 1];
            var p8 = cur[p - 1];
            var p9 = cur[p - w - 1];
            var B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (B < 2 || B > 6) continue;
            var seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2];
            var A = 0;
            for (var s = 0; s < 8; s += 1) if (!seq[s] && seq[s + 1]) A += 1;
            if (A !== 1) continue;
            if (step === 0) {
              if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
            } else if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) {
              continue;
            }
            remove.push(p);
          }
        }
        for (var r = 0; r < remove.length; r += 1) cur[remove[r]] = 0;
        changed += remove.length;
      }
      if (!changed) break;
    }
    return cur;
  };

  DIP.skeleton = function (mask, w, h) {
    var offsets = DIP.seOffsets("square", 3);
    var skel = new Uint8Array(w * h);
    var cur = new Uint8Array(mask);
    for (var round = 0; round < 200; round += 1) {
      var er = erodeBinary(cur, w, h, offsets);
      var opened = dilateBinary(er, w, h, offsets);
      var live = 0;
      for (var i = 0; i < cur.length; i += 1) {
        if (cur[i] && !opened[i]) skel[i] = 1;
        if (er[i]) live += 1;
      }
      cur = er;
      if (!live) break;
    }
    return skel;
  };

  DIP.fillHoles = function (mask, w, h) {
    var outside = new Uint8Array(w * h);
    var queue = new Int32Array(w * h + 1);
    var head = 0;
    var tail = 0;
    var i;
    for (i = 0; i < w; i += 1) {
      if (!mask[i] && !outside[i]) {
        outside[i] = 1;
        queue[tail += 1] = i;
      }
      var bottom = (h - 1) * w + i;
      if (!mask[bottom] && !outside[bottom]) {
        outside[bottom] = 1;
        queue[tail += 1] = bottom;
      }
    }
    for (i = 0; i < h; i += 1) {
      var left = i * w;
      if (!mask[left] && !outside[left]) {
        outside[left] = 1;
        queue[tail += 1] = left;
      }
      var right = i * w + w - 1;
      if (!mask[right] && !outside[right]) {
        outside[right] = 1;
        queue[tail += 1] = right;
      }
    }
    while (head < tail) {
      var p = queue[head += 1];
      var x = p % w;
      var y = (p - x) / w;
      if (x > 0 && !mask[p - 1] && !outside[p - 1]) {
        outside[p - 1] = 1;
        queue[tail += 1] = p - 1;
      }
      if (x < w - 1 && !mask[p + 1] && !outside[p + 1]) {
        outside[p + 1] = 1;
        queue[tail += 1] = p + 1;
      }
      if (y > 0 && !mask[p - w] && !outside[p - w]) {
        outside[p - w] = 1;
        queue[tail += 1] = p - w;
      }
      if (y < h - 1 && !mask[p + w] && !outside[p + w]) {
        outside[p + w] = 1;
        queue[tail += 1] = p + w;
      }
    }
    var filled = new Uint8Array(w * h);
    var holes = 0;
    for (i = 0; i < mask.length; i += 1) {
      if (mask[i] || !outside[i]) {
        filled[i] = 1;
        if (!mask[i]) holes += 1;
      }
    }
    return { mask: filled, holes: holes };
  };

  DIP.clearBorder = function (mask, w, h) {
    var seen = new Uint8Array(w * h);
    var out = new Uint8Array(mask);
    var removed = 0;
    var queue = new Int32Array(w * h + 1);
    var i;
    var x;
    var y;
    var head;
    var tail;
    var touches;
    var component;
    var starts = [];
    for (i = 0; i < w; i += 1) starts.push(i);
    for (i = 1; i < h - 1; i += 1) starts.push(i * w, i * w + w - 1);
    if (h > 1) for (i = 0; i < w; i += 1) starts.push((h - 1) * w + i);
    for (var s = 0; s < starts.length; s += 1) {
      var seed = starts[s];
      if (!mask[seed] || seen[seed]) continue;
      head = 0;
      tail = 0;
      queue[tail += 1] = seed;
      seen[seed] = 1;
      component = [];
      touches = false;
      while (head < tail) {
        var p = queue[head += 1];
        component.push(p);
        x = p % w;
        y = (p - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touches = true;
        var neighbours = [p - 1, p + 1, p - w, p + w];
        for (var k = 0; k < 4; k += 1) {
          var q = neighbours[k];
          if (q < 0 || q >= mask.length) continue;
          var qx = q % w;
          if (Math.abs(qx - x) > 1) continue;
          if (!mask[q] || seen[q]) continue;
          seen[q] = 1;
          queue[tail += 1] = q;
        }
      }
      if (touches) {
        for (var c = 0; c < component.length; c += 1) {
          out[component[c]] = 0;
          removed += 1;
        }
      }
    }
    return { mask: out, removed: removed };
  };

  /* ---------------------------------------------------------------- filters */
  function boxFilter(gray, w, h, size) {
    var r = (size - 1) >> 1;
    var out = new Uint8ClampedArray(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var sum = 0;
        var count = 0;
        for (var dy = -r; dy <= r; dy += 1) {
          var ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (var dx = -r; dx <= r; dx += 1) {
            var nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            sum += gray[ny * w + nx];
            count += 1;
          }
        }
        out[y * w + x] = sum / count;
      }
    }
    return out;
  }

  function medianFilter(gray, w, h, size) {
    var r = (size - 1) >> 1;
    var out = new Uint8ClampedArray(w * h);
    var values = new Uint8Array(size * size);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var count = 0;
        for (var dy = -r; dy <= r; dy += 1) {
          var ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (var dx = -r; dx <= r; dx += 1) {
            var nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            values[count] = gray[ny * w + nx];
            count += 1;
          }
        }
        var sorted = Array.prototype.slice.call(values.subarray(0, count)).sort(function (a, b) {
          return a - b;
        });
        out[y * w + x] = sorted[count >> 1];
      }
    }
    return out;
  }

  function gaussianBlur(gray, w, h) {
    var kernel = [1 / 16, 2 / 16, 1 / 16, 2 / 16, 4 / 16, 2 / 16, 1 / 16, 2 / 16, 1 / 16];
    var out = new Uint8ClampedArray(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var sum = 0;
        var weight = 0;
        var k = 0;
        for (var dy = -1; dy <= 1; dy += 1) {
          var ny = y + dy;
          for (var dx = -1; dx <= 1; dx += 1, k += 1) {
            var nx = x + dx;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            sum += gray[ny * w + nx] * kernel[k];
            weight += kernel[k];
          }
        }
        out[y * w + x] = sum / weight;
      }
    }
    return out;
  }

  DIP.filters = { average: boxFilter, median: medianFilter, gaussian: gaussianBlur };

  /* ------------------------------------------------------------ edges/hough */
  function blur5(gray, w, h) {
    var k = [1, 4, 6, 4, 1];
    var temp = new Float32Array(w * h);
    var out = new Uint8ClampedArray(w * h);
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var sum = 0;
        var weight = 0;
        for (var i = -2; i <= 2; i += 1) {
          var nx = x + i;
          if (nx < 0 || nx >= w) continue;
          sum += gray[y * w + nx] * k[i + 2];
          weight += k[i + 2];
        }
        temp[y * w + x] = sum / weight;
      }
    }
    for (var yy = 0; yy < h; yy += 1) {
      for (var xx = 0; xx < w; xx += 1) {
        var s = 0;
        var wt = 0;
        for (var j = -2; j <= 2; j += 1) {
          var ny = yy + j;
          if (ny < 0 || ny >= h) continue;
          s += temp[ny * w + xx] * k[j + 2];
          wt += k[j + 2];
        }
        out[yy * w + xx] = s / wt;
      }
    }
    return out;
  }

  DIP.canny = function (gray, w, h, threshold) {
    var smooth = blur5(gray, w, h);
    var mag = new Float32Array(w * h);
    var dir = new Uint8Array(w * h);
    var gx;
    var gy;
    var x;
    var y;
    for (y = 1; y < h - 1; y += 1) {
      for (x = 1; x < w - 1; x += 1) {
        var p = y * w + x;
        gx =
          -smooth[p - w - 1] + smooth[p - w + 1] -
          2 * smooth[p - 1] + 2 * smooth[p + 1] -
          smooth[p + w - 1] + smooth[p + w + 1];
        gy =
          smooth[p - w - 1] + 2 * smooth[p - w] + smooth[p - w + 1] -
          smooth[p + w - 1] - 2 * smooth[p + w] - smooth[p + w + 1];
        mag[p] = Math.sqrt(gx * gx + gy * gy) / 2;
        var angle = (Math.atan2(gy, gx) * 180) / Math.PI;
        if (angle < 0) angle += 180;
        if (angle < 22.5 || angle >= 157.5) dir[p] = 0;
        else if (angle < 67.5) dir[p] = 1;
        else if (angle < 112.5) dir[p] = 2;
        else dir[p] = 3;
      }
    }
    var thin = new Float32Array(w * h);
    for (y = 1; y < h - 1; y += 1) {
      for (x = 1; x < w - 1; x += 1) {
        var idx = y * w + x;
        var m = mag[idx];
        if (m <= 0) continue;
        var a = mag[idx - 1];
        var b = mag[idx + 1];
        if (dir[idx] === 1) {
          a = mag[idx - w + 1];
          b = mag[idx + w - 1];
        } else if (dir[idx] === 2) {
          a = mag[idx - w];
          b = mag[idx + w];
        } else if (dir[idx] === 3) {
          a = mag[idx - w - 1];
          b = mag[idx + w + 1];
        }
        if (m >= a && m >= b) thin[idx] = m;
      }
    }
    var high = threshold;
    var low = threshold * 0.4;
    var mask = new Uint8Array(w * h);
    var stack = new Int32Array(w * h + 1);
    var top = 0;
    for (var i = 0; i < thin.length; i += 1) {
      if (thin[i] >= high) {
        mask[i] = 1;
        stack[top += 1] = i;
      }
    }
    while (top > 0) {
      var q = stack[top -= 1];
      var qx = q % w;
      var qy = (q - qx) / w;
      for (var dy = -1; dy <= 1; dy += 1) {
        for (var dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          var nx2 = qx + dx;
          var ny2 = qy + dy;
          if (nx2 < 0 || nx2 >= w || ny2 < 0 || ny2 >= h) continue;
          var r = ny2 * w + nx2;
          if (mask[r] || thin[r] < low) continue;
          mask[r] = 1;
          stack[top += 1] = r;
        }
      }
    }
    return mask;
  };

  function drawLineThick(data, w, h, x0, y0, x1, y1, rgb, width) {
    var steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2;
    if (!steps) return;
    for (var i = 0; i <= steps; i += 1) {
      var t = i / steps;
      var x = Math.round(x0 + (x1 - x0) * t);
      var y = Math.round(y0 + (y1 - y0) * t);
      for (var dy = -width; dy <= width; dy += 1) {
        for (var dx = -width; dx <= width; dx += 1) {
          if (dx * dx + dy * dy > width * width) continue;
          var nx = x + dx;
          var ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          var p = (ny * w + nx) * 4;
          data[p] = rgb[0];
          data[p + 1] = rgb[1];
          data[p + 2] = rgb[2];
        }
      }
    }
  }

  DIP.hough = function (gray, w, h, threshold, count) {
    var maxSide = Math.max(w, h);
    var scale = maxSide > 340 ? 340 / maxSide : 1;
    var sw = Math.max(8, Math.round(w * scale));
    var sh = Math.max(8, Math.round(h * scale));
    var small = new Uint8ClampedArray(sw * sh);
    for (var y = 0; y < sh; y += 1) {
      var sy = Math.min(h - 1, Math.round((y + 0.5) / scale - 0.5));
      for (var x = 0; x < sw; x += 1) {
        var sx = Math.min(w - 1, Math.round((x + 0.5) / scale - 0.5));
        small[y * sw + x] = gray[sy * w + sx];
      }
    }
    var edges = DIP.canny(small, sw, sh, threshold);
    var thetaCount = 180;
    var diag = Math.ceil(Math.sqrt(sw * sw + sh * sh));
    var rhoCount = diag * 2 + 1;
    var acc = new Uint32Array(thetaCount * rhoCount);
    var cos = new Float64Array(thetaCount);
    var sin = new Float64Array(thetaCount);
    var t;
    for (t = 0; t < thetaCount; t += 1) {
      var rad = (t * Math.PI) / 180;
      cos[t] = Math.cos(rad);
      sin[t] = Math.sin(rad);
    }
    var edgeCount = 0;
    for (y = 0; y < sh; y += 1) {
      for (x = 0; x < sw; x += 1) {
        if (!edges[y * sw + x]) continue;
        edgeCount += 1;
        for (t = 0; t < thetaCount; t += 1) {
          var rho = Math.round(x * cos[t] + y * sin[t]) + diag;
          acc[t * rhoCount + rho] += 1;
        }
      }
    }
    var peaks = [];
    var maxVote = 0;
    var i;
    for (i = 0; i < acc.length; i += 1) if (acc[i] > maxVote) maxVote = acc[i];
    var floor = Math.max(8, maxVote * 0.35);
    for (i = 0; i < acc.length; i += 1) {
      if (acc[i] >= floor) peaks.push({ i: i, votes: acc[i] });
    }
    peaks.sort(function (a, b) {
      return b.votes - a.votes;
    });
    var chosen = [];
    for (i = 0; i < peaks.length && chosen.length < count; i += 1) {
      var ti = Math.floor(peaks[i].i / rhoCount);
      var ri = peaks[i].i % rhoCount;
      var ok = true;
      for (var c = 0; c < chosen.length; c += 1) {
        var dt = Math.abs(chosen[c].t - ti);
        dt = Math.min(dt, thetaCount - dt);
        if (dt <= 5 && Math.abs(chosen[c].r - ri) <= 8) {
          ok = false;
          break;
        }
      }
      if (ok) chosen.push({ t: ti, r: ri, votes: peaks[i].votes });
    }
    var out = { w: w, h: h, data: new Uint8ClampedArray(w * h * 4) };
    var source = DIP.clone({ w: w, h: h, data: DIP.rgba(gray, w, h).data });
    out.data.set(source.data);
    var inverse = 1 / scale;
    var length = Math.sqrt(w * w + h * h);
    var angles = [];
    for (i = 0; i < chosen.length; i += 1) {
      var theta = (chosen[i].t * Math.PI) / 180;
      var rhoValue = chosen[i].r - diag;
      var cx = rhoValue * Math.cos(theta) * inverse;
      var cy = rhoValue * Math.sin(theta) * inverse;
      var dx = -Math.sin(theta) * length;
      var dy = Math.cos(theta) * length;
      drawLineThick(out.data, w, h, cx - dx, cy - dy, cx + dx, cy + dy, [255, 92, 60], 1);
      angles.push(chosen[i].t);
    }
    return { rgba: out, peaks: chosen.length, angles: angles, edgeCount: edgeCount, maxVote: maxVote };
  };

  /* ---------------------------------------------------------- shape matching */
  function components(mask, w, h) {
    var seen = new Uint8Array(w * h);
    var list = [];
    var queue = new Int32Array(w * h + 1);
    for (var start = 0; start < mask.length; start += 1) {
      if (!mask[start] || seen[start]) continue;
      var head = 0;
      var tail = 0;
      queue[tail += 1] = start;
      seen[start] = 1;
      var area = 0;
      var boundary = [];
      while (head < tail) {
        var p = queue[head += 1];
        area += 1;
        var x = p % w;
        var y = (p - x) / w;
        var edge =
          x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
          !mask[p - 1] || !mask[p + 1] || !mask[p - w] || !mask[p + w];
        if (edge) boundary.push([x, y]);
        for (var dy = -1; dy <= 1; dy += 1) {
          for (var dx = -1; dx <= 1; dx += 1) {
            if (!dx && !dy) continue;
            var nx = x + dx;
            var ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            var q = ny * w + nx;
            if (!mask[q] || seen[q]) continue;
            seen[q] = 1;
            queue[tail += 1] = q;
          }
        }
      }
      list.push({ area: area, boundary: boundary });
    }
    return list;
  }

  DIP.circularity = function (mask, w, h) {
    var parts = components(mask, w, h);
    if (!parts.length) return null;
    var best = parts[0];
    for (var i = 1; i < parts.length; i += 1) if (parts[i].area > best.area) best = parts[i];
    var pts = best.boundary;
    if (pts.length < 2) return null;
    var maxD = 0;
    for (var a = 0; a < pts.length; a += 1) {
      for (var b = a + 1; b < pts.length; b += 1) {
        var ddx = pts[a][0] - pts[b][0];
        var ddy = pts[a][1] - pts[b][1];
        var d = ddx * ddx + ddy * ddy;
        if (d > maxD) maxD = d;
      }
    }
    if (!maxD) return null;
    var L = Math.sqrt(maxD);
    return {
      rc: (2 * Math.sqrt(best.area) * Math.sqrt(Math.PI)) / L,
      area: best.area,
      diameter: L,
      parts: parts.length,
    };
  };

  /* --------------------------------------------------------------- dispatch */
  function psnr(a, b) {
    var mse = 0;
    for (var i = 0; i < a.length; i += 1) {
      var d = a[i] - b[i];
      mse += d * d;
    }
    mse /= a.length;
    if (mse <= 0) return null;
    return 10 * Math.log10((255 * 255) / mse);
  }

  function maskOf(gray, t) {
    var m = new Uint8Array(gray.length);
    var ink = 0;
    for (var i = 0; i < gray.length; i += 1) {
      if (gray[i] > t) {
        m[i] = 1;
        ink += 1;
      }
    }
    return { mask: m, ink: ink };
  }

  function maskMeta(mask) {
    var ink = 0;
    for (var i = 0; i < mask.length; i += 1) ink += mask[i] ? 1 : 0;
    return { ink: ink, percent: (100 * ink) / mask.length };
  }

  DIP.apply = function (op, img, gray, params, cached) {
    var w = img.w;
    var h = img.h;
    var p = params || {};
    var hist = (cached && cached.hist) || DIP.histogram(gray);
    var otsu = (cached && cached.otsu != null) ? cached.otsu : DIP.otsu(hist);
    var maskThreshold = p.t != null ? p.t : otsu;
    var started = (typeof performance !== "undefined" ? performance.now() : Date.now());
    var result = { rgba: null, meta: {}, mask: null, gray: null };
    var mask;
    var ink;
    var shaped;

    switch (op) {
      case "gray":
        result.gray = gray;
        result.rgba = DIP.rgba(gray, w, h);
        result.meta.note = "luma = 0.299R + 0.587G + 0.114B";
        break;

      case "channel":
        result.gray = DIP.channel(img, p.channel || 0);
        result.rgba = DIP.rgba(result.gray, w, h);
        result.meta.channel = ["Red", "Green", "Blue"][p.channel || 0];
        break;

      case "hsv":
        result.gray = DIP.hsvChannel(img, p.channel || 0);
        result.rgba = DIP.rgba(result.gray, w, h);
        result.meta.channel = ["Hue", "Saturation", "Value"][p.channel || 0];
        break;

      case "threshold":
      case "otsu":
      case "kittler":
      case "yen": {
        var threshold;
        if (op === "otsu") threshold = otsu;
        else if (op === "kittler") threshold = DIP.kittler(gray);
        else if (op === "yen") threshold = DIP.yen(gray);
        else threshold = p.t == null ? 128 : p.t;
        mask = new Uint8Array(gray.length);
        ink = 0;
        for (var i = 0; i < gray.length; i += 1) {
          if (gray[i] > threshold) {
            mask[i] = 1;
            ink += 1;
          }
        }
        result.mask = mask;
        result.rgba = DIP.binaryRGBA(mask, w, h);
        result.meta.threshold = threshold;
        result.meta.ink = ink;
        result.meta.percent = (100 * ink) / gray.length;
        if (op === "kittler" && (threshold >= 255 || threshold <= 1)) {
          result.meta.warning = "The archive's Kittler criterion degenerates on this histogram — the mask is nearly empty. The Lab 8 plate records the same failure.";
        }
        break;
      }

      case "adaptive": {
        var adaptive = DIP.adaptive(gray, w, h, p.window || 51, p.offset == null ? 10 : p.offset);
        result.mask = adaptive.mask;
        result.rgba = DIP.binaryRGBA(adaptive.mask, w, h);
        result.meta.window = p.window || 51;
        result.meta.offset = p.offset == null ? 10 : p.offset;
        result.meta.ink = adaptive.ink;
        result.meta.percent = (100 * adaptive.ink) / gray.length;
        break;
      }

      case "band": {
        var lo = p.low == null ? 94 : p.low;
        var hi = p.high == null ? 150 : p.high;
        if (lo > hi) {
          var swap = lo;
          lo = hi;
          hi = swap;
        }
        var bandMask = new Uint8Array(gray.length);
        var bandInk = 0;
        for (var bi = 0; bi < gray.length; bi += 1) {
          if (gray[bi] >= lo && gray[bi] <= hi) {
            bandMask[bi] = 1;
            bandInk += 1;
          }
        }
        result.mask = bandMask;
        result.rgba = DIP.binaryRGBA(bandMask, w, h);
        result.meta.low = lo;
        result.meta.high = hi;
        result.meta.ink = bandInk;
        result.meta.percent = (100 * bandInk) / gray.length;
        break;
      }

      case "erode":
      case "dilate":
      case "open":
      case "close": {
        var shape = p.shape || "square";
        var size = p.size || 3;
        var iterations = p.iterations || 1;
        var grayOut;
        if (img.color) {
          var base = img;
          for (var pass = 0; pass < iterations; pass += 1) {
            if (op === "erode") base = morphRGBA(base, shape, size, false);
            else if (op === "dilate") base = morphRGBA(base, shape, size, true);
            else if (op === "open") base = morphRGBA(morphRGBA(base, shape, size, false), shape, size, true);
            else base = morphRGBA(morphRGBA(base, shape, size, true), shape, size, false);
          }
          result.rgba = base;
          result.gray = DIP.gray(base);
        } else {
          var g = gray;
          for (var round = 0; round < iterations; round += 1) {
            if (op === "erode") g = DIP.morph(g, w, h, shape, size, false, 1);
            else if (op === "dilate") g = DIP.morph(g, w, h, shape, size, true, 1);
            else if (op === "open") g = DIP.morph(DIP.morph(g, w, h, shape, size, false, 1), w, h, shape, size, true, 1);
            else g = DIP.morph(DIP.morph(g, w, h, shape, size, true, 1), w, h, shape, size, false, 1);
          }
          result.gray = g;
          result.rgba = DIP.rgba(g, w, h);
        }
        result.meta.shape = shape;
        result.meta.size = size;
        result.meta.iterations = iterations;
        break;
      }

      case "gradient":
      case "tophat":
      case "bothat": {
        var se = DIP.seOffsets(p.shape || "square", p.size || 3);
        var er = morphGray(gray, w, h, se, false, 1);
        var di = morphGray(gray, w, h, se, true, 1);
        if (op === "gradient") {
          shaped = new Uint8ClampedArray(gray.length);
          for (var j = 0; j < gray.length; j += 1) shaped[j] = di[j] - er[j];
          result.meta.note = "dilation − erosion";
        } else {
          shaped = new Uint8ClampedArray(gray.length);
          if (op === "tophat") {
            var opened = morphGray(er, w, h, se, true, 1);
            for (var k = 0; k < gray.length; k += 1) shaped[k] = gray[k] - opened[k];
            result.meta.note = "source − opening";
          } else {
            var closed = morphGray(di, w, h, se, false, 1);
            for (var m = 0; m < gray.length; m += 1) shaped[m] = closed[m] - gray[m];
            result.meta.note = "closing − source";
          }
        }
        result.gray = stretch(shaped);
        result.rgba = DIP.rgba(result.gray, w, h);
        result.meta.shape = p.shape || "square";
        result.meta.size = p.size || 3;
        result.meta.stretched = true;
        break;
      }

      case "thin": {
        var binary = maskOf(gray, maskThreshold);
        mask = DIP.zhangSuen(binary.mask, w, h, p.iterations || 0);
        result.mask = mask;
        result.rgba = DIP.binaryRGBA(mask, w, h);
        result.meta.iterations = p.iterations || "until stable";
        break;
      }

      case "skeleton": {
        var bin = maskOf(gray, maskThreshold);
        mask = DIP.skeleton(bin.mask, w, h);
        result.mask = mask;
        result.rgba = DIP.binaryRGBA(mask, w, h);
        result.meta.note = "morphological skeleton (Lantuéjoul)";
        break;
      }

      case "fillholes": {
        var binf = maskOf(gray, maskThreshold);
        var filled = DIP.fillHoles(binf.mask, w, h);
        result.mask = filled.mask;
        result.rgba = DIP.binaryRGBA(filled.mask, w, h);
        result.meta.holes = filled.holes;
        break;
      }

      case "clearborder": {
        var binc = maskOf(gray, maskThreshold);
        var cleared = DIP.clearBorder(binc.mask, w, h);
        result.mask = cleared.mask;
        result.rgba = DIP.binaryRGBA(cleared.mask, w, h);
        result.meta.removed = cleared.removed;
        break;
      }

      case "hitmiss": {
        var binh = maskOf(gray, maskThreshold);
        var se1;
        var se2;
        var preset = p.preset || "isolated";
        if (preset === "diagA") {
          se1 = [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
          se2 = [[1, 0, 0], [0, 0, 0], [0, 0, 1]];
        } else if (preset === "diagB") {
          se1 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
          se2 = [[0, 0, 1], [0, 0, 0], [1, 0, 0]];
        } else if (preset === "horizontal") {
          se1 = [[0, 0, 0], [1, 1, 1], [0, 0, 0]];
          se2 = [[0, 1, 0], [0, 1, 0], [0, 1, 0]];
        } else if (preset === "vertical") {
          se1 = [[0, 1, 0], [0, 1, 0], [0, 1, 0]];
          se2 = [[1, 0, 1], [0, 0, 0], [1, 0, 1]];
        } else {
          se1 = [[0, 1, 0], [1, 1, 1], [0, 1, 0]];
          se2 = [[1, 0, 1], [0, 0, 0], [1, 0, 1]];
        }
        function offsetsOf(se) {
          var list = [];
          for (var yy = 0; yy < 3; yy += 1) for (var xx = 0; xx < 3; xx += 1) if (se[yy][xx]) list.push([xx - 1, yy - 1]);
          return list;
        }
        var fg = erodeBinary(binh.mask, w, h, offsetsOf(se1));
        var bg = erodeBinary(invertMask(binh.mask), w, h, offsetsOf(se2));
        mask = new Uint8Array(w * h);
        var hits = 0;
        for (var n = 0; n < mask.length; n += 1) {
          if (fg[n] && bg[n]) {
            mask[n] = 1;
            hits += 1;
          }
        }
        result.mask = mask;
        result.rgba = DIP.binaryRGBA(mask, w, h);
        result.meta.hits = hits;
        result.meta.preset = preset;
        break;
      }

      case "median":
      case "average":
      case "gaussian": {
        var size2 = p.size || 3;
        var filtered = op === "median" ? medianFilter(gray, w, h, size2)
          : op === "average" ? boxFilter(gray, w, h, size2)
          : gaussianBlur(gray, w, h);
        result.gray = filtered;
        result.rgba = DIP.rgba(filtered, w, h);
        result.meta.size = op === "gaussian" ? 3 : size2;
        result.meta.psnr = psnr(gray, filtered);
        break;
      }

      case "edges": {
        mask = DIP.canny(gray, w, h, p.t == null ? 80 : p.t);
        result.mask = mask;
        result.rgba = DIP.binaryRGBA(mask, w, h);
        result.meta.edgeThreshold = p.t == null ? 80 : p.t;
        break;
      }

      case "hough": {
        var hough = DIP.hough(gray, w, h, p.t == null ? 80 : p.t, p.lines || 8);
        result.rgba = hough.rgba;
        result.meta.peaks = hough.peaks;
        result.meta.angles = hough.angles;
        result.meta.edgeCount = hough.edgeCount;
        result.meta.edgeThreshold = p.t == null ? 80 : p.t;
        break;
      }

      default:
        result.rgba = DIP.rgba(gray, w, h);
        break;
    }

    if (result.mask) {
      var stats = maskMeta(result.mask);
      if (result.meta.ink == null) result.meta.ink = stats.ink;
      if (result.meta.percent == null) result.meta.percent = stats.percent;
    }
    if (result.gray && op !== "gradient" && op !== "tophat" && op !== "bothat" && op !== "gray") {
      result.meta.psnr = result.meta.psnr == null ? psnr(gray, result.gray) : result.meta.psnr;
    }
    result.meta.ms = (typeof performance !== "undefined" ? performance.now() : Date.now()) - started;
    result.meta.note = result.meta.note || "";
    return result;
  };

  DIP.classify = function (mask, w, h) {
    return DIP.circularity(mask, w, h);
  };

  window.DIP = DIP;
})();
