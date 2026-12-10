// Edit-form state built from an API record.
//
// A form must only carry the fields it edits. Spreading the whole record also sends _id, createdAt,
// updatedAt and __v back on save, and the API rejects unknown fields — so every edit of that kind
// of record failed with a 400.

/** `blank` lists the editable fields (with their defaults); values come from `record` when present. */
export function formFromRecord(blank, record) {
  const form = { ...blank }
  for (const key of Object.keys(blank)) {
    if (record?.[key] !== undefined && record[key] !== null) form[key] = record[key]
  }
  return form
}
