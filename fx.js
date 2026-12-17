// fx.js: snow, typed prompts and a tmux-style status line for cobalt
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. snow ---------- */
  function snow() {
    var canvas = document.createElement("canvas");
    canvas.id = "snow";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var flakes = [];
    var w, h, dpr;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // roughly one flake per 14,000 px², capped so big monitors stay cheap
      var target = Math.min(140, Math.round((w * h) / 14000));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    }

    function makeFlake(anywhere) {
      var r = Math.random() * 1.6 + 0.5;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -5,
        r: r,
        vy: r * 0.35 + Math.random() * 0.3, // bigger flakes fall a little faster
        sway: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.01 + 0.004,
        a: Math.random() * 0.5 + 0.3
      };
    }

    function tick() {
      if (document.documentElement.classList.contains("no-snow")) {
        ctx.clearRect(0, 0, w, h);
        setTimeout(function () { requestAnimationFrame(tick); }, 500); // idle until re-enabled
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.sway += f.swaySpeed;
        f.y += f.vy;
        f.x += Math.sin(f.sway) * 0.3;
        if (f.y > h + 5) {
          flakes[i] = makeFlake(false);
          continue;
        }
        if (f.x < -5) f.x = w + 5;
        if (f.x > w + 5) f.x = -5;
        ctx.globalAlpha = f.a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }

    ctx.fillStyle = "#fff";
    window.addEventListener("resize", resize);
    resize();
    ctx.fillStyle = "#fff";
    requestAnimationFrame(tick);
  }

  /* ---------- 4. prompts that type themselves ---------- */
  function typedPrompts() {
    var prompts = document.querySelectorAll(".prompt");
    var queue = [];

    prompts.forEach(function (p) {
      var last = p.lastChild;
      if (!last || last.nodeType !== 3) return; // footer prompt ends in the cursor span
      var idx = last.textContent.indexOf("» ");
      if (idx === -1) return;
      var cmd = last.textContent.slice(idx + 2);
      if (!cmd.trim()) return;
      last.textContent = last.textContent.slice(0, idx + 2);
      var span = document.createElement("span");
      span.className = "cmd";
      span.dataset.text = cmd;
      p.appendChild(span);
      queue.push(span);
    });

    function type(span) {
      var text = span.dataset.text;
      var i = 0;
      span.classList.add("typing");
      (function step() {
        span.textContent = text.slice(0, ++i);
        if (i < text.length) {
          setTimeout(step, 45 + Math.random() * 40);
        } else {
          setTimeout(function () { span.classList.remove("typing"); }, 400);
        }
      })();
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          io.unobserve(e.target);
          type(e.target);
        }
      });
    }, { threshold: 1 });

    queue.forEach(function (s) { io.observe(s); });
  }

  /* ---------- 5. tmux-style status line ---------- */
  function statusLine() {
    var footer = document.querySelector("footer");
    if (!footer) return;
    var el = document.createElement("p");
    el.className = "status";
    footer.appendChild(el);

    var start = Date.now();
    var fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Denver",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short"
    });

    function up(ms) {
      var s = Math.floor(ms / 1000);
      var h = Math.floor(s / 3600);
      var m = Math.floor((s % 3600) / 60);
      return (h ? h + "h " : "") + m + "m " + (s % 60) + "s";
    }

    // build the bar once; only the uptime and clock text change every second
    el.innerHTML =
      '<span class="seg">[cobalt]</span> ' +
      '<span class="seg dim" id="st-up"></span> ' +
      '<span class="seg" id="st-games"></span> ' +
      '<span class="seg" id="st-clock"></span>';
    var upEl = el.querySelector("#st-up");
    var clockEl = el.querySelector("#st-clock");
    var gamesEl = el.querySelector("#st-games");

    function render() {
      if (typeof GAMES !== "undefined") gamesEl.textContent = GAMES.length + " games";
      upEl.textContent = "up " + up(Date.now() - start);
      clockEl.textContent = fmt.format(new Date());
    }

    render();
    setInterval(render, 1000);
  }

  statusLine();
  if (!reduceMotion) {
    snow();
    typedPrompts();
  }
})();
