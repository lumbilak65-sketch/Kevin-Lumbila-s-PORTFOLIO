CREATE TABLE "user" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "emailVerified" BOOLEAN NOT NULL DEFAULT false,
  "image" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "role" TEXT DEFAULT 'user',
  "banned" BOOLEAN DEFAULT false,
  "banReason" TEXT,
  "banExpires" TIMESTAMP(3),
  CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "session" (
  "id" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "token" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "impersonatedBy" TEXT,
  "userId" TEXT NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TIMESTAMP(3),
  "refreshTokenExpiresAt" TIMESTAMP(3),
  "scope" TEXT,
  "password" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "verification" (
  "id" TEXT NOT NULL,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "rate_limit" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  "lastRequest" BIGINT NOT NULL,
  CONSTRAINT "rate_limit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "user_settings" (
  "userId" TEXT NOT NULL,
  "prefs" JSONB NOT NULL,
  "profile" JSONB NOT NULL,
  "auto" JSONB NOT NULL,
  CONSTRAINT "user_settings_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "application" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "job" JSONB NOT NULL,
  "stage" TEXT NOT NULL,
  "position" DOUBLE PRECISION NOT NULL,
  "notes" TEXT NOT NULL DEFAULT '',
  "nextStep" TEXT NOT NULL DEFAULT '',
  "due" TEXT,
  "score" INTEGER NOT NULL,
  "history" JSONB NOT NULL,
  "packet" JSONB,
  "appliedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "application_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "resume" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "primary" BOOLEAN NOT NULL,
  "report" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "resume_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "prep" JSONB,
  "engine" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "document_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "saved_search" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "cadence" TEXT NOT NULL,
  "query" JSONB NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  "nextRunAt" TIMESTAMP(3) NOT NULL,
  "lastRunAt" TIMESTAMP(3),
  "lastFound" INTEGER,
  "seen" TEXT[],
  "lockedUntil" TIMESTAMP(3),
  CONSTRAINT "saved_search_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "search_run" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "searchId" TEXT,
  "name" TEXT NOT NULL,
  "trigger" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "attempt" INTEGER NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL,
  "finishedAt" TIMESTAMP(3),
  "found" INTEGER NOT NULL,
  "fresh" INTEGER NOT NULL,
  "events" JSONB NOT NULL,
  "nextRetryAt" TIMESTAMP(3),
  CONSTRAINT "search_run_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notice" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "href" TEXT,
  "read" BOOLEAN NOT NULL,
  "at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "api_token" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "hash" TEXT NOT NULL,
  "hint" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3),
  CONSTRAINT "api_token_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_usage" (
  "userId" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "calls" INTEGER NOT NULL DEFAULT 0,
  "input" INTEGER NOT NULL DEFAULT 0,
  "output" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("userId", "day")
);

CREATE TABLE "job" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "company" TEXT NOT NULL,
  "family" TEXT NOT NULL,
  "places" TEXT[],
  "remote" BOOLEAN NOT NULL,
  "posted" TIMESTAMP(3) NOT NULL,
  "url" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "text" TEXT NOT NULL,
  "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSeen" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "job_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "source_state" (
  "name" TEXT NOT NULL,
  "ok" BOOLEAN NOT NULL,
  "checked" TIMESTAMP(3),
  "count" INTEGER NOT NULL DEFAULT 0,
  "note" TEXT,
  CONSTRAINT "source_state_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "lease" (
  "name" TEXT NOT NULL,
  "until" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "lease_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "audit_log" (
  "id" TEXT NOT NULL,
  "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "actor" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "target" TEXT,
  CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_email_key" ON "user"("email");
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");
CREATE INDEX "session_userId_idx" ON "session"("userId");
CREATE INDEX "account_userId_idx" ON "account"("userId");
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");
CREATE UNIQUE INDEX "rate_limit_key_key" ON "rate_limit"("key");
CREATE UNIQUE INDEX "application_userId_jobId_key" ON "application"("userId", "jobId");
CREATE INDEX "application_userId_stage_idx" ON "application"("userId", "stage");
CREATE INDEX "resume_userId_idx" ON "resume"("userId");
CREATE INDEX "document_userId_idx" ON "document"("userId");
CREATE INDEX "saved_search_enabled_nextRunAt_idx" ON "saved_search"("enabled", "nextRunAt");
CREATE INDEX "saved_search_userId_idx" ON "saved_search"("userId");
CREATE INDEX "search_run_userId_startedAt_idx" ON "search_run"("userId", "startedAt");
CREATE INDEX "search_run_status_nextRetryAt_idx" ON "search_run"("status", "nextRetryAt");
CREATE INDEX "notice_userId_at_idx" ON "notice"("userId", "at");
CREATE UNIQUE INDEX "api_token_hash_key" ON "api_token"("hash");
CREATE INDEX "api_token_userId_idx" ON "api_token"("userId");
CREATE INDEX "job_lastSeen_posted_idx" ON "job"("lastSeen", "posted");
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "application" ADD CONSTRAINT "application_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "resume" ADD CONSTRAINT "resume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document" ADD CONSTRAINT "document_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_search" ADD CONSTRAINT "saved_search_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "search_run" ADD CONSTRAINT "search_run_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notice" ADD CONSTRAINT "notice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_token" ADD CONSTRAINT "api_token_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No policies on purpose: Supabase's public data API can read nothing. The app connects as the table owner.
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rate_limit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "resume" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "document" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saved_search" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "search_run" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_token" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_usage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "source_state" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "lease" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;
