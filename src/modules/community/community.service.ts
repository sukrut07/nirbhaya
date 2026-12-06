import { Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { randomUUID } from 'node:crypto';
import { db } from '../../config/firebase';
import {
  CommunityDoc,
  PostDoc,
  CommentDoc,
  VoteDoc,
  EventDoc,
  EventParticipantDoc,
} from '../../types/firestore.types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface PostResponseDto extends Omit<PostDoc, 'authorId'> {
  authorId?: string;
  authorName?: string;
}

export interface CommutePodDoc {
  id: string;
  title: string;
  originName: string;
  destinationName: string;
  departureTime: string;
  transportMode: 'metro' | 'walk' | 'bus' | 'cab_share';
  maxMembers: number;
  memberUserIds: string[];
  createdBy: string;
  notes?: string;
  status: 'open' | 'full';
  createdAt: Timestamp;
}

export interface PeerVouchDoc {
  id: string;
  fromUserId: string;
  fromName: string;
  targetIdentifier: string;
  relationship: 'commute_companion' | 'neighbourhood_peer' | 'campus_circle' | 'community_host';
  context: string;
  createdAt: Timestamp;
}

export interface ReferralInviteDoc {
  id: string;
  inviterUserId: string;
  code: string;
  inviteeLabel?: string;
  channel: 'qr' | 'link' | 'circle';
  status: 'active' | 'accepted';
  createdAt: Timestamp;
}

export class CommunityService {
  private communitiesCol = db.collection('communities');
  private communityMembersCol = db.collection('communityMembers');
  private postsCol = db.collection('posts');
  private commentsCol = db.collection('comments');
  private votesCol = db.collection('votes');
  private eventsCol = db.collection('events');
  private eventParticipantsCol = db.collection('eventParticipants');
  private podsCol = db.collection('commutePods');
  private vouchesCol = db.collection('peerVouches');
  private referralsCol = db.collection('referralInvites');
  private usersCol = db.collection('users');
  private karmaTransactionsCol = db.collection('karmaTransactions');

