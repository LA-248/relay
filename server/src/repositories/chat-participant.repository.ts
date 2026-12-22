import {
  ChatParticipant,
  ChatParticipantDeletionStatus,
  ChatParticipantInsertionMetadata,
  InsertedChatParticipant,
} from '../types/chat-participant.ts';
import { GroupMemberRole } from '../types/group.ts';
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

  getChatParticipant = async (userId: number): Promise<ChatParticipant> => {
    const result = await this.db.query<ChatParticipant>(
      `
        SELECT
          cp.user_id,
          cp.chat_id,
          cp.role,
          cp.last_read_at,
          cp.deleted_at,
          cp.joined_at,
          u.username AS name,
          u.profile_picture AS picture
        FROM chat_participants AS cp
        JOIN users AS u ON cp.user_id = u.id
        JOIN chats AS c ON cp.chat_id = c.id
        WHERE cp.user_id = $1
      `,
      [userId],
    );

    return result.rows[0];
  };

  getChatParticipants = async (room: string): Promise<ChatParticipant[]> => {
    const result = await this.db.query<ChatParticipant>(
      `
        SELECT
          cp.user_id,
          cp.chat_id,
          cp.role,
          cp.last_read_at,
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
  ): Promise<ChatParticipantDeletionStatus> => {
    const result = await this.db.query<ChatParticipantDeletionStatus>(
      `
        SELECT deleted_at
        FROM chat_participants
        WHERE user_id = $1 AND room = $2
      `,
      [userId, room],
    );

    return result.rows[0] ?? null;
  };

  getRandomGroupChatParticipant = async (
    userId: number,
    room: string,
  ): Promise<ChatParticipantDeletionStatus> => {
    const result = await this.db.query<ChatParticipantDeletionStatus>(
      `
        SELECT cp.user_id, cp.role
        FROM chat_participants AS cp
        JOIN chats c ON cp.chat_id = c.id
        WHERE cp.user_id = $1
          AND c.room = $2
      `,
      [userId, room],
    );

    return result.rows[0] ?? null;
  };

  updateChatParticipantLastReadAt = async (
    userId: number,
    room: string,
  ): Promise<Date> => {
    const result = await this.db.query(
      `
        UPDATE chat_participants AS cp
        SET last_read_at = NOW()
        FROM chats AS c
        WHERE cp.user_id = $1 
          AND c.room = $2
          AND cp.chat_id = c.id
        RETURNING cp.last_read_at
      `,
      [userId, room],
    );

    return result.rows[0].deleted_at;
  };

  updateGroupChatParticipantRole = async (
    role: GroupMemberRole,
    chatId: number,
    userId: number,
  ): Promise<Pick<ChatParticipant, 'user_id' | 'role'>> => {
    const result = await this.db.query<
      Pick<ChatParticipant, 'user_id' | 'role'>
    >(
      `
      UPDATE chat_participants AS cp
      SET role = $1
      FROM chats AS c
      WHERE cp.chat_id = $2 
        AND cp.user_id = $3
        AND cp.chat_id = c.id
      RETURNING user_id, role
      `,
      [role, chatId, userId],
    );

    return result.rows[0];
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

  // NOTE: USING is a clause that allows another table to be referenced in a DELETE statement
  deleteGroupChatParticipant = async (
    chatId: number,
    userId: number,
  ): Promise<Pick<ChatParticipant, 'user_id' | 'role'>> => {
    const result = await this.db.query<
      Pick<ChatParticipant, 'user_id' | 'role'>
    >(
      `
        DELETE FROM chat_participants
        USING chats c
        WHERE cp.chat_id = c.id
          AND cp.chat_id = $1
          AND cp.user_id = $2
          AND c.type = 'group'
        RETURNING cp.user_id, cp.role
      `,
      [chatId, userId],
    );

    return result.rows[0];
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
          AND cp.deleted_at IS NOT NULL
      `,
      [userId, room],
    );
  };
}
