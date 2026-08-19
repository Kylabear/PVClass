alter table public.profiles
  add column if not exists age integer,
  add column if not exists learning_objective text,
  add column if not exists student_level text,
  add column if not exists profile_photo_url text;

update public.profiles
set age = 0
where age is null;

update public.profiles
set learning_objective = 'To improve communication and confidence in class.'
where learning_objective is null;

update public.profiles
set student_level = 'Foundation / Pre-A1'
where student_level is null;

alter table public.profiles
  alter column age set default 0,
  alter column learning_objective set default 'To improve communication and confidence in class.',
  alter column student_level set default 'Foundation / Pre-A1';
