import { GroupChatRoom } from '../schemas/group.schema.ts';
import { ChatLastMessage } from '../schemas/private-chat.schema.ts';
import {
  ChatDto,
  ChatInsertionMetadata,
  ChatRoom,
  ChatUpdatedAt,
  GroupChatInfo,
  InsertedChat,
  PrivateChatInfo,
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
          last_message_id INTEGER REFERENCES messages(id) ON DELETE SET NULL,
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
          m.created_at AS last_message_time,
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
        ORDER BY last_message_at DESC
      `,
      [userId],
    );

    return result.rows;
  };

  getPrivateChatInfo = async (
    userId: number,
    room: string,
  ): Promise<PrivateChatInfo> => {
    const result = await this.db.query<PrivateChatInfo>(
      `
        SELECT
          c.id,
          c.room,
          other_user.id AS user_id,
          other_user.username,
          other_user.profile_picture
        FROM chats AS c

        JOIN chat_participants AS cp
          ON c.id = cp.chat_id
          AND cp.user_id = $1

        JOIN chat_participants AS other_cp
          ON c.id = other_cp.chat_id
          AND other_cp.user_id != $1

        JOIN users AS other_user
          ON other_cp.user_id = other_user.id

        WHERE c.room = $2
          AND c.type = 'private'
          AND cp.deleted_at IS NULL
      `,
      [userId, room],
    );

    return result.rows[0];
  };

  getGroupChatInfo = async (room: string): Promise<GroupChatInfo> => {
    const result = await this.db.query<GroupChatInfo>(
      `
        SELECT
          id,
          name,
          picture
        FROM chats
        WHERE room = $2 AND type = 'group'
      `,
      [room],
    );

    return result.rows[0];
  };

  getGroupChatPicture = async (room: string): Promise<GroupChatInfo> => {
    const result = await this.db.query<GroupChatInfo>(
      `
        SELECT picture FROM chats
        WHERE id = $1 AND type = 'group'
      `,
      [room],
    );

    return result.rows[0];
  };

  getGroupChatRoom = async (id: number): Promise<GroupChatRoom> => {
    const result = await this.db.query<GroupChatRoom>(
      `
        SELECT
          room,
        FROM chats
        WHERE id = $1 AND type = 'group'
      `,
      [id],
    );

    return result.rows[0];
  };

  getChatRoomsForUser = async (userId: number): Promise<ChatRoom[]> => {
    const result = await this.db.query<ChatRoom>(
      `
        SELECT c.room
        FROM chats AS c
        JOIN chat_participants AS cp
          ON c.id = cp.chat_id
        WHERE cp.user_id = $1
      `,
      [userId],
    );

    return result.rows;
  };

  getGroupRoomsForUser = async (userId: number): Promise<ChatRoom[]> => {
    const result = await this.db.query<ChatRoom>(
      `
        SELECT c.room
        FROM chats AS c
        JOIN chat_participants AS cp
          ON c.id = cp.chat_id
        WHERE cp.user_id = $1
          AND c.type = 'group'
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
      'SELECT last_message_id FROM chats WHERE room = $1',
      [room],
    );

    return result.rows[0];
  };

  // NOTE:
  // FROM allows another table to be used as a data source for the update
  // Here, we need to retrieve the latest message of a room before updating it
  updateChatLastMessage = async (room: string): Promise<void> => {
    await this.db.query(
      `
        UPDATE chats AS c
        SET
          last_message_id = m.id
          last_message_at = m.created_at
        FROM (
          SELECT id, created_at
          FROM messages
          WHERE room = $2
          ORDER BY created_at DESC, id DESC
          LIMIT 1
        ) m 
        WHERE c.room = $2
        RETURNING
          c.last_message_id,
          c.last_message_at
      `,
      [room],
    );
  };

  updateGroupChatPicture = async (
    fileName: string,
    chatId: number,
  ): Promise<void> => {
    await this.db.query(
      `
        UPDATE chats
        SET picture = $1
        WHERE id = $2 AND type = 'group'
      `,
      [fileName, chatId],
    );
  };

  deleteGroupChat = async (id: number): Promise<void> => {
    await this.db.query('DELETE FROM chats WHERE id = $1', [id]);
  };
}
