import "server-only";
import { audit } from "./audit";
import { normalizeDesign, validateContent, type CardContent, type ProgramKind, type ProgramStatus } from "./cards";
import { db, transaction, type Queryable } from "./db";
import type { BusinessSession } from "./session";

export interface ProgramVersion extends CardContent {
  id: string;
  version: number;
  publishedAt: string | null;
  updatedAt: string;
}

export interface ProgramSummary {
  id: string;
  kind: ProgramKind;
  status: ProgramStatus;
  name: string;
  rewardLabel: string;
  stampsRequired: number | null;
  pointsRequired: number | null;
  design: CardContent["design"];
  hasDraft: boolean;
  members: number;
  createdAt: string;
}

export interface ProgramDetail {
  id: string;
  kind: ProgramKind;
  status: ProgramStatus;
  establishmentId: string;
  published: ProgramVersion | null;
  draft: ProgramVersion | null;
  members: number;
  history: { version: number; publishedAt: string; name: string }[];
}

export function versionFrom(r: Record<string, unknown>): ProgramVersion {
  return {
    id: r.id as string,
    version: r.version as number,
    name: r.name as string,
    description: r.description as string,
    rewardLabel: r.reward_label as string,
    stampsRequired: r.stamps_required as number | null,
    pointsRequired: r.points_required as number | null,
    pointsPerEuro: r.points_per_euro === null ? null : Number(r.points_per_euro),
    terms: r.terms as string,
    design: normalizeDesign(r.design as never),
    publishedAt: (r.published_at as Date | null)?.toISOString() ?? null,
    updatedAt: (r.updated_at as Date).toISOString(),
  };
}

export async function listPrograms(establishmentId: string): Promise<ProgramSummary[]> {
  const { rows } = await db.query(
    `select p.id, p.kind, p.status, p.created_at,
            coalesce(d.name, v.name) as name, coalesce(d.reward_label, v.reward_label) as reward_label,
            coalesce(d.stamps_required, v.stamps_required) as stamps_required,
            coalesce(d.points_required, v.points_required) as points_required,
            coalesce(d.design, v.design) as design,
            (d.id is not null) as has_draft,
            (select count(*)::int from memberships m where m.program_id = p.id) as members
       from programs p
       left join program_versions v on v.id = p.published_version
       left join lateral (
         select * from program_versions x
          where x.program_id = p.id and x.published_at is null
          order by x.version desc limit 1
       ) d on true
      where p.establishment_id = $1
      order by case p.status when 'published' then 0 when 'draft' then 1 else 2 end, p.created_at desc`,
    [establishmentId],
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    name: r.name,
    rewardLabel: r.reward_label,
    stampsRequired: r.stamps_required,
    pointsRequired: r.points_required,
    design: normalizeDesign(r.design),
    hasDraft: r.has_draft,
    members: r.members,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function getProgram(establishmentId: string, programId: string): Promise<ProgramDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(programId)) return null;
  const { rows } = await db.query(
    `select p.id, p.kind, p.status, p.establishment_id, p.published_version,
            (select count(*)::int from memberships m where m.program_id = p.id) as members
       from programs p where p.id = $1 and p.establishment_id = $2`,
    [programId, establishmentId],
  );
  const p = rows[0];
  if (!p) return null;
  const { rows: versions } = await db.query(
    "select * from program_versions where program_id = $1 order by version desc",
    [programId],
  );
  const published = versions.find((v) => v.id === p.published_version);
  const draft = versions.find((v) => v.published_at === null);
  return {
    id: p.id,
    kind: p.kind,
    status: p.status,
    establishmentId: p.establishment_id,
    published: published ? versionFrom(published) : null,
    draft: draft ? versionFrom(draft) : null,
    members: p.members,
    history: versions
      .filter((v) => v.published_at)
      .map((v) => ({ version: v.version, publishedAt: v.published_at.toISOString(), name: v.name })),
  };
}

async function countActivePrograms(client: Queryable, establishmentId: string) {
  const { rows } = await client.query(
    "select count(*)::int as n from programs where establishment_id = $1 and status <> 'archived'",
    [establishmentId],
  );
  return rows[0].n as number;
}

export class CardError extends Error {}

