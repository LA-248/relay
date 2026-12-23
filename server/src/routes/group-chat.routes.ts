import express from 'express';
import {
  addMembers,
  createGroupChat,
  deleteGroupChat,
  leaveGroup,
  permanentlyDeleteGroup,
  removeKickedGroupMember,
  getGroupInfo,
  getMemberUsernames,
  updateGroupPicture,
  updateLastMessageId,
  updateLastReadStatus,
  updateGroupMemberRole,
} from '../controllers/group.controller.ts';
import {
  authoriseGroupOwnerAction,
  authoriseGroupOwnerOrAdminAction,
  chatRoomAuth,
  requireAuth,
} from '../middlewares/auth.middleware.ts';
import { validate } from '../middlewares/validation.middleware.ts';
import {
  AddGroupMembersSchema,
  CreateGroupChatSchema,
  GroupIdAndRoomParamsSchema,
  GroupIdSchema,
  GroupChatRoomSchema,
  PermanentlyDeleteGroupParamsSchema,
  RemoveKickedGroupMemberParamsSchema,
  UpdateGroupPictureParamsSchema,
  UpdateLastMessageIdBodySchema,
  UpdateLastMessageIdParamsSchema,
  UpdateLastReadStatusParamsSchema,
  UpdateMemberRoleBodySchema,
  UpdateMemberRoleParamsSchema,
} from '../schemas/group.schema.ts';
import { mediaUploadMiddleware } from '../middlewares/media-upload.middleware.ts';
import { MulterUploadField, S3AvatarStoragePath } from '../types/chat.ts';

const groupChatsRouter = express.Router();
groupChatsRouter.use(requireAuth);

groupChatsRouter.post(
  '/',
  validate({ body: CreateGroupChatSchema }),
  createGroupChat,
);
groupChatsRouter.post(
  '/:room/members',
  chatRoomAuth,
  validate({ body: AddGroupMembersSchema }),
  addMembers,
);
groupChatsRouter.post(
  '/:groupId/pictures',
  chatRoomAuth,
  validate({ params: UpdateGroupPictureParamsSchema }),
  mediaUploadMiddleware(
    MulterUploadField.GROUP_PICTURE,
    S3AvatarStoragePath.GROUP_AVATARS,
  ),
  updateGroupPicture,
);

groupChatsRouter.get(
  '/:room',
  chatRoomAuth,
  validate({ params: GroupChatRoomSchema }),
  getGroupInfo,
);
groupChatsRouter.get(
  '/:groupId/members',
  chatRoomAuth,
  validate({ params: GroupIdSchema }),
  getMemberUsernames,
);

groupChatsRouter.delete(
  '/:groupId/members/me',
  chatRoomAuth,
  validate({ params: GroupIdSchema }),
  leaveGroup,
);
groupChatsRouter.delete(
  '/:groupId/members/:userId',
  chatRoomAuth,
  authoriseGroupOwnerOrAdminAction,
  validate({ params: RemoveKickedGroupMemberParamsSchema }),
  removeKickedGroupMember,
);
groupChatsRouter.delete(
  '/:groupId',
  chatRoomAuth,
  authoriseGroupOwnerAction,
  validate({ params: PermanentlyDeleteGroupParamsSchema }),
  permanentlyDeleteGroup,
);
groupChatsRouter.delete(
  '/:groupId/rooms/:room',
  chatRoomAuth,
  validate({ params: GroupIdAndRoomParamsSchema }),
  deleteGroupChat,
);

groupChatsRouter.put(
  '/:room/last_message',
  chatRoomAuth,
  validate({
    body: UpdateLastMessageIdBodySchema,
    params: UpdateLastMessageIdParamsSchema,
  }),
  updateLastMessageId,
);
groupChatsRouter.put(
  '/:groupId/members/:userId',
  chatRoomAuth,
  authoriseGroupOwnerAction,
  validate({
    body: UpdateMemberRoleBodySchema,
    params: UpdateMemberRoleParamsSchema,
  }),
  updateGroupMemberRole,
);
groupChatsRouter.put(
  '/:groupId/members/:userId/last_read',
  chatRoomAuth,
  validate({
    params: UpdateLastReadStatusParamsSchema,
  }),
  updateLastReadStatus,
);

export default groupChatsRouter;
