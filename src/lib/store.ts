import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { demoMode, supabase, HttpError } from './server';
import type { UserData } from './schemas';
let local: DatabaseSync | undefined;
function db() {
  if (!local) {
    const dir = join(process.cwd(), '.data');
    mkdirSync(dir, { recursive: true });
    local = new DatabaseSync(join(dir, 'yoniso.sqlite'));
    local.exec(
      'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS learner_data (id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)',
    );
  }
  return local;
}
export async function readData(id: string): Promise<{ data: UserData; version: number }> {
  if (demoMode()) {
    const row = db().prepare('SELECT data,version FROM learner_data WHERE id=?').get(id) as
      { data: string; version: number } | undefined;
    return row
      ? { data: JSON.parse(row.data), version: row.version }
      : { data: { sessions: [], journals: [] }, version: -1 };
  }
  const client = await supabase();
  const { data, error } = await client
    .from('learner_data')
    .select('data,version')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error('Unable to read learner data');
  return data || { data: { sessions: [], journals: [] }, version: -1 };
}
export async function writeData(id: string, data: UserData, version: number) {
  if (demoMode()) {
    try {
      if (version === -1) {
        db()
          .prepare('INSERT INTO learner_data (id,data,version,updated_at) VALUES (?,?,0,?)')
          .run(id, JSON.stringify(data), new Date().toISOString());
      } else {
        const result = db()
          .prepare(
            'UPDATE learner_data SET data=?,version=version+1,updated_at=? WHERE id=? AND version=?',
          )
          .run(JSON.stringify(data), new Date().toISOString(), id, version);
        if (!result.changes) throw new HttpError(409, 'ข้อมูลเปลี่ยนแปลงแล้ว กรุณาลองใหม่');
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(409, 'ข้อมูลเปลี่ยนแปลงแล้ว กรุณาลองใหม่');
    }
    return;
  }
  const client = await supabase();
  if (version === -1) {
    const { error } = await client.from('learner_data').insert({ id, data, version: 0 });
    if (error) throw new HttpError(409, 'Unable to save; please reload');
  } else {
    const { data: rows, error } = await client
      .from('learner_data')
      .update({ data, version: version + 1, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('version', version)
      .select('id');
    if (error || !rows?.length) throw new HttpError(409, 'ข้อมูลเปลี่ยนแปลงแล้ว กรุณาลองใหม่');
  }
}
export async function deleteData(id: string) {
  if (demoMode()) db().prepare('DELETE FROM learner_data WHERE id=?').run(id);
  else {
    const { error } = await (await supabase()).from('learner_data').delete().eq('id', id);
    if (error) throw new Error('Unable to delete data');
  }
}
