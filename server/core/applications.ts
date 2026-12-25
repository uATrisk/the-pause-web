import "server-only";
import { tidyLanguages, tidyLines, tidyList, tidyName, tidyTitle } from "@/lib/tidy";
import { createHmac, timingSafeEqual } from "node:crypto";
import { desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Tx } from "@/db";
import { therapist, therapistApplication } from "@/db/schema";
import type {
  ApplicationDraft, ApplicationDto, ApplicationRowDto, ApproveApplicationInput, OpenApplicationDto, SaveApplicationInput,
} from "@/lib/contracts";
import { indiaDate } from "@/lib/dates";
import { INVITE_DAYS } from "@/lib/policy";
import { note } from "./activity";
import { appUrl } from "./env";
import { AppError, parse } from "./errors";
import { insertTherapist, linkLogin, loginEmail, setShown, shownTopics, therapistSchema } from "./therapists";

type Row = typeof therapistApplication.$inferSelect;

// ---------- The private link ----------

const BYTES = 16;

function signature(id: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is missing.");
  return createHmac("sha256", secret).update(`therapist-invite:${id}`).digest().subarray(0, BYTES);
}

/** The id and a signature that only this server can make. So the admin can copy the link again, and the database never holds it. */
export function inviteToken(id: string) {
  return Buffer.concat([Buffer.from(id.replaceAll("-", ""), "hex"), signature(id)]).toString("base64url");
}

const inviteLink = (id: string) => `${appUrl()}/join/${inviteToken(id)}`;

/** The id inside a genuine link, or null. */
function idOf(token: unknown) {
  if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) return null;
  const bytes = Buffer.from(token, "base64url");
  const id = bytes.subarray(0, BYTES).toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  return timingSafeEqual(bytes.subarray(BYTES), signature(id)) ? id : null;
}

/** For counting tries, without a try ever reaching the database. */
export function inviteOf(token: unknown) {
  const id = idOf(token);
  if (!id) throw new AppError("NOT_FOUND");
  return id;
}

const lastDay = () => sql`now() + make_interval(days => ${INVITE_DAYS})`;
const isOver = (row: Pick<Row, "status" | "expiresAt">) => row.status === "open" && row.expiresAt <= new Date();

async function locked(tx: Tx, id: string) {
  const [row] = await tx.select().from(therapistApplication).where(eq(therapistApplication.id, id)).for("update");
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

// ---------- The therapist's side ----------

const EMPTY: ApplicationDraft = {
  name: "", title: "", qualifications: "", registration: "", bio: "", languages: [], topicSlugs: [],
  sessionMinutes: null, feeClinicPaise: null, feeOnlinePaise: null, email: "",
};

const loose = (most: number) => z.string().max(most, `Use up to ${most} letters.`);
/** A number that makes no sense is kept as "nothing yet". */
const looseNumber = z.number().int().min(0).max(10_000_000).nullable().catch(null);

/** Half-finished answers are fine here. Only their size is limited. */
const draftSchema = z.object({
  name: loose(80), title: loose(80), qualifications: loose(200), registration: loose(80), bio: loose(1500),
  languages: z.array(z.string().max(200)).max(40).transform(tidyLanguages).pipe(z.array(z.string().max(30, "One of these is too long. Add one language at a time."))),
  topicSlugs: z.array(z.string().max(60)).max(60),
  sessionMinutes: looseNumber, feeClinicPaise: looseNumber, feeOnlinePaise: looseNumber,
  email: loose(200),
});

/** What was written, as it will stand in the profile. */
const tidyDraft = (draft: ApplicationDraft): ApplicationDraft => ({
  ...draft, name: tidyName(draft.name), title: tidyTitle(draft.title), qualifications: tidyList(draft.qualifications),
  languages: tidyLanguages(draft.languages), bio: tidyLines(draft.bio),
});

/** The form behind a link, or null when the link is wrong, too old, cancelled or used up. */
export async function openApplication(token: string): Promise<OpenApplicationDto | null> {
  const id = idOf(token);
  if (!id) return null;
  const [found] = await getDb().select({ row: therapistApplication, userId: therapist.userId }).from(therapistApplication)
    .leftJoin(therapist, eq(therapist.id, therapistApplication.therapistId)).where(eq(therapistApplication.id, id));
  if (!found) return null;
  const { row, userId } = found;
  if (isOver(row) || row.status === "closed") return null;
  // Once sent, the link shows only that it arrived, and later that it was approved.
  if (row.status !== "open") {
    return { status: row.status, draft: EMPTY, photo: null, note: null, topics: [], missing: [], hasLogin: userId !== null };
  }
  return {
    status: "open", draft: row.draft ? tidyDraft(row.draft) : { ...EMPTY, name: tidyName(row.invitedName) }, photo: row.photoBase64, note: row.note, topics: await shownTopics(),
    missing: row.draft ? Object.keys(problems(row.draft)) : [], hasLogin: false,
  };
}

/**
 * Keeps what is written so far, and says what is still wrong or missing. Those go to the screen, which shows
 * only the ones the person has reached. With `send`, it goes to the clinic if nothing is wrong.
 */
export async function saveApplication({ token, draft, photo, send }: SaveApplicationInput): Promise<{ sent: boolean; wrong: Record<string, string> }> {
  const id = inviteOf(token);
  const data = parse(draftSchema, draft);
  const picture = parse(z.object({ photo: therapistSchema.shape.photo, send: z.boolean() }), { photo, send }).photo;
  return getDb().transaction(async (tx) => {
    const row = await locked(tx, id);
    if (isOver(row) || row.status === "approved" || row.status === "closed") throw new AppError("NOT_FOUND");
    if (row.status === "sent") return { sent: true, wrong: {} };
    const wrong = problems(data);
    const sent = send && Object.keys(wrong).length === 0;
    await tx.update(therapistApplication).set({
      draft: data, updatedAt: sql`now()`,
      ...(picture !== undefined && { photoBase64: picture }),
      ...(sent && { status: "sent" as const, sentAt: sql`now()`, note: null }),
    }).where(eq(therapistApplication.id, id));
    return { sent, wrong };
  });
}

/** The same checks as on the admin page, plus the login email. */
function problems(draft: ApplicationDraft): Record<string, string> {
  try {
    const { sessionMinutes, ...rest } = draft;
    parse(therapistSchema.and(z.object({ email: loginEmail })), { ...rest, sessionMinutes: sessionMinutes ?? NaN });
    return {};
  } catch (error) {
    if (error instanceof AppError && error.fields) return error.fields;
    throw error;
  }
}

// ---------- The admin's side ----------

export async function inviteTherapist(actorId: string, name: string) {
  const { name: invitedName } = parse(z.object({
    name: z.string().transform(tidyName).pipe(z.string().min(1, "Type the therapist’s name.").max(80, "Use up to 80 letters.")),
  }), { name });
  return getDb().transaction(async (tx) => {
    const [row] = await tx.insert(therapistApplication).values({ invitedName, invitedBy: actorId, expiresAt: lastDay() })
      .returning({ id: therapistApplication.id });
    await note(tx, actorId, "form_invited", { detail: invitedName });
    return { link: inviteLink(row.id) };
  });
}

type Glance = Omit<Row, "photoBase64">;
const nameOf = (row: Glance) => tidyName(row.draft?.name ?? "") || tidyName(row.invitedName);

function stateOf(row: Glance): ApplicationRowDto["state"] {
  if (row.status === "sent") return "sent";
  if (isOver(row)) return "expired";
  if (row.note) return "returned";
  return row.draft ? "started" : "invited";
}

export async function listApplications(): Promise<ApplicationRowDto[]> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- a list never carries whole pictures
  const { photoBase64, ...columns } = getTableColumns(therapistApplication);
  const rows = await getDb().select(columns).from(therapistApplication)
    .where(inArray(therapistApplication.status, ["open", "sent"])).orderBy(desc(therapistApplication.updatedAt));
  return rows.map((row) => ({
    id: row.id, name: nameOf(row), state: stateOf(row), until: indiaDate(row.expiresAt), link: inviteLink(row.id),
  }));
}

