/* Makki Madni API client — talks to the Render backend (Neon DB + own login).
   Exposes a small `db` object with the same shape the site code already uses:
   db.from(table).select().eq().order() / insert / update / delete, db.rpc(), db.auth.* */
(function () {
  "use strict";

  const TOKEN_KEY = "mmt_admin_token";
  const tables = ["website_hotels", "website_packages", "website_ziyarat", "website_reviews"];

  function storage() {
    try { return window.sessionStorage; } catch (_) { return null; }
  }
  const getToken = () => { try { return storage()?.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; } };
  const setToken = t => { try { t ? storage()?.setItem(TOKEN_KEY, t) : storage()?.removeItem(TOKEN_KEY); } catch (_) {} };

  window.createApiClient = function (cfg) {
    const base = String(cfg.API_URL || cfg.TIGRIS_UPLOAD_API || "").replace(/\/$/, "");

    async function request(method, path, body, { auth = false } = {}) {
      const headers = {};
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const token = getToken();
      if (auth && token) headers.Authorization = "Bearer " + token;
      let response;
      try {
        response = await fetch(base + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          keepalive: path === "/api/track" || path === "/api/heartbeat"
        });
      } catch (_) {
        return { data: null, error: { message: "Server se connect nahi ho paya. Internet check karein." } };
      }
      let data = null;
      try { data = await response.json(); } catch (_) {}
      if (!response.ok) {
        if (response.status === 401 && auth) setToken("");
        return { data: null, error: { message: (data && data.error) || `Request failed (${response.status})`, status: response.status } };
      }
      return { data, error: null };
    }

    // ----- query builder (thenable, like supabase-js) -----
    function builder(table) {
      const state = { op: "select", filters: {}, payload: null };
      const api = {
        select() { state.op = "select"; return api; },
        order() { return api; },                       // server already sorts correctly
        eq(col, val) { state.filters[col] = val; return api; },
        insert(row) { state.op = "insert"; state.payload = row; return api; },
        update(row) { state.op = "update"; state.payload = row; return api; },
        delete() { state.op = "delete"; return api; },
        then(resolve, reject) { return run().then(resolve, reject); }
      };

      async function run() {
        if (!tables.includes(table)) {
          // legacy per-item media-view cleanup is now done server-side when content is deleted
          return { data: null, error: null };
        }
        const path = "/api/content/" + table;
        if (state.op === "select") {
          const admin = Boolean(getToken()) && state.filters.is_visible === undefined;
          const res = await request("GET", path + (admin ? "?all=1" : ""), undefined, { auth: admin });
          if (res.error) return res;
          let rows = res.data || [];
          Object.entries(state.filters).forEach(([k, v]) => { rows = rows.filter(r => r[k] === v); });
          return { data: rows, error: null };
        }
        if (state.op === "insert") return request("POST", path, state.payload, { auth: true });
        if (state.op === "update") return request("PATCH", `${path}/${encodeURIComponent(state.filters.id)}`, state.payload, { auth: true });
        if (state.op === "delete") return request("DELETE", `${path}/${encodeURIComponent(state.filters.id)}`, undefined, { auth: true });
        return { data: null, error: { message: "Unsupported operation" } };
      }
      return api;
    }

    // ----- rpc → REST endpoints -----
    async function rpc(name, args = {}) {
      switch (name) {
        case "website_track_event":
          return request("POST", "/api/track", {
            event_type: args.p_event_type, visitor_key: args.p_visitor_key, page_path: args.p_page_path,
            content_type: args.p_content_type, content_id: args.p_content_id, content_name: args.p_content_name,
            media_type: args.p_media_type, media_url: args.p_media_url
          });
        case "website_visitor_heartbeat":
          return request("POST", "/api/heartbeat", { visitor_key: args.p_visitor_key });
        case "admin_active_website_visitors":
          return request("GET", "/api/admin/active-visitors", undefined, { auth: true });
        case "admin_website_analytics":
          return request("GET", "/api/admin/analytics", undefined, { auth: true });
        case "admin_usage_monitor":
          return request("GET", "/api/admin/usage", undefined, { auth: true });
        default:
          return { data: null, error: { message: "Unknown function: " + name } };
      }
    }

    // ----- own login system -----
    const auth = {
      async signInWithPassword({ email, password }) {
        const res = await request("POST", "/api/auth/login", { email, password });
        if (res.error) return { data: null, error: res.error };
        setToken(res.data.token);
        return { data: { session: { access_token: res.data.token } }, error: null };
      },
      async getSession() {
        const token = getToken();
        if (!token) return { data: { session: null }, error: null };
        const res = await request("GET", "/api/auth/me", undefined, { auth: true });
        if (res.error) return { data: { session: null }, error: null };
        return { data: { session: { access_token: token, email: res.data.email } }, error: null };
      },
      async signOut() {
        if (getToken()) await request("POST", "/api/auth/logout", {}, { auth: true });
        setToken("");
        return { error: null };
      }
    };

    return { from: builder, rpc, auth, base };
  };
})();
