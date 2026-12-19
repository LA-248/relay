import { GroupMemberRole } from './group.ts';

export type ChatParticipantInsertionMetadata = {
  chatId: number;
  userId: number;
  role: GroupMemberRole | null;
};

export type InsertedChatParticipant = {
  chatId: number;
  userId: number;
  role: GroupMemberRole | null;
};

export type ChatParticipant = {
  chat_id: number;
  user_id: number;
  role: string;
  deleted_at: Date | null;
  joined_at: Date;
  name: string;
  picture: string;
};
