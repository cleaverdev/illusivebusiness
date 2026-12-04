-- Une carte retirée par le client reste dans l'historique ; son pass Wallet devient « annulé ».
alter table memberships add column revoked_at timestamptz;
