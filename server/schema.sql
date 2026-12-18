create extension if not exists pgcrypto;
create table if not exists users(id uuid primary key default gen_random_uuid(),email text unique not null,password_hash text not null,created_at timestamptz default now());
create table if not exists customers(id uuid primary key default gen_random_uuid(),owner_id uuid not null references users(id) on delete cascade,name text not null default '',phone text not null,consent boolean not null default false,optout boolean not null default false,labels text[] not null default '{}',wa_labels text[] not null default '{}',notes text not null default '',created_at timestamptz default now(),unique(owner_id,phone));
create table if not exists campaigns(id uuid primary key default gen_random_uuid(),owner_id uuid not null references users(id) on delete cascade,name text not null,message text not null,template_name text,language text not null default 'ar',customer_ids uuid[] not null default '{}',status text not null default 'draft',scheduled_at timestamptz,created_at timestamptz default now());
create table if not exists campaign_jobs(id bigserial primary key,campaign_id uuid not null references campaigns(id) on delete cascade,customer_id uuid not null references customers(id) on delete cascade,status text not null default 'queued',provider_message_id text,error text,attempts int not null default 0,created_at timestamptz default now(),sent_at timestamptz,unique(campaign_id,customer_id));
create table if not exists webhook_events(id bigserial primary key,payload jsonb not null,received_at timestamptz default now());
create index if not exists customers_owner_idx on customers(owner_id);create index if not exists jobs_status_idx on campaign_jobs(status);

alter table customers add column if not exists wa_labels text[] not null default '{}';
