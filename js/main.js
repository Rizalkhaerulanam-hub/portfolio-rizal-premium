(() => {
  const D = document,
    B = D.body,
    $ = (s) => D.querySelector(s),
    $$ = (s) => [...D.querySelectorAll(s)];
  const rm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let seen = 0;
  try {
    seen = sessionStorage.getItem("rk_intro");
  } catch (e) {}
  const intro = $("#intro");
  function done() {
    if (done.d) return;
    done.d = 1;
    intro.classList.add("open");
    try {
      sessionStorage.setItem("rk_intro", "1");
    } catch (e) {}
    setTimeout(() => {
      B.classList.remove("lock");
      B.classList.add("ready");
    }, 550);
    setTimeout(() => intro.remove(), 1500);
  }
  if (!intro || seen || rm) {
    if (intro) intro.remove();
    B.classList.remove("lock");
    B.classList.add("ready");
  } else {
    const W = ["WEB", "DESAIN", "VIDEO", "FOTO", "DRONE", "RIZAL"],
      iw = $("#iw"),
      ic = $("#ic"),
      sm = $("#seam"),
      T = 3000,
      t0 = performance.now();
    let k = -1;
    (function f(t) {
      const p = Math.min((t - t0) / T, 1),
        e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      ic.textContent = String(Math.round(e * 100)).padStart(3, "0");
      sm.style.transform = "scaleX(" + e + ")";
      const n = Math.min(Math.floor(p * W.length), W.length - 1);
      if (n !== k) {
        k = n;
        iw.innerHTML = "<span>" + W[n] + "</span>";
      }
      if (p < 1 && !done.d) requestAnimationFrame(f);
      else setTimeout(done, 250);
    })(t0);
    $("#sk").onclick = done;
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "Enter") done();
    });
  }
  // tema
  const th = $("#th");
  th.onclick = () => {
    const r = document.documentElement,
      d = getComputedStyle(r).colorScheme === "dark";
    r.dataset.theme = d ? "light" : "dark";
    try {
      localStorage.setItem("rk_theme", r.dataset.theme);
    } catch (e) {}
  };
  // reveal + progress
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((x) => {
        if (x.isIntersecting) {
          x.target.classList.add("in");
          io.unobserve(x.target);
        }
      }),
    { threshold: 0.12 },
  );
  $$(".rv").forEach((e) => io.observe(e));
  const bar = $("#bar");
  addEventListener(
    "scroll",
    () => {
      const h = D.documentElement;
      bar.style.transform =
        "scaleX(" + h.scrollTop / (h.scrollHeight - h.clientHeight || 1) + ")";
    },
    { passive: true },
  );
  // jam Jakarta
  const fm = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  });
  const tick = () => {
    const s = fm.format(new Date()).replace(".", ":");
    const c = $("#clk");
    if (c) c.textContent = "Jakarta " + s + " WIB";
    $("#clk2").textContent = "Waktu setempat " + s + " WIB";
  };
  tick();
  setInterval(tick, 30000);
  // kursor + pratinjau proyek
  const cur = $(".cur"),
    pk = $(".peek"),
    pi = pk.firstElementChild;
  let mx = 0,
    my = 0,
    px = 0,
    py = 0,
    on = 0;
  addEventListener("pointermove", (e) => {
    mx = e.clientX;
    my = e.clientY;
    cur.style.transform =
      "translate(" +
      (mx - cur.offsetWidth / 2) +
      "px," +
      (my - cur.offsetHeight / 2) +
      "px)";
  });
  $$("a,button,.row").forEach((e) => {
    e.addEventListener("mouseenter", () => cur.classList.add("big"));
    e.addEventListener("mouseleave", () => cur.classList.remove("big"));
  });
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    $$("[data-pk]").forEach((r) => {
      r.addEventListener("mouseenter", () => {
        pi.src = r.querySelector("img").src;
        pk.style.opacity = 1;
        on = 1;
      });
      r.addEventListener("mouseleave", () => {
        pk.style.opacity = 0;
        on = 0;
      });
    });
    (function l() {
      px += (mx - px) * 0.14;
      py += (my - py) * 0.14;
      pk.style.transform =
        "translate(" +
        (px + 28) +
        "px," +
        (py - 90) +
        "px) rotate(" +
        (mx - px) * 0.04 +
        "deg)";
      requestAnimationFrame(l);
    })();
  }
  // sertifikat
  const cd = $("#cd");
  if (cd) {
    $$("[data-c]").forEach(
      (b) =>
        (b.onclick = () => {
          $("#ci").src = b.dataset.c;
          $("#ct").textContent = b.dataset.t;
          cd.showModal();
        }),
    );
    $("#cx").onclick = () => cd.close();
    cd.addEventListener("click", (e) => {
      if (e.target === cd) cd.close();
    });
  }
  // kontak
  if ($("#f")) {
    $("#cp").onclick = async function () {
      try {
        await navigator.clipboard.writeText("rizal.khaerul.anam@gmail.com");
        this.textContent = "Tersalin ✓";
      } catch (e) {
        this.textContent = "Salin manual ya";
      }
      setTimeout(() => (this.textContent = "Salin email"), 2200);
    };
    $("#f").onsubmit = (e) => {
      e.preventDefault();
      const d = new FormData(e.target),
        b =
          "Halo Rizal,\n\n" +
          d.get("m") +
          "\n\nSalam,\n" +
          d.get("n") +
          " (" +
          d.get("e") +
          ")";
      location.href =
        "mailto:rizal.khaerul.anam@gmail.com?subject=" +
        encodeURIComponent("Proyek dari " + d.get("n")) +
        "&body=" +
        encodeURIComponent(b);
    };
  }
  const pt = $(".pt"),
    mb = $("#mb"),
    mn = $("#mn");
  mb.onclick = () => {
    const o = mn.classList.toggle("open");
    B.classList.toggle("lock", o);
    mb.setAttribute("aria-expanded", o);
    mb.textContent = o ? "Tutup" : "Menu";
  };
  $$("a[href]").forEach((a) => {
    const h = a.getAttribute("href");
    if (
      !h ||
      h[0] === "#" ||
      /^(https?:|mailto:|tel:)/.test(h) ||
      /\.pdf$/.test(h) ||
      a.target === "_blank"
    )
      return;
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      pt.classList.add("go");
      setTimeout(
        () => {
          location.href = a.href;
        },
        rm ? 0 : 460,
      );
    });
  });
  addEventListener("pageshow", (e) => {
    if (e.persisted) {
      pt.classList.remove("go");
      mn.classList.remove("open");
      B.classList.remove("lock");
    }
  });
  // video proyek drone: deteksi orientasi + cadangan bila file belum ada
  const dv = $(".project-card video"),
    dc = dv && dv.closest(".project-card");
  if (dv) {
    const bad = () => dc.classList.add("novid"),
      ok = () => {
        dc.classList.remove("novid");
        dc.classList.toggle("vert", dv.videoHeight > dv.videoWidth);
      };
    dv.querySelector("source").addEventListener("error", bad);
    dv.addEventListener("loadedmetadata", ok);
    if (dv.readyState >= 1) ok();
    else if (dv.networkState === 3) bad();
  }
  // pemilih CV
  const cvd = $("#cvd"),
    cvb = $("#cvb");
  if (cvd && cvb) {
    cvb.onclick = () => cvd.showModal();
    $("#cvx").onclick = () => cvd.close();
    cvd.addEventListener("click", (e) => {
      if (e.target === cvd) cvd.close();
    });
  }
})();
