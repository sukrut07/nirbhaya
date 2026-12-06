import { z } from 'zod';

export const createConversationSchema = z.object({
  type: z.enum(['direct', 'group']).default('direct'),
  title: z.string().max(100).optional(),
  participantUserIds: z.array(z.string()).min(1, 'At least one participant required').max(50),
});

export const sendMessageSchema = z.object({
  conversationId: z.string().min(1, 'Conversation ID is required'),
  text: z.string().min(1, 'Message text cannot be empty').max(2000),
  mediaUrl: z.string().url().optional(),
});
