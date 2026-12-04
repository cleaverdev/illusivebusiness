-- Le QR du pass Apple Wallet change après chaque utilisation : sa génération courante est ici.
alter table memberships add column pass_generation int not null default 0;
create index audit_log_user_action_idx on audit_log (user_id, action, created_at desc);
