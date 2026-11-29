/* ==========================================================
   auth-config.js — Konfigurasi Terpusat Supabase, Google OAuth,
   Aturan Hak Akses (RBAC), & Google Drive Galeri
   ========================================================== */
(() => {
  "use strict";

  const SUPABASE_URL = "https://ekbpgriafhiqvzwdywoc.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_ITJL59-5AGNuhNPHBO59og_GOzCPBI6";
  const GOOGLE_DRIVE_API_KEY = "AIzaSyBKdYKIk-fY3PwK_dvx8olTD2knXHTPwAA";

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
    NONE: "Belum memiliki izin",
  };

  const sb = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  function isSupabaseConfigured() {
    return (
      Boolean(sb) &&
      !SUPABASE_URL.startsWith("PASTE_") &&
      !SUPABASE_ANON_KEY.startsWith("PASTE_")
    );
  }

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
    const normalized = String(role || "")
      .trim()
      .toUpperCase();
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

  async function signInWithGoogle(
    redirectPath = window.location.pathname || "/",
  ) {
    if (!isSupabaseConfigured()) {
      throw new Error("Konfigurasi Supabase belum tersedia.");
    }
    const cleanPath = redirectPath.startsWith("/")
      ? redirectPath
      : `/${redirectPath}`;
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}${cleanPath}`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) throw error;
    return data;
  }

  async function fetchCurrentUserAndProfile() {
    if (!isSupabaseConfigured()) {
      return { user: null, profile: null };
    }
    const {
      data: { user },
      error: userError,
    } = await sb.auth.getUser();
    if (userError || !user) {
      return { user: null, profile: null };
    }

    const { data: profile, error: profileError } = await sb
      .from("profiles")
      .select("id,full_name,access_role,status,is_admin,created_at")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return { user, profile: null, profileError };
    }

    const googleName =
      user.user_metadata?.full_name || user.user_metadata?.name || "";
    if (profile && !profile.full_name && googleName) {
      await sb
        .from("profiles")
        .update({ full_name: googleName })
        .eq("id", user.id);
      profile.full_name = googleName;
    }

    return { user, profile };
  }

  window.PortfolioAuth = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    GOOGLE_DRIVE_API_KEY,
    DRIVE_FOLDERS,
    ROLE_LABEL,
    sb,
    isSupabaseConfigured,
    isDriveConfigured,
    getAllowedDriveFoldersFromRole,
    signInWithGoogle,
    fetchCurrentUserAndProfile,
  };
})();
