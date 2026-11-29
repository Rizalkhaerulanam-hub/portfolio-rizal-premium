/* ==========================================================
   photographer.js — Galeri Fotografi & Pengajuan Izin (JSON + GDrive)
   ========================================================== */
(() => {
  "use strict";

  const store = window.PortfolioAccess;
  const $ = (id) => document.getElementById(id);

  const ADMIN_WA_NUMBER = "6285742100000";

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
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;",
        })[c],
    );
  }

  function status(el, text, kind = "wait") {
    if (!el) return;
    el.textContent = text;
    el.className = `status show ${kind}`;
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

  function renderDriveGallery(files) {
    const grid = $("galleryGrid");
    if (!grid) return;

    if (!files.length) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Belum ada foto.</strong><p class="muted">Folder Drive belum berisi file gambar atau belum dibagikan publik (Viewer).</p></div></div>';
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

  async function loadGallery(role) {
    const grid = $("galleryGrid");
    if (!grid) return;

    if (!role || role === "NONE" || role === "PENDING" || role === "REJECTED" || role === "REVOKED") {
      grid.innerHTML =
        '<div class="locked"><div><strong>Galeri terkunci</strong><p class="muted">Akses kategori belum disetujui pada data/access.json.</p></div></div>';
      return;
    }

    if (!store?.isDriveConfigured?.()) {
      grid.innerHTML =
        '<div class="locked"><div><strong>Galeri belum dikonfigurasi.</strong><p class="muted">Lengkapi API Key dan ID folder Google Drive pada js/access-store.js.</p></div></div>';
      return;
    }

    grid.innerHTML =
      '<div class="locked"><div><strong>Memuat koleksi foto...</strong><p class="muted">Menyiapkan galeri sesuai izin akun Anda.</p></div></div>';

    const folderIds = store.getAllowedDriveFoldersFromRole(role);
    const seenIds = new Set();
    const allFiles = [];
    let fetchError = null;

    for (const folderId of folderIds) {
      if (!folderId) continue;
      try {
        const files = await store.fetchGoogleDriveFiles(folderId);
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

  async function refreshAccount(forceRefresh = false) {
    const requestAccessPanel = $("requestAccessPanel");
    const toggleRequestAccessBtn = $("toggleRequestAccessBtn");
    const adminPortalBtn = $("adminPortalBtn");
    const topbarAdminBtn = $("topbarAdminBtn");

    if (!store) return;

    const { user, profile: p } = await store.getCurrentUserAndProfile(forceRefresh);

    if (!user) {
      $("loggedOut").style.display = "";
      $("accountPanel").classList.remove("show");
      if (requestAccessPanel) requestAccessPanel.style.display = "none";
      if (toggleRequestAccessBtn) toggleRequestAccessBtn.style.display = "none";
      if (adminPortalBtn) adminPortalBtn.style.display = "none";
      if (topbarAdminBtn) topbarAdminBtn.style.display = "none";
      await loadGallery("NONE");
      return;
    }

    $("loggedOut").style.display = "none";
    $("accountPanel").classList.add("show");

    const isAdmin = Boolean(p?.is_admin);
    $("welcomeName").textContent = p?.full_name || user.email || "Pengunjung";

    if (isAdmin) {
      $("accountRole").textContent =
        "Peran: Admin Studio · Akses penuh semua kategori galeri";
      status(
        $("accountStatus"),
        "Anda masuk sebagai Admin. Semua kategori galeri (UMUM + PUTRA + PUTRI) terbuka.",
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
        `Akses disetujui untuk kategori ${ROLE_LABEL[p.access_role] || p.access_role}.`,
        "ok",
      );
      await loadGallery(p.access_role);
    } else if (p?.status === "REVOKED") {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        "Akses Anda sedang dicabut. Ajukan permintaan kategori melalui formulir di bawah.",
        "err",
      );
      await loadGallery("REVOKED");
    } else if (p?.status === "REJECTED") {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        "Permintaan sebelumnya ditolak. Silakan kirim pengajuan baru.",
        "err",
      );
      await loadGallery("REJECTED");
    } else {
      if (requestAccessPanel) requestAccessPanel.style.display = "block";
      if (toggleRequestAccessBtn)
        toggleRequestAccessBtn.style.display = "inline-flex";
      status(
        $("accountStatus"),
        "Akun aktif dengan status menunggu verifikasi pada data/access.json.",
        "wait",
      );
      await loadGallery("PENDING");
    }
  }

  $("authForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = ($("email")?.value || "").trim().toLowerCase();
    const nameInput = $("fullName")?.value || "";
    if (!email) {
      return status($("authStatus"), "Masukkan email Anda terlebih dahulu.", "err");
    }
    store.setSession(email, nameInput);
    status($("authStatus"), "Sesi tersimpan.", "ok");
    await refreshAccount(true);
  });

  $("toggleRequestAccessBtn")?.addEventListener("click", () => {
    const panel = $("requestAccessPanel");
    if (!panel) return;
    panel.style.display = panel.style.display === "none" ? "block" : "none";
  });

  $("requestForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { user } = await store.getCurrentUserAndProfile();
    const role = new FormData(e.currentTarget).get("role");
    const name = ($("requestName")?.value || "").trim();
    const waNumber = ($("requestWa")?.value || "").trim();

    if (!name || !role || !waNumber) {
      return status(
        $("requestStatus"),
        "Lengkapi nama, nomor WhatsApp, dan kategori akses.",
        "err",
      );
    }

    const email = user?.email || ($("email")?.value || "").trim().toLowerCase() || "-";
    const message =
      `Halo Admin, saya ingin mengajukan akses galeri foto.
` +
      `Nama: ${name}
` +
      `Email: ${email}
` +
      `WA: ${waNumber}
` +
      `Kategori Diminta: ${role} (${ROLE_LABEL[role] || role})`;

    const waUrl = `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    status(
      $("requestStatus"),
      "Format pengajuan disiapkan ke WhatsApp admin. Setelah disetujui, admin akan memperbarui data/access.json.",
      "ok",
    );
  });

  $("logoutBtn")?.addEventListener("click", () => {
    store.clearSession();
    window.location.href = "index.html";
  });

  $("refreshBtn")?.addEventListener("click", () => refreshAccount(true));

  if (store) {
    refreshAccount(false);
  }
})();
