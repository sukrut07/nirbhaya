import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../../config/firebase';
import { ConversationDoc, MessageDoc } from '../../types/firestore.types';
import { UserProfile } from '../../types/user.types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export class MessagingService {
  private conversationsCol = db.collection('conversations');
  private messagesCol = db.collection('messages');
  private usersCol = db.collection('users');

  /**
   * Create or find existing direct conversation, or create a group conversation
   */
  async createConversation(
    userId: string,
    dto: {
      type: 'direct' | 'group';
      title?: string;
      participantUserIds: string[];
    }
  ): Promise<ConversationDoc> {
    const participants = Array.from(new Set([userId, ...dto.participantUserIds]));

    if (dto.type === 'direct') {
      if (participants.length !== 2) {
        throw new BadRequestError('Direct conversations must have exactly 2 participants', 'INVALID_PARTICIPANTS');
      }

      const otherUserId = participants.find((id) => id !== userId)!;

      // Check block status between users
      const [currentUserSnap, otherUserSnap] = await Promise.all([
        this.usersCol.doc(userId).get(),
        this.usersCol.doc(otherUserId).get(),
      ]);

      if (!otherUserSnap.exists) {
        throw new NotFoundError('Recipient user not found', 'RECIPIENT_NOT_FOUND');
      }

      const currentUser = currentUserSnap.data() as UserProfile;
      const otherUser = otherUserSnap.data() as UserProfile;

      if (currentUser?.blockedUserIds?.includes(otherUserId) || otherUser?.blockedUserIds?.includes(userId)) {
        throw new ForbiddenError('Cannot start conversation due to user block settings', 'USER_BLOCKED');
      }

      // Check if direct conversation already exists
      const existingSnap = await this.conversationsCol
        .where('type', '==', 'direct')
        .where('participantUserIds', 'array-contains', userId)
        .get();

      const existingConv = existingSnap.docs.find((doc) => {
        const data = doc.data() as ConversationDoc;
        return data.participantUserIds.includes(otherUserId);
      });

      if (existingConv) {
        return existingConv.data() as ConversationDoc;
      }
    }

    const docRef = this.conversationsCol.doc();
    const now = Timestamp.now();

    const conversation: ConversationDoc = {
      id: docRef.id,
      type: dto.type,
      title: dto.title?.trim(),
      participantUserIds: participants,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };

    await docRef.set(conversation);
    logger.info(`Conversation created: ${docRef.id} (${dto.type})`);
    return conversation;
  }

  /**
   * List conversations for user
   */
  async listConversations(userId: string): Promise<ConversationDoc[]> {
    const snap = await this.conversationsCol
      .where('participantUserIds', 'array-contains', userId)
      .orderBy('updatedAt', 'desc')
      .get();

    return snap.docs.map((doc) => doc.data() as ConversationDoc);
  }

  /**
   * Send a message to a conversation
   */
  async sendMessage(
    userId: string,
    dto: {
      conversationId: string;
      text: string;
      mediaUrl?: string;
    }
  ): Promise<MessageDoc> {
    const convRef = this.conversationsCol.doc(dto.conversationId);
    const convSnap = await convRef.get();

    if (!convSnap.exists) {
      throw new NotFoundError('Conversation not found', 'CONVERSATION_NOT_FOUND');
    }

    const convData = convSnap.data() as ConversationDoc;
    if (!convData.participantUserIds.includes(userId)) {
      throw new ForbiddenError('Not a participant in this conversation', 'NOT_PARTICIPANT');
    }

    // Get sender display name
    const senderSnap = await this.usersCol.doc(userId).get();
    const senderName = senderSnap.data()?.fullName || 'User';

    const msgRef = this.messagesCol.doc();
    const now = Timestamp.now();

    const message: MessageDoc = {
      id: msgRef.id,
      conversationId: dto.conversationId,
      senderId: userId,
      senderName,
      text: dto.text.trim(),
      mediaUrl: dto.mediaUrl,
      readByUserIds: [userId],
      createdAt: now,
    };

    const batch = db.batch();
    batch.set(msgRef, message);
    batch.update(convRef, {
      lastMessage: {
        senderId: userId,
        text: dto.text.trim(),
        timestamp: now,
      },
      updatedAt: now,
    });

    await batch.commit();
    logger.info(`Message sent: ${msgRef.id} in conversation ${dto.conversationId}`);
    return message;
  }

  /**
   * List messages in a conversation
   */
  async listMessages(userId: string, conversationId: string, limit = 50): Promise<MessageDoc[]> {
    const convSnap = await this.conversationsCol.doc(conversationId).get();
    if (!convSnap.exists) {
      throw new NotFoundError('Conversation not found', 'CONVERSATION_NOT_FOUND');
    }

    const convData = convSnap.data() as ConversationDoc;
    if (!convData.participantUserIds.includes(userId)) {
      throw new ForbiddenError('Not a participant in this conversation', 'NOT_PARTICIPANT');
    }

    const snap = await this.messagesCol
      .where('conversationId', '==', conversationId)
      .orderBy('createdAt', 'asc')
      .limit(limit)
      .get();

    return snap.docs.map((doc) => doc.data() as MessageDoc);
  }
}

export const messagingService = new MessagingService();
