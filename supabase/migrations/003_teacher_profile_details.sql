alter table public.profiles
  add column if not exists teacher_teach text,
  add column if not exists nationality text,
  add column if not exists years_experience integer,
  add column if not exists short_intro text;

update public.profiles
set teacher_teach = 'English conversation and general learning'
where teacher_teach is null;

update public.profiles
set nationality = 'Unknown'
where nationality is null;

update public.profiles
set years_experience = 0
where years_experience is null;

update public.profiles
set short_intro = 'I help students improve their communication and confidence in class.'
where short_intro is null;

alter table public.profiles
  alter column teacher_teach set default 'English conversation and general learning',
  alter column nationality set default 'Unknown',
  alter column years_experience set default 0,
  alter column short_intro set default 'I help students improve their communication and confidence in class.';
