/* ==========================================================
   photographer.js — Galeri Fotografi Privat, Google Drive API,
   & Pengajuan Izin Berbasis Role (RBAC)
   ========================================================== */
(() => {
  "use strict";

  const auth = window.PortfolioAuth;
  const sb = auth?.sb;
  const $ = (id) => document.getElementById(id);

  const DRIVE_CACHE_TTL_MS = 5 * 60 * 1000;

  const ROLE_LABEL = {
    FEMALE: "Perempuan",
    MALE: "Laki-laki",
    PUBLIC: "Umum",
    PENDING: "Menunggu verifikasi",
    REJECTED: "Ditolak",
    REVOKED: "Dicabut",
    NONE: "Belum memiliki izin",
  };

  function escapeHtml(v = "") {
    return String(v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&",
          "<": "<",
          ">": ">",
          '"': """,
          "'": "'",
        })[c],
    );
  }

  function status(el, text, kind = "wait") {
    if (!el) return;
    el.textContent = text;
    el.className = `status show ${kind}`;
  }

  function configured() {
    return Boolean(auth?.isSupabaseConfigured?.());
  }

  function driveConfigReady() {
    return Boolean(auth?.isDriveConfigured?.());
  }

  function getAllowedDriveFoldersFromRole(role) {
    return auth?.getAllowedDriveFoldersFromRole
      ? auth.getAllowedDriveFoldersFromRole(role)
      : [];
  }

  function buildDriveImageUrl(file) {
    if (file.thumbnailLink) {
      return file.thumbnailLink.replace(/=s\d+$/, "=s1200");
    }
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w1200`;
  }

  function buildDriveFallbackUrl(fileId) {
    return `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}`;
  }

  async function fetchGoogleDriveFiles(folderId) {
    const cacheKey = `drive_gallery_${folderId}`;
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (
          Date.now() - cached.ts < DRIVE_CACHE_TTL_MS &&
          Array.isArray(cached.files)
        ) {
          return cached.files;
        }
      }
    } catch (_) {}

    const url = new URL("https://www.googleapis.com/drive/v3/files");
    url.searchParams.set(
      "q",
      `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`,
    );
    url.searchParams.set(
      "fields",
      "files(id,name,mimeType,webViewLink,thumbnailLink)",
    );
    url.searchParams.set("pageSize", "100");
    url.searchParams.set("orderBy", "createdTime desc");
    url.searchParams.set("key", auth.GOOGLE_DRIVE_API_KEY);
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    url.searchParams.set("corpora", "allDrives");

    const response = await fetch(url.toString());
    if (!response.ok) {
      let detail = "";
      try {
        const errJson = await response.json();
        detail = errJson?.error?.message ? `: ${errJson.error.message}` : "";
      } catch (_) {
        detail = "";
      }
      throw new Error(`Gagal memuat folder Drive (${response.status})${detail}`);
    }

    const json = await response.json();
    const files = (json.files || []).filter((file) =>
      file.mimeType?.startsWith("image/"),
    );

    try {
      sessionStorage.setItem(
        cacheKey,
        JSON.stringify({ ts: Date.now(), files }),
      );
    } catch (_) {}

    return files;
  }

  function renderDriveGallery(files) {
    const grid = $("galleryGrid");
    if (!grid) return;

    if (!files.length) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Belum ada foto.</strong><p class="muted">Folder Drive belum dipublikasikan atau belum berisi file gambar.</p></div></div>';
      return;
    }

    grid.innerHTML = files
      .map((file) => {
        const primarySrc = escapeHtml(buildDriveImageUrl(file));
        const fallbackSrc = escapeHtml(buildDriveFallbackUrl(file.id));
        const altText = escapeHtml(file.name || "Foto portfolio");
        return `
        <figure class="gallery-item">
          <img
            src="${primarySrc}"
            data-fallback="${fallbackSrc}"
            alt="${altText}"
            loading="lazy"
            decoding="async"
            onerror="if (!this.dataset.triedFallback) { this.dataset.triedFallback = '1'; this.src = this.dataset.fallback; }"
          >
        </figure>`;
      })
      .join("");
  }

  async function loadDriveGallery(role) {
    const grid = $("galleryGrid");
    if (!grid) return;

    if (!role || role === "NONE" || role === "PENDING") {
      grid.innerHTML =
        '<div class="locked"><div><strong>Galeri terkunci</strong><p class="muted">Akses belum disetujui admin.</p></div></div>';
      return;
    }

    grid.innerHTML =
      '<div class="locked"><div><strong>Memuat koleksi foto...</strong><p class="muted">Menyiapkan galeri sesuai izin akun Anda.</p></div></div>';

    const folderIds = getAllowedDriveFoldersFromRole(role);
    const seenIds = new Set();
    const allFiles = [];
    let fetchError = null;

    for (const folderId of folderIds) {
      if (!folderId) continue;
      try {
        const files = await fetchGoogleDriveFiles(folderId);
        for (const file of files) {
          if (!seenIds.has(file.id)) {
            seenIds.add(file.id);
            allFiles.push(file);
          }
        }
      } catch (err) {
        console.error("Drive gallery fetch failed:", err);
        fetchError = err;
      }
    }

    if (!allFiles.length && fetchError) {
      grid.innerHTML = `<div class="locked"><div><strong>Galeri Drive tidak bisa dibuka.</strong><p class="muted">${escapeHtml(fetchError.message)}. Pastikan folder Drive dibagikan publik (Viewer) dan HTTP referrer API key mengizinkan domain ini.</p></div></div>`;
      return;
    }

    renderDriveGallery(allFiles);
  }

  async function loadGallery(role) {
    const grid = $("galleryGrid");
    if (!grid) return;

    if (!role || role === "NONE" || role === "PENDING") {
      grid.innerHTML =
        '<div class="locked"><div><strong>Galeri terkunci</strong><p class="muted">Akses belum disetujui admin.</p></div></div>';
      return;
    }

    if (driveConfigReady()) {
      await loadDriveGallery(role);
      return;
    }

    const allowedRoles =
      role === "PUBLIC"
        ? ["PUBLIC", "MALE", "FEMALE"]
        : role === "MALE"
          ? ["MALE", "PUBLIC"]
          : role === "FEMALE"
            ? ["FEMALE", "PUBLIC"]
            : [];

    if (!allowedRoles.length) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Galeri terkunci</strong><p class="muted">Akses belum disetujui admin.</p></div></div>';
      return;
    }

    const { data, error } = await sb
      .from("photos")
      .select("id,title,access_role,display_url")
      .eq("is_published", true)
      .in("access_role", allowedRoles)
      .order("created_at", { ascending: false });

    if (error) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Gagal memuat galeri.</strong><p class="muted">Periksa konfigurasi Supabase.</p></div></div>';
      return;
    }

    if (!data?.length) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Belum ada foto.</strong><p class="muted">Koleksi untuk akses ini belum dipublikasikan.</p></div></div>';
      return;
    }

    grid.innerHTML = data
      .map(
        (p) => `
      <figure class="gallery-item">
        <img src="${escapeHtml(p.display_url)}" alt="${escapeHtml(p.title || "Foto portfolio")}" loading="lazy" decoding="async">
      </figure>`,
      )
      .join("");
  }

  async function refreshAccount() {
    const requestAccessPanel = $("requestAccessPanel");
    const toggleRequestAccessBtn = $("toggleRequestAccessBtn");
    const adminPortalBtn = $("adminPortalBtn");
    const topbarAdminBtn = $("topbarAdminBtn");

    if (!configured()) return;

    const { user, profile: p, profileError } =
      await auth.fetchCurrentUserAndProfile();

    if (!user) {
      $("loggedOut").style.display = "";
      $("accountPanel").classList.remove("show");
      if (requestAccessPanel) requestAccessPanel.style.display = "none";
      if (toggleRequestAccessBtn) toggleRequestAccessBtn.style.display = "none";
      if (adminPortalBtn) adminPortalBtn.style.display = "none";
      if (topbarAdminBtn) topbarAdminBtn.style.display = "none";
      return;
    }

    $("loggedOut").style.display = "none";
    $("accountPanel").classList.add("show");

    if (profileError) {
      if (requestAccessPanel) requestAccessPanel.style.display = "none";
      if (toggleRequestAccessBtn) toggleRequestAccessBtn.style.display = "none";
      status(
        $("accountStatus"),
        "Tidak dapat membaca status akun: " + profileError.message,
        "err",
      );
      return;
    }

    const isAdmin = Boolean(p?.is_admin);
    $("welcomeName").textContent =
      p?.full_name || user.user_metadata?.full_name || user.email || "Pengunjung";

    if (isAdmin) {
      $("accountRole").textContent =
        "Peran: Admin Studio · Akses penuh semua kategori galeri";
      status(
        $("accountStatus"),
        "Anda masuk sebagai Admin. Semua kategori galeri terbuka dan Anda dapat mengelola izin pengguna di Dashboard Admin.",
        "ok",
      );
      if (adminPortalBtn) adminPortalBtn.style.display = "inline-flex";
      if (topbarAdminBtn) topbarAdminBtn.style.display = "inline-flex";
      if (toggleRequestAccessBtn) toggleRequestAccessBtn.style.display = "none";
      if (requestAccessPanel) requestAccessPanel.style.display = "none";
      await loadGallery("PUBLIC");
      return;
    }

    $("accountRole").textContent =
      `Status: ${p?.status || "PENDING"} · Kategori: ${ROLE_LABEL[p?.access_role] || ROLE_LABEL.NONE}`;
    if (adminPortalBtn) adminPortalBtn.style.display = "none";
    if (topbarAdminBtn) topbarAdminBtn.style.display = "none";

    if (p?.status === "APPROVED") {
      if (requestAccessPanel) requestAccessPanel.style.display = "none";
      if (toggleRequestAccessBtn) toggleRequestAccessBtn.style.display = "none";
      status(
        $("accountStatus"),
        "Akses Anda sudah disetujui. Kategori tersimpan pada akun dan tidak dapat diganti oleh pengunjung.",
        "ok",
      );
      await loadGallery(p.access_role);
    } else if (p?.status === "REVOKED") {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        "Akses galeri Anda telah dicabut oleh admin. Anda dapat mengajukan permintaan baru di bawah.",
        "err",
      );
      await loadGallery("NONE");
    } else if (p?.status === "REJECTED") {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        "Permintaan akses Anda ditolak oleh admin. Silakan ajukan kembali dengan kategori yang sesuai.",
        "err",
      );
      await loadGallery("NONE");
    } else {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        p?.access_role && p.access_role !== "NONE"
          ? "Permintaan Anda sedang menunggu verifikasi admin."
          : "Akun aktif. Silakan ajukan kategori akses galeri pada formulir di bawah.",
        "wait",
      );
      await loadGallery("PENDING");
    }
  }

  $("googlePhotoLoginBtn")?.addEventListener("click", async () => {
    try {
      status($("authStatus"), "Mengalihkan ke login Google...", "wait");
      await auth.signInWithGoogle("/fotografer.html");
    } catch (err) {
      status($("authStatus"), err.message, "err");
    }
  });

  $("authForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!configured()) {
      return status($("authStatus"), "Supabase belum dikonfigurasi.", "err");
    }
    const email = $("email").value.trim();
    const password = $("password").value;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return status($("authStatus"), error.message, "err");
    status($("authStatus"), "Berhasil masuk.", "ok");
    await refreshAccount();
  });

  function renderPasswordToggle(button, isVisible) {
    const eyeSvg = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path>
        <circle cx="12" cy="12" r="3"></circle>
      </svg>`;
    const eyeOffSvg = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M3 3l18 18"></path>
        <path d="M10.6 10.6A2 2 0 0 0 13.4 13.4"></path>
        <path d="M9.1 5.5A11 11 0 0 1 12 5c6.5 0 10 7 10 7a16.8 16.8 0 0 1-4.3 5.2"></path>
        <path d="M6.2 6.2A16.7 16.7 0 0 0 2 12s3.5 7 10 7a11.3 11.3 0 0 0 5.5-1.5"></path>
      </svg>`;
    button.innerHTML = isVisible ? eyeOffSvg : eyeSvg;
    button.setAttribute(
      "aria-label",
      isVisible ? "Sembunyikan password" : "Tampilkan password",
    );
  }

  document.querySelectorAll(".password-toggle").forEach((button) => {
    button.type = "button";
    const input = document.getElementById(button.dataset.target);
    renderPasswordToggle(button, input?.type === "text");
    button.addEventListener("click", () => {
      const targetInput = document.getElementById(button.dataset.target);
      if (!targetInput) return;
      const nextVisible = targetInput.type === "password";
      targetInput.type = nextVisible ? "text" : "password";
      renderPasswordToggle(button, nextVisible);
    });
  });

  $("registerBtn")?.addEventListener("click", async () => {
    if (!configured()) {
      return status($("authStatus"), "Supabase belum dikonfigurasi.", "err");
    }
    const email = $("email").value.trim();
    const password = $("password").value;
    if (!email || password.length < 6) {
      return status(
        $("authStatus"),
        "Isi email dan password minimal 6 karakter.",
        "err",
      );
    }
    const { error } = await sb.auth.signUp({ email, password });
    if (error) return status($("authStatus"), error.message, "err");
    status(
      $("authStatus"),
      "Akun dibuat. Jika verifikasi email aktif, cek kotak masuk lalu masuk.",
      "ok",
    );
  });

  $("toggleRequestAccessBtn")?.addEventListener("click", () => {
    const panel = $("requestAccessPanel");
    if (!panel) return;
    panel.style.display = panel.style.display === "none" ? "block" : "none";
  });

  $("requestForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!configured()) {
      return status($("requestStatus"), "Supabase belum dikonfigurasi.", "err");
    }
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) {
      return status(
        $("requestStatus"),
        "Silakan masuk terlebih dahulu untuk mengajukan izin galeri.",
        "err",
      );
    }

    const role = new FormData(e.currentTarget).get("role");
    const name = $("requestName").value.trim();
    const waNumber = $("requestWa").value.trim();
    if (!name || !role || !waNumber) {
      return status(
        $("requestStatus"),
        "Lengkapi nama, nomor WhatsApp, dan kategori akses.",
        "err",
      );
    }

    const { data: profile } = await sb
      .from("profiles")
      .select("status,access_role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.status === "APPROVED") {
      return status(
        $("requestStatus"),
        "Akun Anda sudah memiliki izin aktif. Kategori tidak dapat diganti sendiri.",
        "err",
      );
    }

    const { error } = await sb.from("access_requests").insert({
      user_id: user.id,
      requested_role: role,
      applicant_name: name,
      wa_number: waNumber,
    });
    if (error) return status($("requestStatus"), error.message, "err");

    await sb
      .from("profiles")
      .update({ full_name: name })
      .eq("id", user.id);

    status(
      $("requestStatus"),
      "Permintaan terkirim. Admin akan memproses dan menghubungi Anda melalui WhatsApp.",
      "ok",
    );
    await refreshAccount();
  });

  $("logoutBtn")?.addEventListener("click", async () => {
    await sb.auth.signOut();
    window.location.href = "index.html";
  });

  $("refreshBtn")?.addEventListener("click", refreshAccount);

  if (configured()) {
    refreshAccount();
    sb.auth.onAuthStateChange((_event, session) => {
      if (session) refreshAccount();
    });
  }
})();