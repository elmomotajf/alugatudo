import type { AccountType } from "../shared/account";
import type { Person } from "../shared/profile";

export type PersonRow = { id: string; name: string; since: string; accountType: AccountType; photoVersion: string | null; verified: boolean; rating: number | null; reviews: number };
export const photoPath = (id: string, version: string | null) => (version ? `/api/users/${id}/photo?v=${version}` : null);

/** Dados públicos de uma pessoa, em um objeto só. `u` é o alias de users. */
export const personJson = (u: string) => `json_build_object(
  'id', ${u}.id, 'name', ${u}.name, 'since', ${u}.created_at, 'accountType', ${u}.account_type, 'verified', ${u}.identity_verified_at IS NOT NULL,
  'photoVersion', (SELECT version FROM user_photos f WHERE f.user_id = ${u}.id),
  'rating', (SELECT round(avg(v.rating), 1) FROM reviews v WHERE v.subject_id = ${u}.id),
  'reviews', (SELECT count(*) FROM reviews v WHERE v.subject_id = ${u}.id))`;
export const toPerson = ({ photoVersion, ...p }: PersonRow): Person => ({ ...p, photo: photoPath(p.id, photoVersion) });
