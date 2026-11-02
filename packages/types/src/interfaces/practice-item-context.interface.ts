/**
 * The optional block shown above an item's `question` — `PracticeItem.context`/
 * `ItemDraft.context` in `schema.prisma`. Shared across every item type (renamed from the old
 * per-type `scenario` field, which only `DescriptiveContentData`/`PerformanceContentData`
 * carried) since `Pebble_Question_Bank.xlsx`'s `question_items` table attaches a context block to
 * any question type, including Multiple Choice (its first sample row is an MCQ with a Java code
 * context block).
 *
 * Matches the bank's two `contextblock_type` rows: `'text'` is its type 1 (markdown — prose,
 * tables, or fenced code, e.g. the Java snippet above), `'image'` is its type 2 (e.g. a UML class
 * diagram or seating diagram the student must read to answer — distinct from
 * `DiagramContentData.referenceDiagram`, which is an admin-only answer key, never sent to a
 * student). `imageUrl` assumes images are hosted somewhere reachable by URL — this app has no
 * file-storage model yet (same gap `ReferenceDiagram`'s "stored inline as text" comment already
 * flags), so where these get uploaded/served from is still open.
 */
export type PracticeItemContext =
  { type: 'text'; markdown: string } | { type: 'image'; imageUrl: string; altText: string };
