import pg from 'pg';
const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: true });
await client.connect();
const res = await client.query(`
  select q.id, left(q.question_text, 40) as question, t.name as topic_name, d.name as domain_name, d.code as domain_code
  from questions q
  join topics t on t.id = q.topic_id
  join subsections ss on ss.id = t.subsection_id
  join sections sec on sec.id = ss.section_id
  join domains d on d.id = sec.domain_id
  limit 15
`);
console.table(res.rows);
await client.end();
