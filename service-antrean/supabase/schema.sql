-- Skema database Service Antrean (Supabase / PostgreSQL)
-- Jalankan di Supabase Dashboard > SQL Editor > New query > Run.

create table if not exists poli (
  id          bigint generated always as identity primary key,
  kode        text not null unique,          -- prefix nomor antrean, contoh: A
  nama        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists pasien (
  id             bigint generated always as identity primary key,
  no_rm          text not null unique,       -- nomor rekam medis
  nik            text unique check (nik ~ '^[0-9]{16}$'),
  nama           text not null,
  tanggal_lahir  date,
  jenis_kelamin  text not null check (jenis_kelamin in ('L', 'P')),
  no_hp          text,
  alamat         text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists antrean (
  id            bigint generated always as identity primary key,
  pasien_id     bigint not null references pasien(id) on delete cascade,
  poli_id       bigint not null references poli(id),
  tanggal       date not null default ((now() at time zone 'Asia/Jakarta')::date),
  nomor_urut    integer not null,
  nomor         text not null,               -- contoh: A-001
  keluhan       text,
  status        text not null default 'menunggu'
                check (status in ('menunggu', 'dipanggil', 'selesai', 'batal')),
  dipanggil_at  timestamptz,
  selesai_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (poli_id, tanggal, nomor_urut)
);

create index if not exists idx_antrean_tanggal_poli on antrean (tanggal, poli_id, status);
create index if not exists idx_antrean_pasien on antrean (pasien_id);

-- Row Level Security aktif tanpa policy: kunci "anon" tidak bisa membaca/menulis apa pun.
-- Service ini memakai kunci service_role (hanya disimpan di server/Vercel) yang melewati RLS.
alter table poli enable row level security;
alter table pasien enable row level security;
alter table antrean enable row level security;

-- Data awal
insert into poli (kode, nama) values
  ('A', 'Poli Umum'),
  ('B', 'Poli Gigi'),
  ('C', 'Poli KIA (Kesehatan Ibu & Anak)')
on conflict (kode) do nothing;
