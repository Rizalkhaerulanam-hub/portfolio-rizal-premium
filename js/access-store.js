/* ==========================================================
   access-store.js — Penyimpanan Data Akses (JSON) &
   Galeri Google Drive (Tanpa Supabase)
   ========================================================== */
(() => {
  "use strict";

  const ACCESS_JSON_PATH = "data/access.json";
  const GOOGLE_DRIVE_API_KEY = "AIzaSyBKdYKIk-fY3PwK_dvx8olTD2knXHTPwAA";
  const SESSION_STORAGE_KEY = "portfolio_access_session_v1";
  const CACHE_TTL_MS = 5 * 60 * 1000;

  const DRIVE_FOLDERS = {
    umum: "14QtfF_4dfYDH6iaTSFgm_g6GdDoiCV6U",
    putra: "1GJubD5ldSqSCowPGBxWq8gSEpA4ky1Tm",
    putri: "1Lfx2OK7TjCAQUTQlo_p561mIQI6YdFxr",
  };

  const ROLE_LABEL = {
    FEMALE: "Perempuan",
    MALE: "Laki-laki",
    PUBLIC: "Umum",
    PENDING: "Menunggu verifikasi",
    REJECTED: "Ditolak",
    REVOKED: "Dicabut",
    NONE: "Belum memiliki izin",
  };

  function isDriveConfigured() {
    const hasKey =
      Boolean(GOOGLE_DRIVE_API_KEY) &&
      !GOOGLE_DRIVE_API_KEY.startsWith("PASTE_");
    const hasFolders = Object.values(DRIVE_FOLDERS).every(
      (id) => Boolean(id) && !id.startsWith("ID_FOLDER_"),
    );
    return hasKey && hasFolders;
  }

  function getAllowedDriveFoldersFromRole(role) {
    const normalized = String(role || "").trim().toUpperCase();
    if (normalized === "PUBLIC" || normalized === "UMUM") {
      return [DRIVE_FOLDERS.umum, DRIVE_FOLDERS.putra, DRIVE_FOLDERS.putri];
    }
    if (normalized === "MALE" || normalized === "PUTRA") {
      return [DRIVE_FOLDERS.umum, DRIVE_FOLDERS.putra];
    }
    if (normalized === "FEMALE" || normalized === "PUTRI") {
      return [DRIVE_FOLDERS.umum, DRIVE_FOLDERS.putri];
    }
    return [DRIVE_FOLDERS.umum];
  }

  async function fetchAccessData(forceRefresh = false) {
    if (!forceRefresh) {
      try {
        const raw = sessionStorage.getItem("portfolio_access_data_cache");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Date.now() - parsed.ts < CACHE_TTL_MS && parsed.data) {
            return parsed.data;
          }
        }
      } catch (_) {}
    }

    const res = await fetch(`${ACCESS_JSON_PATH}?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Gagal memuat ${ACCESS_JSON_PATH} (${res.status})`);
    }
    const data = await res.json();

    try {
      sessionStorage.setItem(
        "portfolio_access_data_cache",
        JSON.stringify({ ts: Date.now(), data }),
      );
    } catch (_) {}

    return data;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setSession(email, fullName = "") {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const record = {
      email: cleanEmail,
      full_name:
        String(fullName || "").trim() || cleanEmail.split("@")[0] || "Pengunjung",
      signed_at: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(record));
    return record;
  }

  function clearSession() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  async function getCurrentUserAndProfile(forceRefresh = false) {
    const sess = getSession();
    if (!sess?.email) {
      return { user: null, profile: null };
    }

    const data = await fetchAccessData(forceRefresh);
    const admins = (data.admins || []).map((e) => String(e).toLowerCase());
    const usersMap = data.users || {};

    const matchedKey = Object.keys(usersMap).find(
      (k) => String(k).toLowerCase() === sess.email,
    );
    const userCfg = matchedKey ? usersMap[matchedKey] : null;
    const isAdmin = admins.includes(sess.email);

    const profile = isAdmin
      ? {
          id: sess.email,
          full_name: userCfg?.name || sess.full_name || "Admin",
          access_role: "PUBLIC",
          status: "APPROVED",
          is_admin: true,
        }
      : {
          id: sess.email,
          full_name: userCfg?.name || sess.full_name,
          access_role: String(userCfg?.role || "NONE").toUpperCase(),
          status: String(userCfg?.status || "PENDING").toUpperCase(),
          is_admin: false,
        };

    return {
      user: {
        id: sess.email,
        email: sess.email,
        user_metadata: { full_name: profile.full_name },
      },
      profile,
    };
  }

  async function fetchGoogleDriveFiles(folderId) {
    const cacheKey = `drive_gallery_${folderId}`;
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (
          Date.now() - cached.ts < CACHE_TTL_MS &&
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
    url.searchParams.set("key", GOOGLE_DRIVE_API_KEY);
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

  window.PortfolioAccess = {
    ACCESS_JSON_PATH,
    DRIVE_FOLDERS,
    ROLE_LABEL,
    isDriveConfigured,
    getAllowedDriveFoldersFromRole,
    fetchAccessData,
    getSession,
    setSession,
    clearSession,
    getCurrentUserAndProfile,
    fetchGoogleDriveFiles,
  };
})();
