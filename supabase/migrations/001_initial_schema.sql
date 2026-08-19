-- Reset schema (drops all tables, types, policies, functions, triggers)
drop schema public cascade;
create schema public;

-- Re-enable pgcrypto
create extension if not exists "pgcrypto";

-- Enums
create type user_role as enum ('teacher', 'student');
create type classroom_tool as enum ('classin', 'voov');
create type booking_status as enum ('confirmed', 'cancelled', 'completed');
create type package_type as enum ('single', 'double', 'bulk_15');
create type payment_status as enum ('pending', 'paid', 'partial', 'waived');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  role user_role not null,
  age integer,
  learning_objective text,
  student_level text,
  teacher_teach text,
  nationality text,
  years_experience integer,
  short_intro text,
  profile_photo_url text,
  wechat_id text,
  classin_id text,
  classin_qr_url text,
  voov_meeting_id text,
  created_at timestamptz not null default now()
);

-- Teacher availability
create table public.teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  slot_start timestamptz not null,
  is_open boolean not null default true,
  created_at timestamptz not null default now(),
  unique (teacher_id, slot_start)
);

-- Student packages
create table public.student_packages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  total_classes integer not null default 15,
  used_classes integer not null default 0,
  price_per_class numeric(10, 2) not null default 150,
  payment_status payment_status not null default 'pending',
  payment_method text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- Bookings
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  package_id uuid references public.student_packages(id) on delete set null,
  slot_start timestamptz not null,
  duration_slots smallint not null check (duration_slots in (1, 2)),
  classroom_tool classroom_tool not null,
  status booking_status not null default 'confirmed',
  package_type package_type not null default 'single',
  classin_qr_url text,
  classin_id text,
  payment_status payment_status not null default 'pending',
  payment_method text,
  cancelled_by uuid references public.profiles(id),
  cancel_reason text,
  cancelled_at timestamptz,
  late_cancel_fee numeric(10, 2),
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_availability_teacher_slot on public.teacher_availability (teacher_id, slot_start);
create index idx_bookings_teacher_slot on public.bookings (teacher_id, slot_start);
create index idx_bookings_student on public.bookings (student_id, slot_start);

-- RLS
alter table public.profiles enable row level security;
alter table public.teacher_availability enable row level security;
alter table public.bookings enable row level security;
alter table public.student_packages enable row level security;

-- Policies
create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id);

create policy "Teachers manage own availability"
  on public.teacher_availability for all
  to authenticated
  using (teacher_id = auth.uid())
  with check (teacher_id = auth.uid());

create policy "Anyone authenticated can view availability"
  on public.teacher_availability for select
  to authenticated
  using (true);

create policy "Students create bookings"
  on public.bookings for insert
  to authenticated
  with check (student_id = auth.uid());

create policy "Participants view bookings"
  on public.bookings for select
  to authenticated
  using (student_id = auth.uid() or teacher_id = auth.uid());

create policy "Participants update bookings"
  on public.bookings for update
  to authenticated
  using (student_id = auth.uid() or teacher_id = auth.uid());

create policy "Students manage own packages"
  on public.student_packages for all
  to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "Teachers view student packages"
  on public.student_packages for select
  to authenticated
  using (teacher_id = auth.uid());

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'student')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
