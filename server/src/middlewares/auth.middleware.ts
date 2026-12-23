import { NextFunction, Request, Response } from 'express';
import { GroupMemberRole } from '../types/group.ts';
import { ChatParticipants } from '../repositories/chat-participant.repository.ts';
import { ChatAuthParamsSchema } from '../schemas/chat.schema.ts';

export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (req.isAuthenticated() && req.user) {
    return next();
  } else {
    res.status(401).json({
      error: 'Unauthorised',
      message: 'You must be logged in to access this resource',
    });
  }
};

// Room-specific authorisation middleware
// Check if a room exists and/or if the user is a member of it
export const chatRoomAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const result = ChatAuthParamsSchema.safeParse(req.params);
  if (!result.success) {
    console.error('chatRoomAuth: Invalid request params', result.error);
    res.status(400).json({
      error: 'Bad request',
      message: 'The request is invalid',
    });
    return;
  }

  const senderId = Number(req.user?.id);
  const room = result.data.room;

  try {
    const chatParticipantsRepository = new ChatParticipants();
    const chatParticipants =
      await chatParticipantsRepository.getChatParticipants(room);

    if (!chatParticipants) {
      console.log('Error: chat not found');
      res.status(404).json({
        error: 'Not found',
        message: 'This chat does not exist',
        redirectPath: '/',
      });
      return;
    }

    const isParticipant = chatParticipants.some(
      (participant) => participant.user_id === senderId,
    );

    if (!isParticipant) {
      console.log('Error: unauthorised, you are not a member of this chat');

      res.status(403).json({
        error: 'Unauthorised',
        message: 'You are not a member of this chat',
        redirectPath: '/',
      });

      return;
    }

    return next();
  } catch (error) {
    console.log('Internal server error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An unexpected error occurred',
      redirectPath: '/',
    });
  }
};

export const authoriseGroupOwnerAction = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const result = ChatAuthParamsSchema.safeParse(req.params);
  if (!result.success) {
    console.error(
      'authoriseGroupOwnerAction: Invalid request params',
      result.error,
    );
    res.status(400).json({
      error: 'Bad request',
      message: 'The request is invalid',
    });
    return;
  }

  const currentUserId = Number(req.user?.id);
  const room = result.data.room;

  try {
    const chatParticipantsRepository = new ChatParticipants();
    const groupChatParticipants =
      await chatParticipantsRepository.getChatParticipants(room);

    if (!groupChatParticipants) {
      console.log('Error: chat not found');
      res.status(404).json({
        error: 'Not found',
        message: 'This chat does not exist',
        redirectPath: '/',
      });
      return;
    }

    const isOwner = groupChatParticipants.some(
      (member) =>
        member.user_id === currentUserId &&
        member.role === GroupMemberRole.OWNER,
    );

    if (isOwner) {
      return next();
    } else {
      console.error('Error: you are unauthorised to perform this action');
      res.status(403).json({
        error: 'Unauthorised',
        message: 'You are unauthorised to perform this action',
        redirectPath: '/',
      });
      return;
    }
  } catch (error) {
    console.error('Internal server error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An unexpected error occurred',
      redirectPath: '/',
    });
  }
};

// Ensure that only group owners or admins can perform the requested action
export const authoriseGroupOwnerOrAdminAction = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const result = ChatAuthParamsSchema.safeParse(req.params);
  if (!result.success) {
    console.error(
      'authoriseGroupOwnerAction: Invalid request params',
      result.error,
    );
    res.status(400).json({
      error: 'Bad request',
      message: 'The request is invalid',
    });
    return;
  }

  const currentUserId = Number(req.user?.id);
  const room = result.data.room;

  try {
    const chatParticipantsRepository = new ChatParticipants();
    const groupChatParticipants =
      await chatParticipantsRepository.getChatParticipants(room);

    if (!groupChatParticipants) {
      console.log('Error: chat not found');
      res.status(404).json({
        error: 'Not found',
        message: 'This chat does not exist',
        redirectPath: '/',
      });
      return;
    }

    if (!currentUserId) {
      console.log('Error: invalid user ID');
      res.status(401).json({ error: 'Invalid ID' });
      return;
    }

    const currentUser = groupChatParticipants.find(
      (member) => member.user_id === currentUserId,
    );
    const isOwner = currentUser?.role === GroupMemberRole.OWNER;
    const isAdmin = currentUser?.role === GroupMemberRole.ADMIN;

    if (isOwner || isAdmin) {
      return next();
    } else {
      console.log('Error: you are unauthorised to perform this action');
      res.status(403).json({
        error: 'Unauthorised',
        message: 'You are unauthorised to perform this action',
        redirectPath: '/',
      });
      return;
    }
  } catch (error) {
    console.error('Internal server error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An unexpected error occurred',
      redirectPath: '/',
    });
  }
};
