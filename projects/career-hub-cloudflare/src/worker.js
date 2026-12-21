const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

function authorized(request) {
  // Protect the entire hostname with Cloudflare Access before deployment.
  // Access injects this assertion only after a visitor passes the Access policy.
  return Boolean(request.headers.get("Cf-Access-Jwt-Assertion"));
}

async function body(request) {
  try { return await request.json(); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (!authorized(request)) return json({ error: "Sign-in required. Configure Cloudflare Access for this application." }, 401);
      if (!env.DB) return json({ error: "Database is not configured yet." }, 503);

      if (request.method === "GET" && url.pathname === "/api/overview") {
        const [jobs, saved, applications, profile] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS n FROM jobs WHERE status='active'").first(),
          env.DB.prepare("SELECT COUNT(*) AS n FROM shortlist WHERE user_id='owner'").first(),
          env.DB.prepare("SELECT COUNT(*) AS n FROM application_records WHERE user_id='owner' AND status='submitted'").first(),
          env.DB.prepare("SELECT readiness_percent FROM user_profile WHERE id='owner'").first()
        ]);
        return json({ activeJobs: jobs?.n || 0, saved: saved?.n || 0, submitted: applications?.n || 0, readiness: profile?.readiness_percent || 0 });
      }

      if (request.method === "GET" && url.pathname === "/api/jobs") {
        const q = (url.searchParams.get("q") || "").slice(0, 120);
        const rows = await env.DB.prepare("SELECT j.*, CASE WHEN s.id IS NULL THEN 0 ELSE 1 END AS is_saved FROM jobs j LEFT JOIN shortlist s ON s.job_id=j.id AND s.user_id='owner' WHERE j.status='active' AND (?='' OR lower(j.title || ' ' || j.employer || ' ' || coalesce(j.location,'')) LIKE lower(?)) ORDER BY COALESCE(j.posted_at,j.discovered_at) DESC LIMIT 200")
          .bind(q, `%${q}%`).all();
        return json(rows.results || []);
      }

      if (request.method === "POST" && url.pathname === "/api/jobs") {
        const b = await body(request);
        if (!b?.employer?.trim() || !b?.title?.trim() || !b?.apply_url?.trim()) return json({ error: "Employer, job title, and application URL are required." }, 400);
        const id = crypto.randomUUID();
        const hash = await hashText([b.employer, b.title, b.location || "", b.apply_url].join("|").toLowerCase());
        try {
          await env.DB.prepare("INSERT INTO jobs (id, employer, title, location, remote_type, employment_type, pay_min, pay_max, pay_unit, posted_at, apply_url, description, normalized_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
            .bind(id, b.employer.trim(), b.title.trim(), b.location || "", b.remote_type || "", b.employment_type || "", Number(b.pay_min) || null, Number(b.pay_max) || null, b.pay_unit || "hour", b.posted_at || null, b.apply_url.trim(), b.description || "", hash).run();
          return json({ id, created: true }, 201);
        } catch (e) {
          if (String(e).includes("UNIQUE")) return json({ error: "This job appears to already be in your feed." }, 409);
          throw e;
        }
      }

      if (request.method === "POST" && url.pathname === "/api/shortlist") {
        const b = await body(request);
        if (!b?.job_id) return json({ error: "Job ID required." }, 400);
        await env.DB.prepare("INSERT OR IGNORE INTO shortlist (id,user_id,job_id) VALUES (?,?,?)").bind(crypto.randomUUID(), "owner", b.job_id).run();
        return json({ saved: true });
      }

      if (request.method === "DELETE" && url.pathname.startsWith("/api/shortlist/")) {
        const id = url.pathname.split("/").pop();
        await env.DB.prepare("DELETE FROM shortlist WHERE user_id='owner' AND job_id=?").bind(id).run();
        return json({ removed: true });
      }

      if (request.method === "GET" && url.pathname === "/api/shortlist") {
        const rows = await env.DB.prepare("SELECT j.* FROM shortlist s JOIN jobs j ON j.id=s.job_id WHERE s.user_id='owner' ORDER BY s.created_at DESC").all();
        return json(rows.results || []);
      }

      if (request.method === "GET" && url.pathname === "/api/applications") {
        const rows = await env.DB.prepare("SELECT * FROM application_records WHERE user_id='owner' ORDER BY updated_at DESC LIMIT 200").all();
        return json(rows.results || []);
      }

      if (request.method === "POST" && url.pathname === "/api/applications") {
        const b = await body(request);
        if (!b?.employer?.trim() || !b?.role_title?.trim()) return json({ error: "Employer and role title are required." }, 400);
        const id = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO application_records (id,user_id,job_id,employer,role_title,status,notes) VALUES (?,?,?,?,?,?,?)")
          .bind(id, "owner", b.job_id || null, b.employer.trim(), b.role_title.trim(), "saved", b.notes || "").run();
        return json({ id, status: "saved" }, 201);
      }

      if (request.method === "GET" && url.pathname === "/api/profile") {
        const row = await env.DB.prepare("SELECT * FROM user_profile WHERE id='owner'").first();
        return json(row || { id: "owner", display_name: "", location: "", summary: "", readiness_percent: 0 });
      }

      if (request.method === "PUT" && url.pathname === "/api/profile") {
        const b = await body(request);
        if (!b) return json({ error: "Invalid JSON." }, 400);
        await env.DB.prepare("INSERT INTO user_profile (id,display_name,location,summary,updated_at) VALUES ('owner',?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET display_name=excluded.display_name, location=excluded.location, summary=excluded.summary, updated_at=CURRENT_TIMESTAMP")
          .bind(b.display_name || "", b.location || "", b.summary || "").run();
        return json({ saved: true });
      }

      return json({ error: "Not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(controller, env, ctx) {
    // Scheduled search pipeline is intentionally a safe placeholder.
    // Add a licensed job-data provider and deduplication/import workflow before enabling live collection.
    if (env.DB) {
      ctx.waitUntil(env.DB.prepare("INSERT INTO search_runs (id,user_id,status,error_summary) VALUES (?, 'owner', 'partial', ?)")
        .bind(crypto.randomUUID(), "Scheduled trigger ran; connect an approved job-data provider to collect listings.").run());
    }
  }
};

async function hashText(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
