-- O nome deixou de ser editável na conta, então os já cadastrados recebem aqui as iniciais maiúsculas.
-- Só mexe em quem escreveu tudo minúsculo ou tudo maiúsculo.
UPDATE users SET name = regexp_replace(replace(replace(replace(replace(replace(initcap(name),
  ' De ', ' de '), ' Da ', ' da '), ' Do ', ' do '), ' Das ', ' das '), ' Dos ', ' dos '), ' E ', ' e ', 'g')
WHERE account_type = 'pf' AND (name = lower(name) OR name = upper(name));