export async function createProgram(session: BusinessSession, kind: ProgramKind, name: string) {
  const limit = session.billing.limits.programs;
  return transaction(async (client) => {
    if (limit !== null && (await countActivePrograms(client, session.establishment.id)) >= limit) {
      throw new CardError(`Votre formule ${session.billing.planName} permet ${limit} carte(s) active(s). Archivez une carte ou changez de formule.`);
    }
    const { rows } = await client.query(
      "insert into programs (establishment_id, kind) values ($1, $2) returning id",
      [session.establishment.id, kind],
    );
    const id = rows[0].id;
    await client.query(
      `insert into program_versions (program_id, version, name, reward_label, stamps_required, points_required, points_per_euro, design, created_by)
       values ($1, 1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        name.trim().slice(0, 40) || "Nouvelle carte",
        kind === "stamps" ? "Une prestation offerte" : "10 € offerts",
        kind === "stamps" ? 10 : null,
        kind === "points" ? 100 : null,
        kind === "points" ? 1 : null,
        normalizeDesign({ logoText: session.establishment.name.slice(0, 30) }),
        session.staffId,
      ],
    );
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "card.create", details: { programId: id, kind } }, client);
    return id as string;
  });
}

/** Enregistre le brouillon. Si seule une version publiée existe, un nouveau brouillon est créé : la version publiée ne change jamais. */
export async function saveDraft(session: BusinessSession, programId: string, content: CardContent) {
  const program = await getProgram(session.establishment.id, programId);
  if (!program) throw new CardError("Carte introuvable.");
  if (program.status === "archived") throw new CardError("Cette carte est archivée. Restaurez-la pour la modifier.");
  const values = [
    content.name.trim().slice(0, 40),
    content.description.trim().slice(0, 300),
    content.rewardLabel.trim().slice(0, 60),
    program.kind === "stamps" ? content.stampsRequired : null,
    program.kind === "points" ? content.pointsRequired : null,
    program.kind === "points" ? content.pointsPerEuro : null,
    content.terms.trim().slice(0, 1000),
    normalizeDesign(content.design),
  ];
  await transaction(async (client) => {
    if (program.draft) {
      await client.query(
        `update program_versions set name = $2, description = $3, reward_label = $4, stamps_required = $5,
                points_required = $6, points_per_euro = $7, terms = $8, design = $9, updated_at = now()
          where id = $1 and published_at is null`,
        [program.draft.id, ...values],
      );
    } else {
      const next = (program.published?.version ?? 0) + 1;
      await client.query(
        `insert into program_versions (program_id, version, name, description, reward_label, stamps_required,
                points_required, points_per_euro, terms, design, created_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [programId, next, ...values, session.staffId],
      );
    }
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "card.save_draft", details: { programId } }, client);
  });
}

export async function publishProgram(session: BusinessSession, programId: string) {
  const program = await getProgram(session.establishment.id, programId);
  if (!program) throw new CardError("Carte introuvable.");
  if (!program.draft) throw new CardError("Aucune modification à publier.");
  if (program.status === "archived") throw new CardError("Cette carte est archivée.");
  const errors = validateContent(program.kind, program.draft);
  if (errors.length) throw new CardError(errors.join(" "));

  await transaction(async (client) => {
    await client.query("update program_versions set published_at = now(), updated_at = now() where id = $1", [program.draft!.id]);
    await client.query("update programs set status = 'published', published_version = $2 where id = $1", [programId, program.draft!.id]);
    // Les soldes et l'historique des clients sont conservés tels quels.
    await client.query("update memberships set updated_at = now() where program_id = $1", [programId]);
    await audit(
      { userId: session.user.id, establishmentId: session.establishment.id, action: "card.publish", details: { programId, version: program.draft!.version } },
      client,
    );
  });
}

export async function discardDraft(session: BusinessSession, programId: string) {
  const program = await getProgram(session.establishment.id, programId);
  if (!program?.draft) return;
  if (!program.published) throw new CardError("Une carte jamais publiée ne peut pas perdre son unique version : archivez-la.");
  await db.query("delete from program_versions where id = $1 and published_at is null", [program.draft.id]);
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "card.discard_draft", details: { programId } });
}

export async function duplicateProgram(session: BusinessSession, programId: string) {
  const program = await getProgram(session.establishment.id, programId);
  if (!program) throw new CardError("Carte introuvable.");
  const source = program.draft ?? program.published!;
  const limit = session.billing.limits.programs;
  return transaction(async (client) => {
    if (limit !== null && (await countActivePrograms(client, session.establishment.id)) >= limit) {
      throw new CardError(`Votre formule ${session.billing.planName} permet ${limit} carte(s) active(s).`);
    }
    const { rows } = await client.query(
      "insert into programs (establishment_id, kind, duplicated_from) values ($1, $2, $3) returning id",
      [session.establishment.id, program.kind, programId],
    );
    await client.query(
      `insert into program_versions (program_id, version, name, description, reward_label, stamps_required,
              points_required, points_per_euro, terms, design, created_by)
       values ($1, 1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        rows[0].id,
        `${source.name} (copie)`.slice(0, 40),
        source.description,
        source.rewardLabel,
        source.stampsRequired,
        source.pointsRequired,
        source.pointsPerEuro,
        source.terms,
        source.design,
        session.staffId,
      ],
    );
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "card.duplicate", details: { from: programId, to: rows[0].id } }, client);
    return rows[0].id as string;
  });
}

/** Archiver : plus d'inscription ni de scan ; les cartes des clients et leur historique restent consultables. */
export async function setArchived(session: BusinessSession, programId: string, archived: boolean) {
  const program = await getProgram(session.establishment.id, programId);
  if (!program) throw new CardError("Carte introuvable.");
  if (!archived) {
    const limit = session.billing.limits.programs;
    if (limit !== null && (await countActivePrograms(db, session.establishment.id)) >= limit) {
      throw new CardError(`Votre formule ${session.billing.planName} permet ${limit} carte(s) active(s).`);
    }
  }
  await db.query(
    `update programs set status = $2, archived_at = $3 where id = $1`,
    [programId, archived ? "archived" : program.published ? "published" : "draft", archived ? new Date() : null],
  );
  await db.query("update memberships set updated_at = now() where program_id = $1", [programId]);
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: archived ? "card.archive" : "card.restore", details: { programId } });
}
