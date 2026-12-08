/* ============================================================================
   DIP / LABS — interface. Loads the engine, wires the bench, and renders the
   archive: modules, the circularity classifier, plates and reference cards.
   ========================================================================== */
(function () {
  "use strict";

  var DIP = window.DIP;
  var DATA = window.DIP_IMAGES;
  var CONTENT = window.DIP_CONTENT;
  if (!DIP || !DATA || !CONTENT) return;

  var $ = function (id) {
    return document.getElementById(id);
  };
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = {
    item: null,
    img: null,
    gray: null,
    hist: null,
    otsu: 0,
    op: "otsu",
    params: {},
    result: null,
    view: "split",
    cache: {},
    loadToken: 0,
    applyTimer: null,
    presets: [],
    modelWeights: null,
    queries: [],
  };

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function itemById(id) {
    for (var i = 0; i < DATA.items.length; i += 1) if (DATA.items[i].id === id) return DATA.items[i];
    return null;
  }

  function opDef(id) {
    for (var i = 0; i < CONTENT.ops.length; i += 1) if (CONTENT.ops[i].id === id) return CONTENT.ops[i];
    return CONTENT.ops[0];
  }

  function formatNumber(value, digits) {
    if (value == null || !isFinite(value)) return "—";
    return Number(value).toFixed(digits == null ? 1 : digits);
  }

  /* ------------------------------------------------------------- split control */
  function setSplit(stage, percent) {
    var pct = Math.max(0, Math.min(100, percent));
    stage.style.setProperty("--split", pct + "%");
    var slider = stage.querySelector('[role="slider"]');
    if (slider) slider.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function bindSplit(stage, initial) {
    if (!stage) return;
    var dragging = false;

    function positionFrom(e) {
      var rect = stage.getBoundingClientRect();
      var clientX = e.touches ? e.touches[0].clientX : e.clientX;
      return ((clientX - rect.left) / rect.width) * 100;
    }

    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button, a, select, input")) return;
      if (stage.classList.contains("is-result")) return;
      dragging = true;
      try {
        stage.setPointerCapture(e.pointerId);
      } catch (err) {}
      setSplit(stage, positionFrom(e));
      e.preventDefault();
    });

    stage.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      setSplit(stage, positionFrom(e));
    });

    function stop() {
      dragging = false;
    }
    stage.addEventListener("pointerup", stop);
    stage.addEventListener("pointercancel", stop);

    var slider = stage.querySelector('[role="slider"]');
    if (slider) {
      slider.addEventListener("keydown", function (e) {
        var now = parseFloat(slider.getAttribute("aria-valuenow") || "50");
        var next = null;
        if (e.key === "ArrowLeft") next = now - 2;
        else if (e.key === "ArrowRight") next = now + 2;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = 100;
        if (next == null) return;
        e.preventDefault();
        setSplit(stage, next);
      });
    }

    setSplit(stage, initial == null ? 50 : initial);
  }

  /* ------------------------------------------------------------------ histogram */
  function drawHistogram(canvas, hist, options) {
    if (!canvas || !hist) return;
    var opts = options || {};
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    var max = 0;
    var i;
    for (i = 0; i < 256; i += 1) if (hist[i] > max) max = hist[i];
    if (!max) return;

    var padBottom = 12;
    var usable = h - padBottom - 2;
    ctx.fillStyle = opts.dim ? "rgba(242,163,60,0.32)" : "rgba(242,163,60,0.62)";
    var barWidth = w / 256;
    for (i = 0; i < 256; i += 1) {
      if (!hist[i]) continue;
      var barHeight = Math.sqrt(hist[i] / max) * usable;
      ctx.fillRect(i * barWidth, h - padBottom - barHeight, Math.max(barWidth, 1), barHeight);
    }

    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - padBottom + 0.5);
    ctx.lineTo(w, h - padBottom + 0.5);
    ctx.stroke();

    ctx.font = "8px ui-monospace, monospace";
    ctx.fillStyle = "rgba(154,162,170,0.62)";
    [0, 64, 128, 192, 255].forEach(function (tick) {
      var x = (tick / 255) * (w - 1);
      var align = tick === 0 ? "left" : tick === 255 ? "right" : "center";
      ctx.textAlign = align;
      ctx.fillText(String(tick), x, h - 2);
    });

    function marker(value, color, label) {
      var x = (value / 255) * (w - 1);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash(label ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h - padBottom);
      ctx.stroke();
      ctx.setLineDash([]);
      if (label) {
        ctx.fillStyle = color;
        ctx.font = "8px ui-monospace, monospace";
        ctx.textAlign = x > w - 40 ? "right" : "left";
        ctx.fillText(label, x + (x > w - 40 ? -3 : 3), 9);
      }
    }

    var meta = opts.meta || {};
    if (meta.low != null && meta.high != null) {
      marker(meta.low, "#f2a33c", "lo");
      marker(meta.high, "#6fe3c4", "hi");
    } else if (meta.threshold != null) {
      marker(meta.threshold, "#6fe3c4", "τ " + Math.round(meta.threshold));
    }
  }

  /* -------------------------------------------------------------------- codegen */
  function seCode(shape, size) {
    if (shape === "hline") return 'strel("line", ' + size + ", 0)";
    if (shape === "vline") return 'strel("line", ' + size + ", 90)";
    if (shape === "diamond") return 'strel("diamond", ' + size + ")";
    return 'strel("square", ' + size + ")";
  }

  function matlabFor(op, item, p) {
    var file = item ? item.file : "image.png";
    var colour = item && item.mode === "colour";
    var lines = ['img = imread("' + file + '");'];
    var needsGray = !["channel", "hsv"].includes(op) && (colour || op === "gray");
    if (needsGray) lines.push("g = rgb2gray(img);");
    var g = needsGray ? "g" : "img";

    switch (op) {
      case "gray":
        lines.push("imshow(g);");
        break;
      case "channel":
        lines.push(["R", "G", "B"][p.channel || 0] + " = img(:,:," + ((p.channel || 0) + 1) + ");");
        lines.push("imshow(" + ["R", "G", "B"][p.channel || 0] + ");");
        break;
      case "hsv":
        lines.push("hsv = rgb2hsv(img);");
        lines.push("imshow(hsv(:,:," + ((p.channel || 0) + 1) + "));");
        break;
      case "threshold":
        lines.push("bw = imbinarize(g, " + Math.round(p.t) + "/255);");
        lines.push("imshow(bw);");
        break;
      case "otsu":
        lines.push("T = graythresh(g);          % " + (state.otsu || 0) + "/255");
        lines.push("bw = imbinarize(g, T);");
        lines.push("imshow(bw);");
        break;
      case "kittler":
        lines.push("T = clusterKittler(g)/255;");
        lines.push("bw = imbinarize(g, T);");
        lines.push("imshow(bw);");
        break;
      case "yen":
        lines.push("T = entropyYen(g)/255;");
        lines.push("bw = imbinarize(g, T);");
        lines.push("imshow(bw);");
        break;
      case "adaptive":
        lines.push('T = adaptthresh(g, 0.5, "NeighborhoodSize", [' + p.window + " " + p.window + "]);");
        lines.push("bw = imbinarize(g, T);");
        lines.push("imshow(bw);");
        break;
      case "band":
        lines.push("band = (g >= " + p.low + ") & (g <= " + p.high + ");");
        lines.push("imshow(band);");
        break;
      case "erode":
      case "dilate":
      case "open":
      case "close": {
        lines.push("se = " + seCode(p.shape, p.size) + ";");
        var call = { erode: "imerode", dilate: "imdilate", open: "imopen", close: "imclose" }[op];
        var passes = p.iterations || 1;
        if (passes > 1) {
          lines.push("out = " + g + ";");
          lines.push("for k = 1:" + passes + ", out = " + call + "(out, se); end");
        } else {
          lines.push("out = " + call + "(" + g + ", se);");
        }
        lines.push("imshow(out);");
        break;
      }
      case "gradient":
        lines.push("se = " + seCode(p.shape, p.size) + ";");
        lines.push("grad = imdilate(g, se) - imerode(g, se);");
        lines.push("imshow(grad, []);");
        break;
      case "tophat":
        lines.push("se = " + seCode(p.shape, p.size) + ";");
        lines.push("th = imtophat(g, se);");
        lines.push("imshow(th);");
        break;
      case "bothat":
        lines.push("se = " + seCode(p.shape, p.size) + ";");
        lines.push("bh = imbothat(g, se);");
        lines.push("imshow(bh);");
        break;
      case "thin":
        lines.push("bw = imbinarize(g);");
        lines.push('bw = bwmorph(bw, "thin", ' + (p.iterations ? p.iterations : "Inf") + ");");
        lines.push("imshow(bw);");
        break;
      case "skeleton":
        lines.push("bw = imbinarize(g);");
        lines.push('bw = bwmorph(bw, "skeleton", Inf);');
        lines.push("imshow(bw);");
        break;
      case "hitmiss": {
        var se = {
          isolated: ["[0 1 0; 1 1 1; 0 1 0]", "[1 0 1; 0 0 0; 1 0 1]"],
          diagA: ["[0 0 1; 0 1 0; 1 0 0]", "[1 0 0; 0 0 0; 0 0 1]"],
          diagB: ["[1 0 0; 0 1 0; 0 0 1]", "[0 0 1; 0 0 0; 1 0 0]"],
          horizontal: ["[0 0 0; 1 1 1; 0 0 0]", "[0 1 0; 0 1 0; 0 1 0]"],
          vertical: ["[0 1 0; 0 1 0; 0 1 0]", "[1 0 1; 0 0 0; 1 0 1]"],
        }[p.preset || "isolated"];
        lines.push("bw = imbinarize(g);");
        lines.push("B1 = " + se[0] + ";");
        lines.push("B2 = " + se[1] + ";");
        lines.push("hits = bwhitmiss(bw, B1, B2);");
        lines.push("imshow(hits);");
        break;
      }
      case "fillholes":
        lines.push("bw = imbinarize(g);");
        lines.push('bw = imfill(bw, "holes");');
        lines.push("imshow(bw);");
        break;
      case "clearborder":
        lines.push("bw = imbinarize(g);");
        lines.push("bw = imclearborder(bw);");
        lines.push("imshow(bw);");
        break;
      case "median":
        lines.push("out = medfilt2(" + g + ", [" + p.size + " " + p.size + "]);");
        lines.push("imshow(out);");
        break;
      case "average":
        lines.push('out = imfilter(' + g + ', fspecial("average", ' + p.size + "));");
        lines.push("imshow(out);");
        break;
      case "gaussian":
        lines.push("out = imgaussfilt(" + g + ", 1);");
        lines.push("imshow(out);");
        break;
      case "edges":
        lines.push('bw = edge(g, "Canny", ' + p.t + "/255);");
        lines.push("imshow(bw);");
        break;
      case "hough":
        lines.push('bw = edge(g, "Canny", ' + p.t + "/255);");
        lines.push("[H, theta, rho] = hough(bw);");
        lines.push("P = houghpeaks(H, " + p.lines + ");");
        lines.push("lines = houghlines(bw, theta, rho, P);");
        lines.push("imshow(img); hold on");
        lines.push("for k = 1:numel(lines)");
        lines.push("    xy = [lines(k).point1; lines(k).point2];");
        lines.push("    plot(xy(:,1), xy(:,2), \"r\", \"LineWidth\", 1.5);");
        lines.push("end");
        break;
      default:
        lines.push("imshow(" + g + ");");
        break;
    }
    return lines.join("\n");
  }

  function highlightMatlab(code) {
    var pattern =
      /(%[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|(\b(?:function|end|if|else|elseif|for|while|return|break|continue|switch|case|otherwise|try|catch|global|persistent)\b)/g;
    var out = "";
    var last = 0;
    var match;
    while ((match = pattern.exec(code))) {
      out += escapeHtml(code.slice(last, match.index));
      if (match[1]) out += '<span class="tok-com">' + escapeHtml(match[1]) + "</span>";
      else if (match[2]) out += '<span class="tok-str">' + escapeHtml(match[2]) + "</span>";
      else if (match[3]) out += '<span class="tok-num">' + escapeHtml(match[3]) + "</span>";
      else out += '<span class="tok-kw">' + escapeHtml(match[4]) + "</span>";
      last = match.index + match[0].length;
    }
    out += escapeHtml(code.slice(last));
    return out;
  }

  /* ----------------------------------------------------------------------- hero */
  function initHero() {
    var stage = $("hero-stage");
    var sourceCanvas = $("hero-source");
    var outputCanvas = $("hero-output");
    var histCanvas = $("hero-hist");
    if (!stage || !sourceCanvas || !outputCanvas) return;
    var item = itemById("lena") || DATA.items[0];

    DIP.loadImage(item.src)
      .then(function (img) {
        var gray = DIP.gray(img);
        var hist = DIP.histogram(gray);
        var otsu = DIP.otsu(hist);
        var result = DIP.apply("otsu", img, gray, {}, { hist: hist, otsu: otsu });

        [sourceCanvas, outputCanvas].forEach(function (canvas) {
          canvas.width = img.w;
          canvas.height = img.h;
        });
        sourceCanvas.getContext("2d").putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
        outputCanvas.getContext("2d").putImageData(new ImageData(result.rgba.data, img.w, img.h), 0, 0);

        stage.style.aspectRatio = img.w + " / " + img.h;
        stage.style.setProperty("--ar", img.w / img.h);
        if (histCanvas) {
          histCanvas.width = 300;
          histCanvas.height = 62;
          drawHistogram(histCanvas, hist, { meta: result.meta, dim: true });
        }

        $("hero-tau").textContent = "τ " + Math.round(result.meta.threshold);
        $("hero-ink").textContent = formatNumber(result.meta.percent, 1) + "%";
        $("hero-ms").textContent = formatNumber(result.meta.ms, 0) + " ms";

        bindSplit(stage, 0);
        if (!reduced) {
          var tweening = true;
          stage.addEventListener("pointerdown", function () {
            tweening = false;
          });
          var start = null;
          function step(ts) {
            if (!tweening) return;
            if (!start) start = ts;
            var k = Math.min(1, (ts - start) / 850);
            var eased = 1 - Math.pow(1 - k, 3);
            setSplit(stage, 54 * eased);
            if (k < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        } else {
          setSplit(stage, 54);
        }
      })
      .catch(function (err) {
        console.error(err);
        stage.innerHTML = '<p style="padding:24px;font-family:var(--mono);font-size:11px;color:var(--muted)">The portrait could not be loaded.</p>';
      });
  }

  /* ---------------------------------------------------------------------- bench */
  function buildRail() {
    var rail = $("image-rail");
    if (!rail) return;
    var html = "";
    DATA.groups.forEach(function (group) {
      var items = DATA.items.filter(function (item) {
        return item.group === group.id;
      });
      if (!items.length) return;
      html += '<div class="rail-group"><span class="rail-group-label">' + escapeHtml(group.label) + '</span><div class="rail-items">';
      items.forEach(function (item) {
        html +=
          '<button type="button" class="rail-item" data-image="' +
          item.id +
          '" aria-pressed="false" title="' +
          escapeHtml(item.note) +
          '">' +
          '<img src="' +
          item.src +
          '" alt="" loading="lazy" width="' +
          item.w +
          '" height="' +
          item.h +
          '">' +
          "<span>" +
          escapeHtml(item.label) +
          "</span></button>";
      });
      html += "</div></div>";
    });
    rail.innerHTML = html;
    $("source-count").textContent = String(DATA.items.length);

    rail.addEventListener("click", function (e) {
      var button = e.target.closest(".rail-item");
      if (!button) return;
      loadItem(button.getAttribute("data-image"));
    });
  }

  function markRail(id) {
    var buttons = document.querySelectorAll(".rail-item");
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-image") === id ? "true" : "false");
    }
  }

  function buildOpSelect() {
    var select = $("op-select");
    if (!select) return;
    var html = "";
    CONTENT.groups.forEach(function (group) {
      var ops = CONTENT.ops.filter(function (op) {
        return op.group === group.id;
      });
      if (!ops.length) return;
      html += '<optgroup label="' + escapeHtml(group.label) + '">';
      ops.forEach(function (op) {
        html += '<option value="' + op.id + '">' + escapeHtml(op.label) + "</option>";
      });
      html += "</optgroup>";
    });
    select.innerHTML = html;
    select.value = state.op;
    select.addEventListener("change", function () {
      state.op = select.value;
      state.params = defaultParams(opDef(state.op));
      $("op-desc").textContent = opDef(state.op).desc || "";
      buildParams();
      apply();
    });
  }

  function shapeOptions() {
    return [
      ["Square", "square"],
      ["Diamond", "diamond"],
      ["Horizontal line", "hline"],
      ["Vertical line", "vline"],
    ];
  }

  function sizeOptions(shape) {
    if (shape === "hline" || shape === "vline") return [3, 5, 7, 9, 11, 15, 21, 31, 41, 51, 71];
    return [3, 5, 7, 9, 11, 15];
  }

  function defaultParams(def) {
    var params = {};
    (def.params || []).forEach(function (p) {
      if (p.seShape) params[p.key] = "square";
      else if (p.seSize) params[p.key] = 3;
      else if (p.auto === "otsu") params[p.key] = state.otsu || 128;
      else if (p.type === "range") params[p.key] = p.value;
      else if (p.type === "select") params[p.key] = p.value;
    });
    return params;
  }

  function buildParams() {
    var box = $("params");
    if (!box) return;
    var def = opDef(state.op);
    var params = state.params;
    box.innerHTML = "";

    (def.params || []).forEach(function (p) {
      var wrap = document.createElement("div");
      wrap.className = "param";

      var head = document.createElement("div");
      head.className = "param-head";
      var label = document.createElement("span");
      label.className = "param-label";
      label.textContent = p.label;
      head.appendChild(label);

      if (p.type === "range") {
        var valueEl = document.createElement("span");
        valueEl.className = "param-value";
        valueEl.textContent = String(params[p.key]);
        head.appendChild(valueEl);

        if (p.auto === "otsu") {
          var auto = document.createElement("button");
          auto.type = "button";
          auto.className = "param-auto";
          auto.textContent = "Otsu";
          auto.addEventListener("click", function () {
            params[p.key] = state.otsu || 128;
            input.value = String(params[p.key]);
            valueEl.textContent = String(params[p.key]);
            scheduleApply(0);
          });
          head.appendChild(auto);
        }

        wrap.appendChild(head);

        var input = document.createElement("input");
        input.type = "range";
        input.min = String(p.min);
        input.max = String(p.max);
        input.step = String(p.step || 1);
        input.value = String(params[p.key]);
        input.setAttribute("aria-label", p.label);
        input.addEventListener("input", function () {
          params[p.key] = Number(input.value);
          valueEl.textContent = input.value;
          scheduleApply(80);
        });
        input.addEventListener("change", function () {
          params[p.key] = Number(input.value);
          valueEl.textContent = input.value;
          scheduleApply(0);
        });
        wrap.appendChild(input);

        var scale = document.createElement("div");
        scale.className = "range-scale";
        scale.innerHTML = "<span>" + p.min + "</span><span>" + p.max + "</span>";
        wrap.appendChild(scale);
      } else if (p.type === "select") {
        wrap.appendChild(head);

        var options;
        if (p.seShape) options = shapeOptions();
        else if (p.seSize) options = sizeOptions(params.shape || "square").map(function (n) {
          return [String(n), n];
        });
        else options = p.options || [];

        var selectWrap = document.createElement("div");
        selectWrap.className = "select-wrap";
        var select = document.createElement("select");
        select.className = "param-select";
        select.setAttribute("aria-label", p.label);
        var found = false;
        options.forEach(function (pair) {
          var option = document.createElement("option");
          option.value = String(pair[1]);
          option.textContent = String(pair[0]);
          if (String(pair[1]) === String(params[p.key])) found = true;
          select.appendChild(option);
        });
        if (!found && options.length) params[p.key] = options[0][1];
        select.value = String(params[p.key]);
        select.addEventListener("change", function () {
          var raw = select.value;
          params[p.key] = isNaN(Number(raw)) || raw === "" ? raw : Number(raw);
          if (p.seShape) {
            var sizes = sizeOptions(params.shape);
            if (sizes.indexOf(params.size) === -1) params.size = sizes[0];
            buildParams();
          }
          scheduleApply(0);
        });
        selectWrap.appendChild(select);
        var caret = document.createElement("span");
        caret.className = "select-caret";
        caret.setAttribute("aria-hidden", "true");
        caret.textContent = "▾";
        selectWrap.appendChild(caret);
        wrap.appendChild(selectWrap);
      }

      box.appendChild(wrap);
    });
  }

  function showLoading(on, message) {
    var overlay = $("stage-loading");
    if (!overlay) return;
    if (message) overlay.textContent = message;
    overlay.hidden = !on;
  }

  function ensureImage(id) {
    var item = itemById(id);
    if (!item) return Promise.resolve(false);
    if (state.item && state.item.id === item.id) return Promise.resolve(true);

    var token = (state.loadToken += 1);
    showLoading(true, "reading pixels…");

    var entry = state.cache[item.id];
    var ready = entry
      ? Promise.resolve(entry)
      : DIP.loadImage(item.src).then(function (img) {
          img.color = item.mode === "colour";
          var gray = DIP.gray(img);
          var hist = DIP.histogram(gray);
          var cached = { img: img, gray: gray, hist: hist, otsu: DIP.otsu(hist) };
          state.cache[item.id] = cached;
          return cached;
        });

    return ready
      .then(function (cached) {
        if (token !== state.loadToken) return false;
        state.item = item;
        state.img = cached.img;
        state.gray = cached.gray;
        state.hist = cached.hist;
        state.otsu = cached.otsu;
        $("bench-file").textContent = item.file;
        $("stage-title").textContent = item.file;
        $("frame-dim").textContent = item.w + " × " + item.h + " px";
        $("frame-note").textContent = item.note;
        markRail(item.id);
        return true;
      })
      .catch(function (err) {
        console.error(err);
        showLoading(false);
        return false;
      })
      .then(function (ok) {
        if (token === state.loadToken) showLoading(false);
        return ok;
      });
  }

  function loadItem(id) {
    ensureImage(id).then(function (ok) {
      if (!ok) return;
      state.params = defaultParams(opDef(state.op));
      buildParams();
      apply();
    });
  }

  function scheduleApply(delay) {
    clearTimeout(state.applyTimer);
    state.applyTimer = setTimeout(apply, delay == null ? 70 : delay);
  }

  function opShortLabel(op) {
    return (
      {
        gray: "luma",
        channel: "channel",
        hsv: "hsv",
        threshold: "threshold",
        otsu: "otsu",
        kittler: "kittler",
        yen: "yen",
        adaptive: "adaptive",
        band: "band-pass",
        erode: "erode",
        dilate: "dilate",
        open: "opening",
        close: "closing",
        gradient: "gradient",
        tophat: "top-hat",
        bothat: "bottom-hat",
        thin: "thinned",
        skeleton: "skeleton",
        hitmiss: "hit-or-miss",
        fillholes: "filled",
        clearborder: "cleared",
        median: "median",
        average: "average",
        gaussian: "gaussian",
        edges: "edges",
        hough: "hough",
      }[op] || op
    );
  }

  function resultBuffer(result) {
    if (result.rgba) return result.rgba.data || result.rgba;
    return DIP.rgba(state.gray, state.img.w, state.img.h).data;
  }

  function drawStage() {
    if (!state.img || !state.result) return;
    var img = state.img;
    var res = state.result;
    var sourceCanvas = $("canvas-source");
    var resultCanvas = $("canvas-result");

    if (sourceCanvas.width !== img.w || sourceCanvas.height !== img.h) {
      sourceCanvas.width = img.w;
      sourceCanvas.height = img.h;
      resultCanvas.width = img.w;
      resultCanvas.height = img.h;
    }

    sourceCanvas.getContext("2d").putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
    var buffer = resultBuffer(res);
    resultCanvas.getContext("2d").putImageData(new ImageData(buffer, img.w, img.h), 0, 0);

    var stage = $("stage");
    stage.style.setProperty("--ar", img.w / img.h);
    stage.style.aspectRatio = img.w + " / " + img.h;
    stage.classList.toggle("is-tiny", img.w < 120 || img.h < 80);
    $("stage-tag-right").textContent = opShortLabel(state.op);
  }

  function metricChip(label, value, accent) {
    return (
      '<span class="metric' +
      (accent ? " is-accent" : "") +
      '">' +
      escapeHtml(label) +
      " <b>" +
      escapeHtml(value) +
      "</b></span>"
    );
  }

  function renderMetrics() {
    var box = $("metrics");
    var result = state.result;
    if (!box || !result) return;
    var meta = result.meta || {};
    var op = state.op;
    var chips = [];

    if (meta.threshold != null) chips.push(metricChip("τ", String(Math.round(meta.threshold)) + "/255", true));
    if (meta.low != null && meta.high != null) {
      chips.push(metricChip("low", String(meta.low), true));
      chips.push(metricChip("high", String(meta.high), true));
    }
    if (meta.window != null) chips.push(metricChip("window", String(meta.window)));
    if (meta.offset != null) chips.push(metricChip("C", String(meta.offset)));
    if (meta.shape != null) chips.push(metricChip("se", meta.shape + " " + meta.size));
    else if (meta.size != null && op !== "median" && op !== "average") chips.push(metricChip("se", String(meta.size)));
    if (meta.iterations != null) chips.push(metricChip("passes", String(meta.iterations)));
    if (meta.channel != null) chips.push(metricChip("plane", meta.channel));
    if (meta.holes != null) chips.push(metricChip("holes", String(meta.holes)));
    if (meta.removed != null) chips.push(metricChip("removed", String(meta.removed) + " px"));
    if (meta.hits != null) chips.push(metricChip("hits", String(meta.hits) + " px"));
    if (meta.peaks != null) chips.push(metricChip("lines", String(meta.peaks), true));
    if (meta.edgeCount != null) chips.push(metricChip("edge px", String(meta.edgeCount)));
    if (meta.edgeThreshold != null) chips.push(metricChip("canny", String(meta.edgeThreshold)));
    if (meta.angles && meta.angles.length) {
      var seen = [];
      meta.angles.forEach(function (a) {
        if (seen.length < 4 && seen.indexOf(a) === -1) seen.push(a);
      });
      chips.push(metricChip("θ", seen.map(function (a) {
        return a + "°";
      }).join(" ")));
    }
    if (meta.percent != null) chips.push(metricChip("ink", formatNumber(meta.percent, 1) + "%"));
    if (meta.psnr != null) chips.push(metricChip("psnr", formatNumber(meta.psnr, 1) + " dB"));
    if (meta.stretched) chips.push(metricChip("view", "stretched"));
    chips.push(metricChip("time", formatNumber(meta.ms, 0) + " ms"));

    var html = chips.join("");
    if (meta.warning) {
      html += '<p class="metric-warning">' + escapeHtml(meta.warning) + "</p>";
    }
    box.innerHTML = html;

    drawHistogram($("histogram"), state.hist, { meta: meta });
  }

  function renderCode() {
    var code = matlabFor(state.op, state.item, state.params);
    state.code = code;
    $("matlab-code").innerHTML = highlightMatlab(code);
  }

  function apply() {
    clearTimeout(state.applyTimer);
    if (!state.img) return;
    var result = DIP.apply(state.op, state.img, state.gray, state.params, {
      hist: state.hist,
      otsu: state.otsu,
    });
    state.result = result;
    drawStage();
    renderMetrics();
    renderCode();
  }

  function setView(mode) {
    state.view = mode;
    var stage = $("stage");
    stage.classList.toggle("is-result", mode === "result");
    $("view-split").classList.toggle("is-on", mode !== "result");
    $("view-split").setAttribute("aria-pressed", mode !== "result" ? "true" : "false");
    $("view-result").classList.toggle("is-on", mode === "result");
    $("view-result").setAttribute("aria-pressed", mode === "result" ? "true" : "false");
    if (mode !== "result") setSplit(stage, 50);
  }

  function bindProbe() {
    var stage = $("stage");
    var probe = $("probe");
    if (!stage || !probe) return;

    stage.addEventListener("pointermove", function (e) {
      if (!state.img || !state.result) return;
      var rect = stage.getBoundingClientRect();
      var x = Math.floor(((e.clientX - rect.left) / rect.width) * state.img.w);
      var y = Math.floor(((e.clientY - rect.top) / rect.height) * state.img.h);
      if (x < 0 || y < 0 || x >= state.img.w || y >= state.img.h) return;
      var p = (y * state.img.w + x) * 4;
      var d = state.img.data;
      $("probe-xy").textContent = "x " + x + " · y " + y;
      $("probe-rgb").textContent = "rgb " + d[p] + " " + d[p + 1] + " " + d[p + 2];
      $("probe-gray").textContent = "gray " + state.gray[y * state.img.w + x];
      var out = "—";
      if (state.result.mask) out = state.result.mask[y * state.img.w + x] ? "ink" : "bg";
      else if (state.result.gray) out = String(state.result.gray[y * state.img.w + x]);
      else {
        var rgba = state.result.rgba && state.result.rgba.data;
        if (rgba) out = String(Math.round(0.2989 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]));
      }
      $("probe-out").textContent = "out " + out;
    });

    stage.addEventListener("pointerleave", function () {
      $("probe-xy").textContent = "x — · y —";
      $("probe-rgb").textContent = "rgb —";
      $("probe-gray").textContent = "gray —";
      $("probe-out").textContent = "out —";
    });
  }

  function downloadResult() {
    var canvas = $("canvas-result");
    if (!canvas) return;
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "dip-" + (state.item ? state.item.id : "image") + "-" + state.op + ".png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(link.href);
      }, 2000);
    }, "image/png");
  }

  function flashBench() {
    var bench = $("bench-app");
    if (!bench) return;
    bench.classList.add("is-flashing");
    setTimeout(function () {
      bench.classList.remove("is-flashing");
    }, 1200);
  }

  /* ------------------------------------------------------------------- copy ops */
  function copyText(text, button) {
    function done() {
      if (!button) return;
      var previous = button.textContent;
      button.textContent = "Copied";
      setTimeout(function () {
        button.textContent = previous;
      }, 1400);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        done();
      } catch (err) {}
      document.body.removeChild(area);
    }
  }

  /* -------------------------------------------------------------------- modules */
  function buildModules() {
    var host = $("module-list");
    if (!host) return;
    var repo = "https://github.com/umutalperencengiz/Digital-Image-Processing-Labs";
    var html = "";

    CONTENT.modules.forEach(function (module) {
      var presetButtons = (module.presets || [])
        .map(function (preset) {
          var index = state.presets.push(preset) - 1;
          return '<button type="button" class="preset" data-preset="' + index + '">' + escapeHtml(preset.label) + "</button>";
        })
        .join("");

      var fileLinks = (module.files || [])
        .map(function (file) {
          var name = file.split("/").pop();
          return (
            '<a class="file-link" href="assets/files/matlab/' +
            encodeURIComponent(name) +
            '" download>' +
            escapeHtml(file) +
            "</a>"
          );
        })
        .join("");

      html +=
        '<article class="module reveal">' +
        '<header class="module-head">' +
        '<span class="module-no">' +
        module.no +
        "</span>" +
        "<div>" +
        '<p class="kicker">' +
        escapeHtml(module.folder) +
        "</p>" +
        "<h3>" +
        escapeHtml(module.title) +
        "</h3>" +
        '<p class="module-tagline">' +
        escapeHtml(module.tagline) +
        "</p>" +
        "</div>" +
        '<a class="folder-link" href="' +
        repo +
        "/tree/main/" +
        encodeURIComponent(module.folder) +
        '" target="_blank" rel="noopener">' +
        escapeHtml(module.folder) +
        " ↗</a>" +
        "</header>" +
        '<div class="module-body">' +
        '<div class="module-copy">' +
        '<p class="module-blurb">' +
        escapeHtml(module.blurb) +
        "</p>" +
        '<ul class="concept-list">' +
        module.concepts
          .map(function (concept) {
            return "<li>" + escapeHtml(concept) + "</li>";
          })
          .join("") +
        "</ul>" +
        '<ol class="task-list">' +
        module.tasks
          .map(function (task) {
            return "<li>" + escapeHtml(task) + "</li>";
          })
          .join("") +
        "</ol>" +
        '<div class="preset-row">' +
        presetButtons +
        "</div>" +
        (module.note ? '<p class="module-note">' + escapeHtml(module.note) + "</p>" : "") +
        '<div class="file-row">' +
        fileLinks +
        "</div>" +
        '<details class="code-disclosure"><summary>' +
        escapeHtml(module.codeTitle) +
        "</summary><pre><code>" +
        highlightMatlab(module.code) +
        "</code></pre></details>" +
        "</div>" +
        '<figure class="module-figure">' +
        '<img src="' +
        module.figure.src +
        '" alt="' +
        escapeHtml(module.figure.alt) +
        '" loading="lazy" width="800" height="500">' +
        "<figcaption>" +
        escapeHtml(module.figure.caption) +
        "</figcaption>" +
        "</figure>" +
        "</div>" +
        "</article>";
    });

    host.innerHTML = html;
    host.addEventListener("click", function (e) {
      var button = e.target.closest("[data-preset]");
      if (!button) return;
      usePreset(Number(button.getAttribute("data-preset")));
    });
  }

  function usePreset(index) {
    var preset = state.presets[index];
    if (!preset) return;
    if (preset.action === "classify") {
      $("matching").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      runMatching(true);
      return;
    }
    ensureImage(preset.image || state.item.id).then(function (ok) {
      if (!ok) return;
      state.op = preset.op;
      state.params = defaultParams(opDef(state.op));
      Object.keys(preset.params || {}).forEach(function (key) {
        state.params[key] = preset.params[key];
      });
      $("op-select").value = state.op;
      $("op-desc").textContent = opDef(state.op).desc || "";
      buildParams();
      apply();
      $("bench").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      flashBench();
    });
  }

  /* ----------------------------------------------------------------- reference */
  function buildReference() {
    var host = $("reference-grid");
    if (!host) return;
    host.innerHTML = CONTENT.reference
      .map(function (card) {
        return (
          '<article class="ref-card">' +
          '<div class="ref-top"><span class="ref-tag">' +
          escapeHtml(card.tag) +
          "</span></div>" +
          "<h3>" +
          escapeHtml(card.title) +
          "</h3>" +
          "<p>" +
          escapeHtml(card.body) +
          "</p>" +
          '<div class="ref-formula">' +
          card.formula +
          "</div>" +
          '<div class="ref-matlab">' +
          escapeHtml(card.matlab) +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------- gallery */
  function buildGallery() {
    var host = $("gallery-grid");
    if (!host) return;
    host.innerHTML = CONTENT.gallery
      .map(function (plate, index) {
        return (
          '<button type="button" class="plate" data-plate="' +
          index +
          '">' +
          '<span class="plate-media"><img src="' +
          plate.src +
          '" alt="' +
          escapeHtml(plate.alt) +
          '" loading="lazy" width="800" height="560"></span>' +
          '<span class="plate-copy"><span class="plate-tag">' +
          escapeHtml(plate.tag) +
          '</span><span class="plate-cap">' +
          escapeHtml(plate.caption) +
          "</span></span></button>"
        );
      })
      .join("");
    host.addEventListener("click", function (e) {
      var button = e.target.closest("[data-plate]");
      if (!button) return;
      var plate = CONTENT.gallery[Number(button.getAttribute("data-plate"))];
      openLightbox(plate.src, plate.caption, plate.alt);
    });
  }

  var lightboxReturn = null;

  function openLightbox(src, caption, alt) {
    var box = $("lightbox");
    var img = $("lightbox-img");
    if (!box || !img) return;
    lightboxReturn = document.activeElement;
    img.src = src;
    img.alt = alt || caption || "";
    $("lightbox-cap").textContent = caption || "";
    box.hidden = false;
    document.body.classList.add("no-scroll");
    $("lightbox-close").focus();
  }

  function closeLightbox() {
    var box = $("lightbox");
    if (!box || box.hidden) return;
    box.hidden = true;
    document.body.classList.remove("no-scroll");
    if (lightboxReturn && lightboxReturn.focus) lightboxReturn.focus();
  }

  /* ------------------------------------------------------------------ matching */
  function measureShape(src) {
    return DIP.loadImage(src).then(function (img) {
      var gray = DIP.gray(img);
      var mask = new Uint8Array(gray.length);
      for (var i = 0; i < gray.length; i += 1) mask[i] = gray[i] > 127 ? 1 : 0;
      var measured = DIP.circularity(mask, img.w, img.h);
      img.data = null;
      return measured;
    });
  }

  function buildMatchPanel() {
    var modelHost = $("model-list");
    var queryHost = $("match-grid");
    if (!modelHost || !queryHost) return;

    modelHost.innerHTML = DATA.models
      .map(function (model) {
        return (
          '<div class="model-card">' +
          '<img src="' +
          model.src +
          '" alt="' +
          escapeHtml(model.label) +
          ' silhouette" loading="lazy">' +
          "<div><b>" +
          escapeHtml(model.label) +
          "</b><span>" +
          escapeHtml(model.note) +
          "</span></div>" +
          '<code id="w-' +
          model.id +
          '">…</code>' +
          "</div>"
        );
      })
      .join("");

    queryHost.innerHTML = DATA.queries
      .map(function (query, index) {
        return (
          '<button type="button" class="match-item" data-query="' +
          index +
          '">' +
          '<img src="' +
          query.src +
          '" alt="' +
          escapeHtml(query.file) +
          ' silhouette" loading="lazy">' +
          '<span class="match-meta"><span class="match-id">' +
          escapeHtml(query.file.replace(".gif", "")) +
          '</span><span class="chip loading">…</span></span>' +
          '<span class="match-rc"></span>' +
          "</button>"
        );
      })
      .join("");

    queryHost.addEventListener("click", function (e) {
      var button = e.target.closest("[data-query]");
      if (!button) return;
      var index = Number(button.getAttribute("data-query"));
      var query = DATA.queries[index];
      var result = state.queries[index];
      var caption = query.file + (result ? " · predicted " + result.label + " · Rc " + formatNumber(result.rc, 2) : "");
      openLightbox(query.src, caption, query.file + " silhouette");
    });
  }

  function runMatching(force) {
    if (!DATA.models || !DATA.queries) return;
    var summary = $("match-summary");
    if (summary) summary.textContent = "Measuring 21 silhouettes…";

    var modelPromise = state.modelWeights && !force
      ? Promise.resolve(state.modelWeights)
      : Promise.all(
          DATA.models.map(function (model) {
            return measureShape(model.src).then(function (measured) {
              return { id: model.id, label: model.label, rc: measured ? measured.rc : null };
            });
          })
        ).then(function (models) {
          state.modelWeights = models;
          return models;
        });

    modelPromise
      .then(function (models) {
        models.forEach(function (model) {
          var code = $("w-" + model.id);
          if (code) code.textContent = "Rc " + formatNumber(model.rc, 2);
        });
        return Promise.all(
          DATA.queries.map(function (query) {
            return measureShape(query.src).then(function (measured) {
              return measured;
            });
          })
        ).then(function (measuredList) {
          var counts = { apple: 0, bell: 0, hammer: 0 };
          var html = [];
          state.queries = measuredList.map(function (measured, index) {
            var rc = measured ? measured.rc : null;
            var best = null;
            var bestDistance = Infinity;
            models.forEach(function (model) {
              if (model.rc == null || rc == null) return;
              var distance = Math.abs(model.rc - rc);
              if (distance < bestDistance) {
                bestDistance = distance;
                best = model;
              }
            });
            var label = best ? best.id : null;
            if (label) counts[label] += 1;
            return { rc: rc, label: label, distance: bestDistance };
          });

          var cards = document.querySelectorAll("[data-query]");
          state.queries.forEach(function (entry, index) {
            var card = cards[index];
            if (!card) return;
            var chip = card.querySelector(".chip");
            var rcEl = card.querySelector(".match-rc");
            if (chip) {
              chip.className = "chip " + (entry.label || "loading");
              chip.textContent = entry.label || "—";
            }
            if (rcEl) rcEl.textContent = "Rc " + formatNumber(entry.rc, 2);
          });

          if (summary) {
            summary.innerHTML =
              "<b class=\"count-apple\">" +
              counts.apple +
              " apple</b> · <b class=\"count-bell\">" +
              counts.bell +
              " bell</b> · <b class=\"count-hammer\">" +
              counts.hammer +
              " hammer</b> across " +
              DATA.queries.length +
              " query frames.";
          }
        });
      })
      .catch(function (err) {
        console.error(err);
        if (summary) summary.textContent = "The classifier could not load its frames.";
      });
  }

  /* -------------------------------------------------------------------- chrome */
  function initChrome() {
    var header = document.querySelector(".site-head");
    var toggle = $("nav-toggle");
    var nav = $("site-nav");

    if (toggle && header) {
      toggle.addEventListener("click", function () {
        var open = header.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
    }
    if (nav && header) {
      nav.addEventListener("click", function (e) {
        if (e.target.closest("a")) {
          header.classList.remove("is-open");
          if (toggle) toggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    var sections = ["bench", "modules", "matching", "plates", "reference", "files"];
    if ("IntersectionObserver" in window) {
      var navObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var links = document.querySelectorAll(".site-nav a");
            for (var i = 0; i < links.length; i += 1) {
              links[i].classList.toggle("is-active", links[i].getAttribute("href") === "#" + entry.target.id);
            }
          });
        },
        { rootMargin: "-45% 0px -50% 0px" }
      );
      sections.forEach(function (id) {
        var section = $(id);
        if (section) navObserver.observe(section);
      });

      var revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-in");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px" }
      );
      document.querySelectorAll(".reveal").forEach(function (el) {
        revealObserver.observe(el);
      });
    } else {
      document.querySelectorAll(".reveal").forEach(function (el) {
        el.classList.add("is-in");
      });
    }

    var close = $("lightbox-close");
    if (close) close.addEventListener("click", closeLightbox);
    var box = $("lightbox");
    if (box) {
      box.addEventListener("click", function (e) {
        if (e.target === box) closeLightbox();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeLightbox();
    });

    var copyCode = $("copy-code");
    if (copyCode) {
      copyCode.addEventListener("click", function () {
        copyText(state.code || "", copyCode);
      });
    }
    var copyClone = $("copy-clone");
    if (copyClone) {
      copyClone.addEventListener("click", function () {
        var code = document.querySelector(".clone-command code");
        copyText(code ? code.textContent : "", copyClone);
      });
    }

    var reset = $("bench-reset");
    if (reset) {
      reset.addEventListener("click", function () {
        state.params = defaultParams(opDef(state.op));
        buildParams();
        setView("split");
        apply();
        flashBench();
      });
    }

    var download = $("bench-download");
    if (download) download.addEventListener("click", downloadResult);

    var viewSplit = $("view-split");
    var viewResult = $("view-result");
    if (viewSplit) viewSplit.addEventListener("click", function () {
      setView("split");
    });
    if (viewResult) viewResult.addEventListener("click", function () {
      setView("result");
    });

    var matchRun = $("match-run");
    if (matchRun) matchRun.addEventListener("click", function () {
      runMatching(true);
    });

    var provenance = $("provenance");
    if (provenance) provenance.textContent = CONTENT.provenance;
  }

  /* ---------------------------------------------------------------------- boot */
  function boot() {
    buildRail();
    buildOpSelect();
    buildModules();
    buildReference();
    buildGallery();
    buildMatchPanel();
    initChrome();
    initHero();

    var stage = $("stage");
    if (stage) bindSplit(stage, 50);
    bindProbe();

    $("op-desc").textContent = opDef(state.op).desc || "";
    loadItem("lena");
    runMatching(false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
