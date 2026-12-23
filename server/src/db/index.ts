import dotenv from 'dotenv';
dotenv.config({
  path: process.env.NODE_ENV === 'test' ? '../.env.test' : '../.env',
});

import pg from 'pg';

import { Message } from '../repositories/message.repository.ts';
import { Session } from '../repositories/session.repository.ts';
import { User } from '../repositories/user.repository.ts';
import { Chats } from '../repositories/chat.repository.ts';
import { ChatParticipants } from '../repositories/chat-participant.repository.ts';
const { Pool } = pg;

// Initialise a connection pool
export const pool = new Pool({
  user: process.env.USERNAME,
  host: process.env.HOST,
  database: process.env.DATABASE_NAME,
  password: process.env.DATABASE_PASSWORD,
  port: Number(process.env.DATABASE_PORT),
});

export async function createTables(): Promise<void> {
  try {
    const userRepository = new User();
    await userRepository.createUsersTable();

    const chatRepository = new Chats();
    await chatRepository.createChatsTable();

    const chatParticipantRepository = new ChatParticipants();
    await chatParticipantRepository.createChatParticipantsTable();

    const messageRepository = new Message();
    await messageRepository.createMessagesTable();

    const sessionRepository = new Session();
    await sessionRepository.createSessionsTable();
  } catch (error) {
    console.error('Error creating table:', error);
  }
}
