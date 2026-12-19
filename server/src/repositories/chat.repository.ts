import {
  ChatLastMessage,
  ChatUpdatedAt,
} from '../schemas/private-chat.schema.ts';
import {
  ChatDto,
  ChatInsertionMetadata,
  ChatRoom,
  InsertedChat,
} from '../types/chat.ts';
import { query } from '../utils/database.ts';

interface Database {
  query: typeof query;
}

export class Chats {
  private readonly db: Database;

  constructor(db = { query }) {
    this.db = db;
  }

  createChatsTable = async (): Promise<void> => {
    await this.db.query(
      `
        CREATE TABLE IF NOT EXISTS chats (
          id SERIAL PRIMARY KEY,
          type TEXT NOT NULL CONSTRAINT chats_type_check CHECK (type IN ('group', 'private')),
          room UUID UNIQUE NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_message_at TIMESTAMPTZ,
          last_message_id INTEGER REFERENCES messages(id),
          name TEXT,
          picture TEXT
        )
      `,
      [],
    );
  };

  insertChat = async (
    chatInsertionMetadata: ChatInsertionMetadata,
  ): Promise<InsertedChat> => {
    const { type, room, name, picture } = chatInsertionMetadata;
    const result = await this.db.query<InsertedChat>(
      `
        INSERT INTO chats (type, room, name, picture)
        VALUES ($1, $2, $3, $4)
        RETURNING id, type, room, created_at, updated_at, last_message_at, last_message_id
      `,
      [type, room, name, picture],
    );

    return result.rows[0];
  };

  getChat = async (userId: number, room: string): Promise<ChatDto> => {
    const result = await this.db.query<ChatDto>(
      `
        SELECT 
          c.id,
          c.room,
          c.type,
          COALESCE(other_user.username, c.name) AS name,
          COALESCE(other_user.profile_picture, c.picture) AS picture,
          c.last_message_id,
          c.created_at,
          c.updated_at,
          cp.last_read_at,
          cp.deleted_at,
          m.content AS last_message_content,
          m.event_time AS last_message_time,
          m.type AS last_message_type
        FROM chats AS c 

        JOIN chat_participants AS cp
          ON c.id = cp.chat_id
          AND cp.user_id = $1

        LEFT JOIN chat_participants AS other_cp
          ON c.id = other_cp.chat_id
          AND other_cp.user_id != $1
          AND c.type = 'private'

        LEFT JOIN users AS other_user
          ON other_cp.user_id = other_user.id

        LEFT JOIN messages AS m
          ON c.last_message_id = m.id

        WHERE cp.deleted_at IS NULL
          AND c.room = $2
      `,
      [userId, room],
    );

    if (!result.rows.length) {
      throw new Error(`Chat not found for room: ${room}, user: ${userId}`);
    }

    return result.rows[0];
  };

  getChats = async (userId: number): Promise<ChatDto[]> => {
    const result = await this.db.query<ChatDto>(
      `
        SELECT 
          c.id,
          c.room,
          c.type,
          COALESCE(other_user.username, c.name) AS name,
          COALESCE(other_user.profile_picture, c.picture) AS picture,
          c.last_message_id,
          c.created_at,
          c.updated_at,
          cp.last_read_at,
          m.content AS last_message_content,
          m.event_time AS last_message_time,
          m.type AS last_message_type
        FROM chats AS c 

        JOIN chat_participants AS cp
          ON c.id = cp.chat_id
          AND cp.user_id = $1

        LEFT JOIN chat_participants AS other_cp
          ON c.id = other_cp.chat_id
          AND other_cp.user_id != $1
          AND c.type = 'private'

        LEFT JOIN users AS other_user
          ON other_cp.user_id = other_user.id

        LEFT JOIN messages AS m
          ON c.last_message_id = m.id

        WHERE cp.deleted_at IS NULL
        ORDER BY updated_at DESC
      `,
      [userId],
    );

    return result.rows;
  };

  getChatRoomsForUser = async (userId: number): Promise<ChatRoom[]> => {
    const result = await this.db.query<ChatRoom>(
      `
        SELECT c.room FROM chats AS c
        JOIN chat_participants AS cp
        ON c.id = cp.chat_id
        WHERE cp.user_id = $1
      `,
      [userId],
    );

    return result.rows;
  };

  getPrivateChatRoomForUserPair = async (
    user1Id: number,
    user2Id: number,
  ): Promise<ChatRoom> => {
    const result = await this.db.query<ChatRoom>(
      `
        SELECT c.room FROM chats AS c
        JOIN chat_participants AS cp1 ON c.id = cp1.chat_id
        JOIN chat_participants AS cp2 ON c.id = cp2.chat_id
        WHERE cp1.user_id = $1 AND cp2.user_id = $2
        AND cp1.user_id <> cp2.user_id
      `,
      [user1Id, user2Id],
    );

    return result.rows[0];
  };

  getChatUpdatedAt = async (room: string): Promise<ChatUpdatedAt> => {
    const result = await this.db.query<ChatUpdatedAt>(
      'SELECT updated_at FROM chats WHERE room = $1',
      [room],
    );

    return result.rows[0];
  };

  getChatLastMessageId = async (room: string): Promise<ChatLastMessage> => {
    const result = await this.db.query<ChatLastMessage>(
      'SELECT last_message_id FROM private_chats WHERE room = $1',
      [room],
    );

    return result.rows[0];
  };

  setChatLastMessageId = async (
    messageId: number,
    room: string,
  ): Promise<ChatUpdatedAt> => {
    const result = await this.db.query<ChatUpdatedAt>(
      `
        UPDATE private_chats
        SET
          last_message_id = $1,
          updated_at = NOW()
        WHERE room = $2
        RETURNING updated_at
      `,
      [messageId, room],
    );

    return result.rows[0];
  };
}