/** A finished form, to read and change before approving. */
export async function sentApplication(id: string): Promise<ApplicationDto | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await getDb().select().from(therapistApplication).where(eq(therapistApplication.id, id));
  if (row?.status !== "sent" || !row.draft) return null;
  return { id: row.id, name: nameOf(row), draft: tidyDraft(row.draft), photo: row.photoBase64 };
}

async function waiting(tx: Tx, id: string) {
  const row = await locked(tx, id);
  if (row.status !== "sent") throw new AppError("WRONG_STATE", undefined, "Someone has already answered this form.");
  return row;
}

/** Makes the profile from what the admin sees on the screen, not from what the therapist sent. All of it, or nothing. */
export async function approveApplication(actorId: string, { id, therapist: input, email, isDemo, show }: ApproveApplicationInput) {
  return getDb().transaction(async (tx) => {
    const row = await waiting(tx, id);
    const photo = input.photo === undefined ? row.photoBase64 : input.photo;
    const added = await insertTherapist(tx, actorId, { ...input, photo }, isDemo, "approved");
    if (email.trim()) await linkLogin(tx, actorId, added.id, email);
    if (show) await setShown(tx, actorId, added.id, true);
    await tx.update(therapistApplication).set({
      status: "approved", therapistId: added.id, decidedBy: actorId, draft: null, photoBase64: null, note: null, updatedAt: sql`now()`,
    }).where(eq(therapistApplication.id, id));
    return added;
  });
}

/** Opens the same link again, with what should change. */
export async function returnApplication(actorId: string, id: string, rawNote: string) {
  const { note: words } = parse(z.object({
    note: z.string().trim().min(1, "Write what should change.").max(500, "Use up to 500 letters."),
  }), { note: rawNote });
  return getDb().transaction(async (tx) => {
    const row = await waiting(tx, id);
    await note(tx, actorId, "form_returned", { detail: nameOf(row) });
    await tx.update(therapistApplication).set({ status: "open", note: words, expiresAt: lastDay(), updatedAt: sql`now()` })
      .where(eq(therapistApplication.id, id));
    return { link: inviteLink(id) };
  });
}

/** Declines a form or cancels a link. The link stops working and what was written is deleted. */
export async function closeApplication(actorId: string, id: string) {
  return getDb().transaction(async (tx) => {
    const row = await locked(tx, id);
    if (row.status === "approved") throw new AppError("WRONG_STATE", undefined, "This therapist is already approved.");
    await note(tx, actorId, "form_closed", { detail: nameOf(row) });
    await tx.update(therapistApplication).set({
      status: "closed", decidedBy: actorId, draft: null, photoBase64: null, note: null, updatedAt: sql`now()`,
    }).where(eq(therapistApplication.id, id));
    return { closed: true as const };
  });
}
