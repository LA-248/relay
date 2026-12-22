import { query } from '../utils/database.ts';

interface Database {
  query: typeof query;
}

export class Blocks {
  private readonly db: Database;

  constructor(db = { query }) {
    this.db = db;
  }

  createBlocksTable = async (): Promise<void> => {
    await this.db.query(
      `
        CREATE TABLE IF NOT EXISTS blocks (
          blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (blocker_id, blocked_id),
          CONSTRAINT blocks_no_self_block CHECK (blocker_id <> blocked_id)
        )
      `,
      [],
    );

    await this.db.query(
      `
        CREATE INDEX IF NOT EXISTS idx_blocks_blocked_id
        ON blocks (blocked_id)
      `,
      [],
    );
  };
}
