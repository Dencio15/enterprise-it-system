-- Enterprise IT System — PostgreSQL Schema
-- Run via: ./scripts/init-db.ps1 or psql -f schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─────────────────────────────────────────────
-- USERS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username      VARCHAR(100) UNIQUE NOT NULL,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active     BOOLEAN DEFAULT true,
    created_at    TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- DEPARTMENTS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS departments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- POSITIONS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS positions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- EMPLOYEES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employees (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name                VARCHAR(100) NOT NULL,
    middle_name               VARCHAR(100),
    last_name                 VARCHAR(100) NOT NULL,
    suffix                    VARCHAR(20),
    phone                     VARCHAR(30),
    date_of_birth             DATE,
    gender                    VARCHAR(20),
    marital_status            VARCHAR(30),
    address                   TEXT,
    emergency_contact_name    VARCHAR(255),
    emergency_contact_phone   VARCHAR(30),
    hire_date                 DATE,
    employment_status         VARCHAR(30) NOT NULL DEFAULT 'Active',
    employment_type           VARCHAR(30),
    department_id             UUID REFERENCES departments(id) ON DELETE SET NULL,
    position_id               UUID REFERENCES positions(id) ON DELETE SET NULL,
    profile_photo             TEXT,
    created_at                TIMESTAMPTZ DEFAULT now(),
    updated_at                TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- MACHINES
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS machines (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostname              VARCHAR(255) NOT NULL,
    mac_address           VARCHAR(17) UNIQUE NOT NULL,
    ip_address            INET,
    os                    VARCHAR(255),
    cpu                   VARCHAR(255),
    ram_mb                INTEGER,
    status                VARCHAR(20) DEFAULT 'offline',    -- online | offline | pending
    assigned_employee_id  UUID REFERENCES employees(id) ON DELETE SET NULL,
    container_type        VARCHAR(10) DEFAULT '1:1',        -- 1:1 | 1:N
    registered_at         TIMESTAMPTZ DEFAULT now(),
    last_seen_at          TIMESTAMPTZ
);

-- slotIndex is NOT stored here — it lives in canvas_layouts.layout_json only

-- ─────────────────────────────────────────────
-- METRICS (raw — retained 24h)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS machine_metrics (
    id          BIGSERIAL PRIMARY KEY,
    machine_id  UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    cpu_pct     SMALLINT,
    ram_pct     SMALLINT,
    disk_gb     SMALLINT,
    net_up_kbps INTEGER,
    net_dn_kbps INTEGER,
    recorded_at TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- METRICS (downsampled 1-min averages — retained 7 days)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS machine_metrics_1m (
    id          BIGSERIAL PRIMARY KEY,
    machine_id  UUID NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    cpu_pct     SMALLINT,
    ram_pct     SMALLINT,
    disk_gb     SMALLINT,
    net_up_kbps INTEGER,
    net_dn_kbps INTEGER,
    bucket_at   TIMESTAMPTZ    -- truncated to 1-minute boundary (date_trunc('minute', recorded_at))
);

-- ─────────────────────────────────────────────
-- TASKS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id  UUID NOT NULL REFERENCES machines(id),
    action      VARCHAR(100) NOT NULL,
    status      VARCHAR(20) DEFAULT 'pending',   -- pending | running | completed | failed
    payload     JSONB,
    output      TEXT,
    created_by  UUID REFERENCES users(id),
    created_at  TIMESTAMPTZ DEFAULT now(),
    updated_at  TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- INVENTORY
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                 VARCHAR(255) NOT NULL,
    type                 VARCHAR(100),
    serial_number        VARCHAR(255),
    assigned_machine_id  UUID REFERENCES machines(id) ON DELETE SET NULL,
    assigned_at          TIMESTAMPTZ,
    created_at           TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- CANVAS LAYOUTS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS canvas_layouts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    department  VARCHAR(100) NOT NULL,
    floor       INTEGER NOT NULL DEFAULT 1,
    layout_json JSONB NOT NULL DEFAULT '{}',
    updated_at  TIMESTAMPTZ DEFAULT now(),
    UNIQUE (department, floor)
);

-- ─────────────────────────────────────────────
-- AUDIT LOGS (immutable — never UPDATE or DELETE)
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
    id           BIGSERIAL PRIMARY KEY,
    action       VARCHAR(255) NOT NULL,
    entity_type  VARCHAR(100),
    entity_id    UUID,
    user_id      UUID REFERENCES users(id),
    details      JSONB,
    performed_at TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────────
CREATE UNIQUE INDEX IF NOT EXISTS idx_machines_mac         ON machines(mac_address);
CREATE INDEX        IF NOT EXISTS idx_metrics_machine_ts   ON machine_metrics(machine_id, recorded_at DESC);
CREATE INDEX        IF NOT EXISTS idx_metrics1m_machine    ON machine_metrics_1m(machine_id, bucket_at DESC);
CREATE INDEX        IF NOT EXISTS idx_tasks_status         ON tasks(status);
CREATE INDEX        IF NOT EXISTS idx_tasks_machine        ON tasks(machine_id);
CREATE INDEX        IF NOT EXISTS idx_inventory_machine    ON inventory(assigned_machine_id);
CREATE INDEX        IF NOT EXISTS idx_audit_ts             ON audit_logs(performed_at DESC);
CREATE INDEX        IF NOT EXISTS idx_audit_entity         ON audit_logs(entity_type, entity_id);

-- ─────────────────────────────────────────────
-- USER SETTINGS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
    user_id        UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    gmail_sender   VARCHAR(255),
    gmail_app_pass VARCHAR(255),
    updated_at     TIMESTAMPTZ DEFAULT now()
);

-- ─────────────────────────────────────────────
-- FORMS
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS forms (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type          VARCHAR(50) NOT NULL,   -- hardware_request | software_request | leave_request | custom
    title         VARCHAR(255) NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'Draft',  -- Draft | PendingApproval | Approved | Rejected | Completed
    payload       JSONB NOT NULL DEFAULT '{}',
    employee_id   UUID REFERENCES employees(id) ON DELETE SET NULL,
    created_by    UUID NOT NULL REFERENCES users(id),
    approval_note TEXT,
    requested_at  TIMESTAMPTZ,
    decided_at    TIMESTAMPTZ,
    completed_at  TIMESTAMPTZ,
    created_at    TIMESTAMPTZ DEFAULT now(),
    updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_forms_status  ON forms(status);
CREATE INDEX IF NOT EXISTS idx_forms_created ON forms(created_by);
