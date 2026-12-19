import { ChatDeletionStatus } from '../schemas/private-chat.schema.ts';
import {
  ChatParticipant,
  ChatParticipantInsertionMetadata,
  InsertedChatParticipant,
} from '../types/chat-participant.ts';
import { query } from '../utils/database.ts';

interface Database {
  query: typeof query;
}

export class ChatParticipants {
  private readonly db: Database;

  constructor(db = { query }) {
    this.db = db;
  }

  createChatParticipantsTable = async (): Promise<void> => {
    await this.db.query(
      `
        CREATE TABLE IF NOT EXISTS chat_participants (
          chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          role TEXT CONSTRAINT group_member_role CHECK (role IN ('owner', 'admin', 'member' )),
          last_read_at TIMESTAMPTZ,
          deleted_at TIMESTAMPTZ,
          joined_at TIMESTAMPTZ DEFAULT NOW(),
          PRIMARY KEY (chat_id, user_id)
        )
      `,
      [],
    );
  };

  insertChatParticipants = async (
    participants: ChatParticipantInsertionMetadata[],
  ): Promise<InsertedChatParticipant[]> => {
    const result = await this.db.query<InsertedChatParticipant>(
      `
        INSERT INTO chat_participants (chat_id, user_id, role) 
        SELECT chat_id, user_id, role
        FROM UNNEST($1::int[], $2::int[], $3::text[])
        AS participants(chat_id, user_id, role)
        RETURNING *
      `,
      [
        participants.map((p) => p.chatId),
        participants.map((p) => p.userId),
        participants.map((p) => p.role),
      ],
    );

    return result.rows;
  };

  getChatParticipants = async (room: string): Promise<ChatParticipant[]> => {
    const result = await this.db.query<ChatParticipant>(
      `
        SELECT
          cp.chat_id,
          cp.user_id,
          cp.role,
          cp.deleted_at,
          cp.joined_at,
          u.username AS name,
          u.profile_picture AS picture
        FROM chat_participants AS cp
        JOIN users AS u ON cp.user_id = u.id
        JOIN chats AS c ON cp.chat_id = c.id
        WHERE c.room = $1
      `,
      [room],
    );

    return result.rows;
  };

  getChatParticipantDeletionStatus = async (
    userId: number,
    room: string,
  ): Promise<ChatDeletionStatus | null> => {
    const result = await this.db.query<ChatDeletionStatus>(
      `
        SELECT deleted_at
        FROM chat_participants
        WHERE user_id = $1 AND room = $2
      `,
      [userId, room],
    );

    return result.rows[0] ?? null;
  };

  softDeleteChatParticipant = async (
    userId: number,
    room: string,
  ): Promise<Date> => {
    const result = await this.db.query(
      `
        UPDATE chat_participants AS cp
        SET deleted_at = NOW()
        FROM chats AS c
        WHERE cp.user_id = $1 
          AND c.room = $2
          AND cp.chat_id = c.id
        RETURNING cp.deleted_at
      `,
      [userId, room],
    );

    return result.rows[0].deleted_at;
  };

  restoreChatParticipant = async (
    userId: number,
    room: string,
  ): Promise<void> => {
    await this.db.query(
      `
        UPDATE chat_participants AS cp
        SET deleted_at = NULL
        FROM chats AS c
        WHERE cp.user_id = $1 
          AND c.room = $2
          AND cp.chat_id = c.id
      `,
      [userId, room],
    );
  };
}
