// The single place a raw PocketBase record becomes an app-owned DTO (D-04).
// One mapper per type: camel-cases the columns, drops the SDK collection
// metadata, and normalises the date columns.
import type {
  Child,
  Entry,
  NoteStatus,
  Parent,
  SubmissionStatus,
  YearConfig,
} from './types';

type Recordish = Record<string, unknown>;

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

function num(v: unknown): number {
  return typeof v === 'number' ? v : Number(v ?? 0);
}

/**
 * PocketBase's `date` field type stores a full ISO datetime internally and
 * returns it that way ("2019-04-25 00:00:00.000Z") even for a value written as
 * "YYYY-MM-DD". An unset optional date comes back as "". This keeps only the
 * calendar-date prefix and maps an absent value to null — never "" and never a
 * synthesised today (D-11, D-18).
 */
function nullableYmd(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(v.trim());
  return match ? match[1] : null;
}

export function mapChildRecord(record: Recordish): Child {
  return {
    id: str(record.id),
    name: str(record.name),
    birthDate: nullableYmd(record.birth_date),
    archivedAt: nullableYmd(record.archived_at),
    createdAt: str(record.created),
    updatedAt: str(record.updated),
  };
}

/**
 * A raw `entries` record → the app-owned Entry DTO. `child` / `parent` come
 * back as plain relation id strings (the queries never `expand`). The two
 * `date` columns are stripped to their "YYYY-MM-DD" prefix by nullableYmd; they
 * are required, so `?? ''` is only a defensive fallback. `comment` normalises
 * "" to null the way the child mappers normalise absent values.
 */
export function mapEntryRecord(record: Recordish): Entry {
  const comment = str(record.comment);
  return {
    id: str(record.id),
    childId: str(record.child),
    parentId: str(record.parent),
    startDate: nullableYmd(record.start_date) ?? '',
    endDate: nullableYmd(record.end_date) ?? '',
    noteStatus: str(record.note_status) as NoteStatus,
    submissionStatus: str(record.submission_status) as SubmissionStatus,
    comment: comment === '' ? null : comment,
    createdAt: str(record.created),
    updatedAt: str(record.updated),
  };
}

export function mapParentRecord(record: Recordish): Parent {
  return {
    id: str(record.id),
    displayName: str(record.display_name),
  };
}

export function mapYearConfigRecord(record: Recordish): YearConfig {
  return {
    id: str(record.id),
    year: num(record.year),
    perChildLimit: num(record.per_child_limit),
    perParentCap: num(record.per_parent_cap),
  };
}
