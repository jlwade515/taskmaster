import test from 'node:test';
import assert from 'node:assert/strict';
import { readTable } from '../scripts/sqldump.mjs';

const sql = `CREATE TABLE \`task_briefs\` (
  \`id\` smallint(5) UNSIGNED NOT NULL COMMENT 'Unique identifier',
  \`task_id\` smallint(5) UNSIGNED DEFAULT NULL COMMENT 'Task ID',
  \`brief_text\` varchar(1024) DEFAULT NULL COMMENT 'Task brief text'
) ENGINE=InnoDB;
INSERT INTO \`task_briefs\` (\`id\`, \`task_id\`, \`brief_text\`) VALUES
(1, 1, 'Bring in the most unusual item.'),
(2, 2, 'In the lab there is a watermelon.||Eat as much watermelon as possible.'),
(3, 3, 'It\\'s Greg\\'s, (really), isn''t it'),
(4, NULL, NULL);
INSERT INTO \`task_briefs\` (\`id\`, \`task_id\`, \`brief_text\`) VALUES
(5, 9, 'Line one\\nline two');
`;

test('reads columns and every row across INSERT blocks', () => {
  const t = readTable(sql);
  assert.deepEqual(t.cols, ['id', 'task_id', 'brief_text']);
  assert.equal(t.rows.length, 5);
  assert.equal(t.rows[1].brief_text, 'In the lab there is a watermelon.||Eat as much watermelon as possible.');
});

test('handles escaped quotes, doubled quotes, commas and parentheses inside strings', () => {
  const t = readTable(sql);
  assert.equal(t.rows[2].brief_text, "It's Greg's, (really), isn't it");
  assert.equal(t.rows[4].brief_text, 'Line one\nline two');
});

test('NULL becomes null and numbers stay numbers', () => {
  const t = readTable(sql);
  assert.equal(t.rows[3].task_id, null);
  assert.equal(t.rows[0].id, 1);
});
