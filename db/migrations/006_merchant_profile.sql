-- Réponses de l'accueil commerçant (app iPhone et site) : type de commerce et origine du contact.
alter table merchants add column business_type text;
alter table merchants add column referral_source text;
