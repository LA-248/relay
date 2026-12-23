import { z } from 'zod/v4';

export const ChatAuthParamsSchema = z.object({
  room: z.string().min(1),
});
