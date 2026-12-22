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
  user_id: number;
  chat_id: number;
  role: string;
  last_read_at: Date | null;
  deleted_at: Date | null;
  joined_at: Date;
  name: string | null;
  picture: string | null;
};

export type ChatParticipantDeletionStatus = {
  deleted_at: Date | null;
};
