import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getCurrentUser, type User } from "./auth";
import { db } from "./db";

export interface ClientSession {
  user: User;
  customerId: string;
}

/** Client connecté. Tout compte Illusive peut avoir un portefeuille : il est créé au premier accès. */
export const getClientSession = cache(async (next?: string): Promise<ClientSession> => {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/client/connexion?suite=${encodeURIComponent(next)}` : "/client/connexion");
  const { rows } = await db.query(
    `insert into customers (user_id) values ($1)
     on conflict (user_id) do update set user_id = excluded.user_id returning id`,
    [user.id],
  );
  return { user, customerId: rows[0].id };
});