  /**
   * Create a new community
   */
  async createCommunity(
    userId: string,
    dto: {
      name: string;
      description: string;
      bannerImage?: string;
      iconImage?: string;
      guidelines?: string[];
      isPrivate?: boolean;
    }
  ): Promise<CommunityDoc> {
    const slug = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const existingSlug = await this.communitiesCol.where('slug', '==', slug).limit(1).get();
    if (!existingSlug.empty) {
      throw new BadRequestError('A community with a similar name already exists', 'COMMUNITY_SLUG_EXISTS');
    }

    const docRef = this.communitiesCol.doc();
    const now = Timestamp.now();

    const community: CommunityDoc = {
      id: docRef.id,
      slug,
      name: dto.name.trim(),
      description: dto.description.trim(),
      bannerImage: dto.bannerImage,
      iconImage: dto.iconImage,
      createdBy: userId,
      moderatorUserIds: [userId],
      memberCount: 1,
      postCount: 0,
      guidelines: dto.guidelines || [
        'Be respectful and supportive to all members.',
        'No harassment, hate speech, or sharing of non-consensual personal information.',
        'Prioritize safety and privacy in all discussions.',
      ],
      isPrivate: dto.isPrivate || false,
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(docRef, community);

    // Add creator as admin member
    const memberId = `${docRef.id}_${userId}`;
    const memberRef = this.communityMembersCol.doc(memberId);
    batch.set(memberRef, {
      id: memberId,
      communityId: docRef.id,
      userId,
      role: 'admin',
      joinedAt: now,
    });

    await batch.commit();
    logger.info(`Community created: ${docRef.id} by ${userId}`);
    return community;
  }

  /**
   * List or search communities
   */
  async listCommunities(search?: string, limit = 20): Promise<CommunityDoc[]> {
    let query = this.communitiesCol.orderBy('memberCount', 'desc').limit(limit);
    const snap = await query.get();
    let communities = snap.docs.map((doc) => doc.data() as CommunityDoc);

    if (search) {
      const s = search.toLowerCase();
      communities = communities.filter(
        (c) => c.name.toLowerCase().includes(s) || c.description.toLowerCase().includes(s)
      );
    }

    return communities;
  }

  /**
   * Join a community
   */
  async joinCommunity(userId: string, communityId: string): Promise<void> {
    const communityRef = this.communitiesCol.doc(communityId);
    const commDoc = await communityRef.get();
    if (!commDoc.exists) {
      throw new NotFoundError('Community not found', 'COMMUNITY_NOT_FOUND');
    }

    const memberId = `${communityId}_${userId}`;
    const memberRef = this.communityMembersCol.doc(memberId);
    const memberDoc = await memberRef.get();

    if (memberDoc.exists) {
      return; // Already a member
    }

    const now = Timestamp.now();
    const batch = db.batch();
    batch.set(memberRef, {
      id: memberId,
      communityId,
      userId,
      role: 'member',
      joinedAt: now,
    });

    const currentMemberCount = commDoc.data()?.memberCount || 0;
    batch.update(communityRef, {
      memberCount: currentMemberCount + 1,
      updatedAt: now,
    });

    await batch.commit();
    logger.info(`User ${userId} joined community ${communityId}`);
  }

  /**
   * Create a post (public or anonymous)
   */
  async createPost(
    userId: string,
    dto: {
      communityId: string;
      title: string;
      content: string;
      isAnonymous: boolean;
      tags: string[];
      mediaUrls?: string[];
    }
  ): Promise<PostResponseDto> {
    const commRef = this.communitiesCol.doc(dto.communityId);
    const commDoc = await commRef.get();
    if (!commDoc.exists) {
      throw new NotFoundError('Community not found', 'COMMUNITY_NOT_FOUND');
    }

    const postRef = this.postsCol.doc();
    const now = Timestamp.now();

    const post: PostDoc = {
      id: postRef.id,
      communityId: dto.communityId,
      authorId: userId, // Preserved in Firestore for moderator safety audit
      isAnonymous: dto.isAnonymous,
      anonymousAlias: dto.isAnonymous ? 'Verified Member' : undefined,
      title: dto.title.trim(),
      content: dto.content.trim(),
      tags: dto.tags || [],
      mediaUrls: dto.mediaUrls,
      upvotesCount: 0,
      downvotesCount: 0,
      score: 0,
      commentCount: 0,
      isPinned: false,
      isLocked: false,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(postRef, post);

    const postCount = commDoc.data()?.postCount || 0;
    batch.update(commRef, {
      postCount: postCount + 1,
      updatedAt: now,
    });

    await batch.commit();
    logger.info(`Post created: ${postRef.id} in community ${dto.communityId}`);

    return this.maskPostForViewer(post, userId, false);
  }

  /**
   * List posts in a community or globally
   */
  async listPosts(
    communityId?: string,
    sortBy: 'newest' | 'top' = 'newest',
    limit = 20,
    viewerUserId?: string,
    isModerator = false
  ): Promise<PostResponseDto[]> {
    let query: FirebaseFirestore.Query = this.postsCol.where('moderationStatus', '==', 'approved');

    if (communityId) {
      query = query.where('communityId', '==', communityId);
    }

    if (sortBy === 'top') {
      query = query.orderBy('score', 'desc');
    } else {
      query = query.orderBy('createdAt', 'desc');
    }

    const snap = await query.limit(limit).get();
    return snap.docs.map((doc) =>
      this.maskPostForViewer(doc.data() as PostDoc, viewerUserId, isModerator)
    );
  }

  /**
   * Get post by ID
   */
  async getPostById(postId: string, viewerUserId?: string, isModerator = false): Promise<PostResponseDto> {
    const doc = await this.postsCol.doc(postId).get();
    if (!doc.exists) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    return this.maskPostForViewer(doc.data() as PostDoc, viewerUserId, isModerator);
  }

  /**
   * Add comment or nested reply to a post
   */
  async createComment(
    userId: string,
    postId: string,
    dto: {
      content: string;
      isAnonymous: boolean;
      parentCommentId?: string;
    }
  ): Promise<CommentDoc> {
    const postRef = this.postsCol.doc(postId);
    const postDoc = await postRef.get();
    if (!postDoc.exists) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    const postData = postDoc.data() as PostDoc;
    if (postData.isLocked) {
      throw new ForbiddenError('This post is locked for comments', 'POST_LOCKED');
    }

    const commentRef = this.commentsCol.doc();
    const now = Timestamp.now();

    const comment: CommentDoc = {
      id: commentRef.id,
      postId,
      communityId: postData.communityId,
      authorId: userId,
      isAnonymous: dto.isAnonymous,
      anonymousAlias: dto.isAnonymous ? 'Verified Member' : undefined,
      parentCommentId: dto.parentCommentId,
      content: dto.content.trim(),
      upvotesCount: 0,
      downvotesCount: 0,
      score: 0,
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(commentRef, comment);
    batch.update(postRef, {
      commentCount: (postData.commentCount || 0) + 1,
      updatedAt: now,
    });

    await batch.commit();
    logger.info(`Comment created: ${commentRef.id} on post ${postId}`);
    return comment;
  }

  /**
   * List comments for a post
   */
  async listComments(postId: string): Promise<CommentDoc[]> {
    const snap = await this.commentsCol
      .where('postId', '==', postId)
      .where('moderationStatus', '==', 'approved')
      .orderBy('createdAt', 'asc')
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data() as CommentDoc;
      if (data.isAnonymous) {
        return {
          ...data,
          authorId: 'anonymous',
        };
      }
      return data;
    });
  }

  /**
   * Vote on post or comment with deterministic karma updates
   */
  async vote(
    userId: string,
    targetId: string,
    targetType: 'post' | 'comment',
    voteType: 1 | -1
  ): Promise<{ newScore: number; userVote: number }> {
    const voteDocId = `${targetType}_${targetId}_${userId}`;
    const voteRef = this.votesCol.doc(voteDocId);
    const targetRef = targetType === 'post' ? this.postsCol.doc(targetId) : this.commentsCol.doc(targetId);

    const [voteSnap, targetSnap] = await Promise.all([voteRef.get(), targetRef.get()]);

    if (!targetSnap.exists) {
      throw new NotFoundError(`${targetType} not found`, 'TARGET_NOT_FOUND');
    }

    const targetData = targetSnap.data() as {
      authorId: string;
      upvotesCount: number;
      downvotesCount: number;
      score: number;
    };

    if (targetData.authorId === userId) {
      throw new BadRequestError('Cannot vote on your own content', 'SELF_VOTE_NOT_ALLOWED');
    }

    const existingVote = voteSnap.data() as VoteDoc | undefined;
    let upvoteDiff = 0;
    let downvoteDiff = 0;
    let karmaDelta = 0;

    if (!existingVote) {
      // First time voting
      if (voteType === 1) {
        upvoteDiff = 1;
        karmaDelta = 10; // +10 karma for upvote
      } else {
        downvoteDiff = 1;
        karmaDelta = -2; // -2 karma for downvote
      }
    } else if (existingVote.voteType === voteType) {
      // Undo vote
      if (voteType === 1) {
        upvoteDiff = -1;
        karmaDelta = -10;
      } else {
        downvoteDiff = -1;
        karmaDelta = 2;
      }
    } else {
      // Reverse vote (was +1, now -1, or vice versa)
      if (voteType === 1) {
        upvoteDiff = 1;
        downvoteDiff = -1;
        karmaDelta = 12; // -(-2) + 10
      } else {
        upvoteDiff = -1;
        downvoteDiff = 1;
        karmaDelta = -12;
      }
    }

    const newUpvotes = Math.max(0, (targetData.upvotesCount || 0) + upvoteDiff);
    const newDownvotes = Math.max(0, (targetData.downvotesCount || 0) + downvoteDiff);
    const newScore = newUpvotes - newDownvotes;

    const batch = db.batch();

    if (existingVote && existingVote.voteType === voteType) {
      // Removed vote
      batch.delete(voteRef);
    } else {
      batch.set(voteRef, {
        id: voteDocId,
        userId,
        targetId,
        targetType,
        voteType,
        createdAt: Timestamp.now(),
      });
    }

    batch.update(targetRef, {
      upvotesCount: newUpvotes,
      downvotesCount: newDownvotes,
      score: newScore,
    });

    // Update target author karma
    const authorRef = this.usersCol.doc(targetData.authorId);
    const authorSnap = await authorRef.get();
    if (authorSnap.exists) {
      const currentKarma = authorSnap.data()?.karmaPoints || 0;
      batch.update(authorRef, {
        karmaPoints: Math.max(0, currentKarma + karmaDelta),
        updatedAt: Timestamp.now(),
      });

      // Record karma transaction
      const karmaTxRef = this.karmaTransactionsCol.doc();
      batch.set(karmaTxRef, {
        id: karmaTxRef.id,
        userId: targetData.authorId,
        delta: karmaDelta,
        reason: `${targetType}_vote`,
        sourceId: targetId,
        timestamp: Timestamp.now(),
      });
    }

    await batch.commit();
    return {
      newScore,
      userVote: existingVote && existingVote.voteType === voteType ? 0 : voteType,
    };
  }

  /**
   * Create a local event / meetup
   */
  async createEvent(
    userId: string,
    dto: {
      title: string;
      description: string;
      locationName: string;
      latitude: number;
      longitude: number;
      startTime: string;
      endTime: string;
      capacity: number;
      guidelines?: string[];
    }
  ): Promise<EventDoc> {
    const eventRef = this.eventsCol.doc();
    const now = Timestamp.now();

    const event: EventDoc = {
      id: eventRef.id,
      title: dto.title.trim(),
      description: dto.description.trim(),
      organizerId: userId,
      locationName: dto.locationName.trim(),
      coordinates: new GeoPoint(dto.latitude, dto.longitude),
      startTime: Timestamp.fromDate(new Date(dto.startTime)),
      endTime: Timestamp.fromDate(new Date(dto.endTime)),
      capacity: dto.capacity,
      registeredCount: 1, // Organizer registered by default
      guidelines: dto.guidelines,
      status: 'scheduled',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(eventRef, event);

    const participantRef = this.eventParticipantsCol.doc(`${eventRef.id}_${userId}`);
    batch.set(participantRef, {
      id: `${eventRef.id}_${userId}`,
      eventId: eventRef.id,
      userId,
      status: 'registered',
      registeredAt: now,
    });

    await batch.commit();
    logger.info(`Event created: ${eventRef.id} by ${userId}`);
    return event;
  }

  /**
   * Register for event
   */
  async registerForEvent(userId: string, eventId: string): Promise<void> {
    const eventRef = this.eventsCol.doc(eventId);
    const eventSnap = await eventRef.get();
    if (!eventSnap.exists) {
      throw new NotFoundError('Event not found', 'EVENT_NOT_FOUND');
    }

    const eventData = eventSnap.data() as EventDoc;
    if (eventData.status !== 'scheduled') {
      throw new BadRequestError('Event registration is closed', 'EVENT_NOT_OPEN');
    }

    if (eventData.registeredCount >= eventData.capacity) {
      throw new BadRequestError('Event has reached full capacity', 'EVENT_FULL');
    }

    const participantId = `${eventId}_${userId}`;
    const partRef = this.eventParticipantsCol.doc(participantId);
    const partSnap = await partRef.get();

    if (partSnap.exists && partSnap.data()?.status === 'registered') {
      return; // Already registered
    }

    const now = Timestamp.now();
    const batch = db.batch();
    batch.set(partRef, {
      id: participantId,
      eventId,
      userId,
      status: 'registered',
      registeredAt: now,
    });

    batch.update(eventRef, {
      registeredCount: eventData.registeredCount + 1,
      updatedAt: now,
    });

    await batch.commit();
  }

  /**
   * List upcoming or scheduled community events
   */
  async listEvents(limit = 20): Promise<EventDoc[]> {
    const snap = await this.eventsCol.orderBy('startTime', 'asc').limit(limit).get();
    return snap.docs.map((doc) => doc.data() as EventDoc);
  }

  /**
   * List commute pods
   */
  async listPods(limit = 20): Promise<CommutePodDoc[]> {
    const snap = await this.podsCol.orderBy('createdAt', 'desc').limit(limit).get();
    return snap.docs.map((doc) => doc.data() as CommutePodDoc);
  }

  /**
   * Create a commute pod
   */
  async createPod(
    userId: string,
    dto: {
      title: string;
      originName: string;
      destinationName: string;
      departureTime: string;
      transportMode: 'metro' | 'walk' | 'bus' | 'cab_share';
      maxMembers: number;
      notes?: string;
    }
  ): Promise<CommutePodDoc> {
    const ref = this.podsCol.doc();
    const pod: CommutePodDoc = {
      id: ref.id,
      title: dto.title.trim(),
      originName: dto.originName.trim(),
      destinationName: dto.destinationName.trim(),
      departureTime: dto.departureTime.trim(),
      transportMode: dto.transportMode,
      maxMembers: dto.maxMembers,
      memberUserIds: [userId],
      createdBy: userId,
      notes: dto.notes?.trim(),
      status: 'open',
      createdAt: Timestamp.now(),
    };
    await ref.set(pod);
    return pod;
  }

  /**
   * Join an existing commute pod
   */
  async joinPod(userId: string, podId: string): Promise<CommutePodDoc> {
    const ref = this.podsCol.doc(podId);
    const snap = await ref.get();
    if (!snap.exists) throw new NotFoundError('Commute pod not found', 'POD_NOT_FOUND');

    const pod = snap.data() as CommutePodDoc;
    if (pod.memberUserIds.includes(userId)) return pod;
    if (pod.memberUserIds.length >= pod.maxMembers) {
      throw new BadRequestError('Commute pod is already full', 'POD_FULL');
    }

    const updatedMembers = [...pod.memberUserIds, userId];
    const nextStatus = updatedMembers.length >= pod.maxMembers ? 'full' : 'open';
    await ref.update({ memberUserIds: updatedMembers, status: nextStatus });
    return { ...pod, memberUserIds: updatedMembers, status: nextStatus };
  }

  /**
   * Trust tier, peer vouches, and referral summary for the signed-in user
   */
  async getTrustSummary(userId: string): Promise<{
    karmaPoints: number;
    trustTier: string;
    verificationStatus: string;
    identityProviderNote: string;
    vouchesGiven: PeerVouchDoc[];
    referrals: ReferralInviteDoc[];
  }> {
    const [userSnap, vouchesSnap, referralsSnap] = await Promise.all([
      this.usersCol.doc(userId).get(),
      this.vouchesCol.where('fromUserId', '==', userId).limit(20).get(),
      this.referralsCol.where('inviterUserId', '==', userId).limit(20).get(),
    ]);

    const userData = userSnap.data();
    const karmaPoints = userData?.karmaPoints ?? 10;
    const trustTier =
      karmaPoints >= 150 ? 'Anchor Steward' : karmaPoints >= 60 ? 'Verified Peer' : 'Community Member';

    return {
      karmaPoints,
      trustTier,
      verificationStatus: userData?.verificationStatus ?? 'unverified',
      identityProviderNote:
        'Aadhaar and institutional identity integrations remain approval-required. Community trust currently reflects peer vouches and contribution karma.',
      vouchesGiven: vouchesSnap.docs.map((d) => d.data() as PeerVouchDoc),
      referrals: referralsSnap.docs.map((d) => d.data() as ReferralInviteDoc),
    };
  }

  /**
   * Record a peer vouch and award community karma
   */
  async vouchUser(
    userId: string,
    dto: {
      targetIdentifier: string;
      context: string;
      relationship: 'commute_companion' | 'neighbourhood_peer' | 'campus_circle' | 'community_host';
    }
  ): Promise<PeerVouchDoc> {
    const [userSnap] = await Promise.all([this.usersCol.doc(userId).get()]);
    const fromName = userSnap.data()?.fullName || 'Community Member';

    const ref = this.vouchesCol.doc();
    const now = Timestamp.now();
    const vouch: PeerVouchDoc = {
      id: ref.id,
      fromUserId: userId,
      fromName,
      targetIdentifier: dto.targetIdentifier.trim(),
      relationship: dto.relationship,
      context: dto.context.trim(),
      createdAt: now,
    };

    const batch = db.batch();
    batch.set(ref, vouch);
    if (userSnap.exists) {
      batch.update(this.usersCol.doc(userId), {
        karmaPoints: (userSnap.data()?.karmaPoints ?? 0) + 5,
        updatedAt: now,
      });
    }
    await batch.commit();
    return vouch;
  }

  /**
   * Generate a referral invitation token for QR / circle onboarding
   */
  async createReferral(
    userId: string,
    dto: { inviteeLabel?: string; channel: 'qr' | 'link' | 'circle' }
  ): Promise<ReferralInviteDoc> {
    const ref = this.referralsCol.doc();
    const invite: ReferralInviteDoc = {
      id: ref.id,
      inviterUserId: userId,
      code: `NBH-${randomUUID().slice(0, 8).toUpperCase()}`,
      inviteeLabel: dto.inviteeLabel?.trim(),
      channel: dto.channel,
      status: 'active',
      createdAt: Timestamp.now(),
    };
    await ref.set(invite);
    return invite;
  }

  /**
   * Helper to mask author identity for anonymous posts unless moderator
   */
  private maskPostForViewer(post: PostDoc, viewerUserId?: string, isModerator = false): PostResponseDto {
    if (post.isAnonymous) {
      // If viewer is the author or a verified moderator, they can see identity
      if (viewerUserId && (viewerUserId === post.authorId || isModerator)) {
        return {
          ...post,
          authorName: viewerUserId === post.authorId ? 'You (Anonymous)' : 'Anonymous Author',
        };
      }

      // Hide authorId completely for public members
      const { authorId, ...rest } = post;
      return {
        ...rest,
        authorName: post.anonymousAlias || 'Verified Member',
      };
    }

    return post;
  }
}

export const communityService = new CommunityService();
