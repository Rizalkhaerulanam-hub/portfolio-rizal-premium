/* ==========================================================
   admin.js — Panel Admin Berbasis data/access.json & Google Drive
   ========================================================== */
(() => {
  "use strict";

  const store = window.PortfolioAccess;
  const $ = (id) => document.getElementById(id);

  const ROLE_LABEL = {
    FEMALE: "Perempuan",
    MALE: "Laki-laki",
    PUBLIC: "Umum",
    NONE: "Belum Memiliki Izin",
  };

  let currentAdminEmail = null;
  let currentData = { admins: [], users: {} };

  function showToast(message, kind = "ok") {
    const toast = $("adminToast");
    const icon = $("toastIcon");
    const msg = $("toastMsg");
    if (!toast) return;

    icon.textContent = kind === "ok" ? "✓" : "!";
    msg.textContent = message;
    toast.className = `toast show ${kind}`;

    setTimeout(() => {
      toast.className = "toast";
    }, 3200);
  }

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

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".tab-btn")
        .forEach((b) => b.classList.remove("active"));
      document
        .querySelectorAll(".tab-pane")
        .forEach((p) => p.classList.remove("active"));

      btn.classList.add("active");
      const target = $(btn.dataset.tab);
      if (target) target.classList.add("active");
    });
  });

  function syncJsonPreview() {
    const pre = $("jsonOutputPreview");
    if (pre) {
      pre.textContent = JSON.stringify(currentData, null, 2);
    }
    const usersCount = Object.keys(currentData.users || {}).length;
    if ($("statUsers")) $("statUsers").textContent = String(usersCount);
    if ($("statAdmins")) {
      $("statAdmins").textContent = String((currentData.admins || []).length);
    }
  }

  function renderUsersTable() {
    const tbody = $("usersTableBody");
    if (!tbody) return;

    const entries = Object.entries(currentData.users || {});
    if (!entries.length) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="muted">Belum ada data pengguna di data/access.json.</td></tr>';
      return;
    }

    tbody.innerHTML = entries
      .map(([email, cfg]) => {
        const cleanEmail = String(email).toLowerCase();
        const isAdmin = (currentData.admins || []).includes(cleanEmail);
        const isMe = cleanEmail === currentAdminEmail;
        const role = String(cfg?.role || "NONE").toUpperCase();
        const userStatus = String(cfg?.status || "PENDING").toUpperCase();

        return `
        <tr>
          <td>
            <strong>${escapeHtml(cfg?.name || "Tanpa Nama")}${isMe ? " (Anda)" : ""}</strong>
            <small class="muted" style="display: block; font-size: 0.78rem;">${escapeHtml(cleanEmail)}</small>
          </td>
          <td>
            <select class="role-select" onchange="updateJsonUserRole('${escapeHtml(cleanEmail)}', this.value)">
              <option value="NONE" ${role === "NONE" ? "selected" : ""}>NONE</option>
              <option value="PUBLIC" ${role === "PUBLIC" ? "selected" : ""}>PUBLIC (Semua)</option>
              <option value="MALE" ${role === "MALE" ? "selected" : ""}>MALE (Laki-laki + Umum)</option>
              <option value="FEMALE" ${role === "FEMALE" ? "selected" : ""}>FEMALE (Perempuan + Umum)</option>
            </select>
          </td>
          <td>
            <select class="role-select" onchange="updateJsonUserStatus('${escapeHtml(cleanEmail)}', this.value)">
              <option value="APPROVED" ${userStatus === "APPROVED" ? "selected" : ""}>APPROVED</option>
              <option value="PENDING" ${userStatus === "PENDING" ? "selected" : ""}>PENDING</option>
              <option value="REJECTED" ${userStatus === "REJECTED" ? "selected" : ""}>REJECTED</option>
              <option value="REVOKED" ${userStatus === "REVOKED" ? "selected" : ""}>REVOKED</option>
            </select>
          </td>
          <td>
            ${
              isAdmin
                ? '<span class="badge badge-role">Admin</span>'
                : '<span class="muted" style="font-size: 0.82rem;">Pengguna</span>'
            }
          </td>
          <td>
            <button
              class="btn btn-secondary"
              style="padding: 5px 10px; font-size: 0.78rem;"
              ${isMe && isAdmin ? "disabled title='Akun admin aktif tidak dapat dicabut'" : ""}
              onclick="toggleJsonAdmin('${escapeHtml(cleanEmail)}', ${!isAdmin})"
            >
              ${isAdmin ? "Cabut Admin" : "Jadikan Admin"}
            </button>
          </td>
        </tr>`;
      })
      .join("");
  }

  window.updateJsonUserRole = function (email, newRole) {
    if (!currentData.users[email]) return;
    currentData.users[email].role = newRole;
    syncJsonPreview();
    showToast(`Role ${email} diubah ke ${newRole} (salin JSON ke data/access.json)`, "ok");
  };

  window.updateJsonUserStatus = function (email, newStatus) {
    if (!currentData.users[email]) return;
    currentData.users[email].status = newStatus;
    syncJsonPreview();
    showToast(`Status ${email} diubah ke ${newStatus} (salin JSON ke data/access.json)`, "ok");
  };

  window.toggleJsonAdmin = function (email, makeAdmin) {
    if (!makeAdmin && email === currentAdminEmail) {
      return showToast("Hak admin akun yang sedang aktif tidak bisa dicabut.", "err");
    }
    const adminsSet = new Set((currentData.admins || []).map((e) => String(e).toLowerCase()));
    if (makeAdmin) {
      adminsSet.add(email);
    } else {
      adminsSet.delete(email);
    }
    currentData.admins = Array.from(adminsSet);
    syncJsonPreview();
    renderUsersTable();
    showToast(makeAdmin ? `Admin ditambahkan: ${email}` : `Admin dicabut: ${email}`, "ok");
  };

  $("addUserForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = ($("newUserEmail")?.value || "").trim().toLowerCase();
    const name = ($("newUserName")?.value || "").trim() || email.split("@")[0];
    const role = ($("newUserRole")?.value || "MALE").toUpperCase();
    const userStatus = ($("newUserStatus")?.value || "APPROVED").toUpperCase();

    if (!email) return showToast("Masukkan email pengguna.", "err");

    currentData.users[email] = {
      name,
      role,
      status: userStatus,
    };
    $("addUserForm").reset();
    syncJsonPreview();
    renderUsersTable();
    showToast(`Data ${email} ditambahkan ke draf JSON.`, "ok");
  });

  $("copyJsonBtn")?.addEventListener("click", async () => {
    const text = JSON.stringify(currentData, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("JSON disalin ke clipboard. Tempel ke data/access.json.", "ok");
    } catch (_) {
      showToast("Salin manual dari kotak pratinjau JSON.", "err");
    }
  });

  $("downloadJsonBtn")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(currentData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "access.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("File access.json diunduh.", "ok");
  });

  async function loadDrivePreview() {
    const grid = $("photosListGrid");
    if (!grid || !store?.isDriveConfigured?.()) return;
    grid.innerHTML = '<p class="muted">Memuat pratinjau foto Google Drive...</p>';

    const folderIds = store.getAllowedDriveFoldersFromRole("PUBLIC");
    const seen = new Set();
    const items = [];

    for (const folderId of folderIds) {
      try {
        const files = await store.fetchGoogleDriveFiles(folderId);
        for (const f of files) {
          if (!seen.has(f.id)) {
            seen.add(f.id);
            items.push(f);
          }
        }
      } catch (_) {}
    }

    if ($("statPhotos")) $("statPhotos").textContent = String(items.length);

    if (!items.length) {
      grid.innerHTML = '<p class="muted">Belum ada foto terdeteksi di folder Drive.</p>';
      return;
    }

    grid.innerHTML = items
      .slice(0, 12)
      .map((f) => {
        const thumb = f.thumbnailLink
          ? f.thumbnailLink.replace(/=s\d+$/, "=s600")
          : `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.id)}&sz=w600`;
        return `
        <article class="photo-admin-card">
          <div class="photo-thumb-wrap">
            <img src="${escapeHtml(thumb)}" alt="${escapeHtml(f.name)}" loading="lazy">
          </div>
          <div class="photo-card-body">
            <h4>${escapeHtml(f.name)}</h4>
            <small class="muted">ID: ${escapeHtml(f.id)}</small>
          </div>
        </article>`;
      })
      .join("");
  }

  async function checkCurrentSession() {
    if (!store) return;

    const rawData = await store.fetchAccessData(true);
    currentData = {
      admins: Array.isArray(rawData.admins)
        ? rawData.admins.map((e) => String(e).toLowerCase())
        : [],
      users: typeof rawData.users === "object" && rawData.users ? rawData.users : {},
    };

    const { user, profile } = await store.getCurrentUserAndProfile(false);

    if (!user) {
      currentAdminEmail = null;
      $("loginPanel").style.display = "block";
      $("nonAdminNotice").style.display = "none";
      $("dashboardPanel").style.display = "none";
      $("logoutBtn").style.display = "none";
      return;
    }

    if (!profile?.is_admin) {
      currentAdminEmail = null;
      $("loginPanel").style.display = "none";
      $("nonAdminNotice").style.display = "block";
      $("loggedUserEmail").textContent = user.email;
      $("dashboardPanel").style.display = "none";
      $("logoutBtn").style.display = "inline-flex";
      return;
    }

    currentAdminEmail = user.email.toLowerCase();
    $("loginPanel").style.display = "none";
    $("nonAdminNotice").style.display = "none";
    $("dashboardPanel").style.display = "block";
    $("logoutBtn").style.display = "inline-flex";
    $("adminBadgeEmail").textContent = user.email;

    syncJsonPreview();
    renderUsersTable();
    await loadDrivePreview();
  }

  $("adminLoginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = ($("loginEmail")?.value || "").trim().toLowerCase();
    const feedback = $("loginFeedback");
    if (!email) return;

    store.setSession(email, email.split("@")[0]);
    if (feedback) {
      feedback.textContent = "Memeriksa hak akses pada data/access.json...";
      feedback.className = "status show";
      feedback.style.display = "block";
    }
    await checkCurrentSession();
  });

  $("switchAccountBtn")?.addEventListener("click", () => {
    store.clearSession();
    location.reload();
  });

  $("logoutBtn")?.addEventListener("click", () => {
    store.clearSession();
    showToast("Anda telah keluar.", "ok");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 400);
  });

  checkCurrentSession();
})();
