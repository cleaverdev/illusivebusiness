-- Rappel de proximité : position de l'établissement et message affiché par Apple Wallet
-- sur l'écran verrouillé des clients qui passent à côté (champ « locations » du pass).
alter table establishments add column latitude double precision check (latitude between -90 and 90);
alter table establishments add column longitude double precision check (longitude between -180 and 180);
alter table establishments add column nearby_message text check (char_length(nearby_message) <= 80);
