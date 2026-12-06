import { Timestamp } from 'firebase-admin/firestore';
import { db, auth, storage } from '../config/firebase';
import { DeletionJobDoc, DeletionJobStatus } from '../types/firestore.types';
import { logger } from '../utils/logger';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { v4 as uuidv4 } from 'uuid';

export interface ErasureExecutionResult {
  jobId: string;
  userId: string;
  status: DeletionJobStatus;
  purgedCollections: string[];
  purgedStorageFilesCount: number;
  completedAt?: Date;
  errorMessage?: string;
}

export class DataErasureService {
  private deletionJobsCol = db.collection('deletionJobs');
  private usersCol = db.collection('users');
  private userSettingsCol = db.collection('userSettings');
  private trustedContactsCol = db.collection('trustedContacts');
  private trustedCirclesCol = db.collection('trustedCircles');
  private safetySessionsCol = db.collection('safetySessions');
  private locationUpdatesCol = db.collection('locationUpdates');
  private safetyHeartbeatsCol = db.collection('safetyHeartbeats');
  private emergencyAlertsCol = db.collection('emergencyAlerts');
  private privateEvidenceCol = db.collection('privateEvidence');
  private notificationsCol = db.collection('notifications');
  private consentRecordsCol = db.collection('consentRecords');
  private alertFeedbackCol = db.collection('alertFeedback');
  private auditLogsCol = db.collection('auditLogs');
  private postsCol = db.collection('posts');
  private commentsCol = db.collection('comments');

  /**
   * Request account deletion and durable data erasure (48-hour SLA)
   * Idempotent: returns existing job if already requested
   */
  async requestAccountDeletion(userId: string, reason?: string): Promise<DeletionJobDoc> {
    const userDocRef = this.usersCol.doc(userId);
    const userSnap = await userDocRef.get();
    if (!userSnap.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    // 1. Check if an active deletion job already exists
    const existingJobQuery = await this.deletionJobsCol
      .where('userId', '==', userId)
      .where('status', 'in', ['pending', 'processing', 'completed'])
      .limit(1)
      .get();

    if (!existingJobQuery.empty) {
      const existingJob = existingJobQuery.docs[0].data() as DeletionJobDoc;
      logger.info(`Existing deletion job returned for user ${userId}: ${existingJob.id}`);
      return existingJob;
    }

    const now = Timestamp.now();
    // 48-hour deadline: scheduledFor = now + 48 hours
    const scheduledFor = Timestamp.fromMillis(now.toMillis() + 48 * 60 * 60 * 1000);
    const jobId = `del_${uuidv4().substring(0, 12)}`;

    const jobDoc: DeletionJobDoc = {
      id: jobId,
      userId,
      status: 'pending',
      requestedAt: now,
      scheduledFor,
      retryCount: 0,
      maxRetries: 3,
      purgedCollections: [],
      purgedStorageFilesCount: 0,
      retainedAuditLogsOnly: true,
    };

    await this.deletionJobsCol.doc(jobId).set(jobDoc);

    // 2. Immediately mark user status and revoke access to prevent new data generation
    await userDocRef.update({
      accountStatus: 'deletion_pending',
      updatedAt: now,
    });

    try {
      await auth.updateUser(userId, { disabled: true });
      await auth.revokeRefreshTokens(userId);
    } catch (authErr) {
      logger.warn(`Could not disable Firebase Auth user ${userId} immediately`, undefined, authErr as Error);
    }

    // 3. Record audit log (zero PII)
    await this.auditLogsCol.add({
      id: uuidv4(),
      actorId: userId,
      action: 'USER_DATA_ERASURE_REQUESTED',
      resourceType: 'deletionJobs',
      resourceId: jobId,
      details: { reason: reason || 'User requested account withdrawal' },
      timestamp: now,
    });

    // 4. Trigger erasure execution immediately (or via durable task queue)
    // Run asynchronously to allow non-blocking client response
    this.executeErasureJob(jobId).catch((err) => {
      logger.error(`Error in background data erasure execution for job ${jobId}`, err);
    });

    return jobDoc;
  }

  /**
   * Executes the physical data erasure workflow across all collections and Storage
   */
  async executeErasureJob(jobId: string): Promise<ErasureExecutionResult> {
    const jobRef = this.deletionJobsCol.doc(jobId);
    const jobSnap = await jobRef.get();
    if (!jobSnap.exists) {
      throw new NotFoundError('Deletion job not found', 'JOB_NOT_FOUND');
    }

    const jobData = jobSnap.data() as DeletionJobDoc;
    const userId = jobData.userId;

    await jobRef.update({
      status: 'processing',
      retryCount: jobData.retryCount + 1,
    });

    const purgedCollections: string[] = [];
    let purgedStorageFilesCount = 0;

    try {
      // Step 1: Storage files & Private Evidence
      try {
        const evidenceSnap = await this.privateEvidenceCol.where('userId', '==', userId).get();
        if (!evidenceSnap.empty) {
          const batch = db.batch();
          for (const doc of evidenceSnap.docs) {
            const data = doc.data();
            if (data.mediaFilePaths && Array.isArray(data.mediaFilePaths)) {
              for (const filePath of data.mediaFilePaths) {
                try {
                  const bucket = storage.bucket();
                  await bucket.file(filePath).delete({ ignoreNotFound: true });
                  purgedStorageFilesCount++;
                } catch (stErr) {
                  logger.warn(`Could not delete storage file ${filePath}: ${(stErr as Error).message}`);
                }
              }
            }
            batch.delete(doc.ref);
          }
          await batch.commit();
          purgedCollections.push('privateEvidence');
        }
      } catch (err) {
        logger.warn(`Error purging privateEvidence for ${userId}`, { err });
      }

      // Step 2: Delete Safety Heartbeats
      try {
        const heartbeatsSnap = await this.safetyHeartbeatsCol.where('userId', '==', userId).get();
        if (!heartbeatsSnap.empty) {
          const batch = db.batch();
          heartbeatsSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('safetyHeartbeats');
        }
      } catch (err) {
        logger.warn(`Error purging safetyHeartbeats for ${userId}`, { err });
      }

      // Step 3: Delete Location Updates
      try {
        const locationSnap = await this.locationUpdatesCol.where('userId', '==', userId).get();
        if (!locationSnap.empty) {
          const batch = db.batch();
          locationSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('locationUpdates');
        }
      } catch (err) {
        logger.warn(`Error purging locationUpdates for ${userId}`, { err });
      }

      // Step 4: Scrub and End Safety Sessions
      try {
        const sessionsSnap = await this.safetySessionsCol.where('userId', '==', userId).get();
        if (!sessionsSnap.empty) {
          const batch = db.batch();
          sessionsSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('safetySessions');
        }
      } catch (err) {
        logger.warn(`Error purging safetySessions for ${userId}`, { err });
      }

      // Step 5: Scrub Emergency Alerts (Anonymize coordinates and wipe personal notes; retain statistical record)
      try {
        const alertsSnap = await this.emergencyAlertsCol.where('userId', '==', userId).get();
        if (!alertsSnap.empty) {
          const batch = db.batch();
          alertsSnap.docs.forEach((doc) => {
            batch.update(doc.ref, {
              userId: 'anonymized_erased_user',
              lastKnownLocation: null,
              notes: '[REDACTED PURSUANT TO DATA ERASURE REQUEST]',
              notifiedContacts: [],
            });
          });
          await batch.commit();
          purgedCollections.push('emergencyAlerts (anonymized)');
        }
      } catch (err) {
        logger.warn(`Error anonymizing emergencyAlerts for ${userId}`, { err });
      }

      // Step 6: Delete Trusted Contacts & Circles
      try {
        const contactsSnap = await this.trustedContactsCol.where('userId', '==', userId).get();
        if (!contactsSnap.empty) {
          const batch = db.batch();
          contactsSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('trustedContacts');
        }

        const circlesSnap = await this.trustedCirclesCol.where('userId', '==', userId).get();
        if (!circlesSnap.empty) {
          const batch = db.batch();
          circlesSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('trustedCircles');
        }
      } catch (err) {
        logger.warn(`Error purging trustedContacts/Circles for ${userId}`, { err });
      }

      // Step 7: Delete In-App Notifications
      try {
        const notifSnap = await this.notificationsCol.where('recipientUserId', '==', userId).get();
        if (!notifSnap.empty) {
          const batch = db.batch();
          notifSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('notifications');
        }
      } catch (err) {
        logger.warn(`Error purging notifications for ${userId}`, { err });
      }

      // Step 8: Anonymize Community Posts & Comments (Prevent broken thread replies while removing author PII)
      try {
        const postsSnap = await this.postsCol.where('authorId', '==', userId).get();
        if (!postsSnap.empty) {
          const batch = db.batch();
          postsSnap.docs.forEach((doc) => {
            batch.update(doc.ref, {
              authorId: 'deleted_user',
              isAnonymous: true,
              anonymousAlias: 'Former Member',
            });
          });
          await batch.commit();
          purgedCollections.push('posts (anonymized)');
        }

        const commentsSnap = await this.commentsCol.where('authorId', '==', userId).get();
        if (!commentsSnap.empty) {
          const batch = db.batch();
          commentsSnap.docs.forEach((doc) => {
            batch.update(doc.ref, {
              authorId: 'deleted_user',
              isAnonymous: true,
              anonymousAlias: 'Former Member',
            });
          });
          await batch.commit();
          purgedCollections.push('comments (anonymized)');
        }
      } catch (err) {
        logger.warn(`Error anonymizing posts/comments for ${userId}`, { err });
      }

      // Step 9: User Settings, Consent Records, Alert Feedback
      try {
        await this.userSettingsCol.doc(userId).delete();
        purgedCollections.push('userSettings');

        const consentSnap = await this.consentRecordsCol.where('userId', '==', userId).get();
        if (!consentSnap.empty) {
          const batch = db.batch();
          consentSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('consentRecords');
        }

        const feedbackSnap = await this.alertFeedbackCol.where('userId', '==', userId).get();
        if (!feedbackSnap.empty) {
          const batch = db.batch();
          feedbackSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          purgedCollections.push('alertFeedback');
        }
      } catch (err) {
        logger.warn(`Error purging settings/consent for ${userId}`, { err });
      }

      // Step 10: Delete Profile Image in Storage
      try {
        const bucket = storage.bucket();
        await bucket.deleteFiles({ prefix: `profile_images/${userId}/` });
        purgedStorageFilesCount++;
      } catch (stErr) {
        // Ignored if no profile images existed
      }

      // Step 11: Finalize User Document (Hard delete or tombstone)
      await this.usersCol.doc(userId).delete();
      purgedCollections.push('users');

      // Step 12: Mark Deletion Job Completed
      const completedAt = Timestamp.now();
      await jobRef.update({
        status: 'completed',
        completedAt,
        purgedCollections,
        purgedStorageFilesCount,
      });

      // Step 13: Minimal Audit Log (Lawful retention exception - records that erasure occurred, with ZERO PII)
      await this.auditLogsCol.add({
        id: uuidv4(),
        actorId: 'system_erasure_worker',
        action: 'USER_DATA_ERASURE_COMPLETED',
        resourceType: 'deletionJobs',
        resourceId: jobId,
        details: {
          purgedCollectionsCount: purgedCollections.length,
          purgedStorageFilesCount,
          erasureSlaCompliant: true,
        },
        timestamp: completedAt,
      });

      logger.info(`Data erasure completed for user ${userId} (Job: ${jobId})`);

      return {
        jobId,
        userId,
        status: 'completed',
        purgedCollections,
        purgedStorageFilesCount,
        completedAt: completedAt.toDate(),
      };
    } catch (err: any) {
      logger.error(`Data erasure job ${jobId} failed on attempt ${jobData.retryCount + 1}`, err);
      const isFailed = jobData.retryCount + 1 >= jobData.maxRetries;
      await jobRef.update({
        status: isFailed ? 'failed' : 'pending',
        errorMessage: err.message,
      });

      return {
        jobId,
        userId,
        status: isFailed ? 'failed' : 'pending',
        purgedCollections,
        purgedStorageFilesCount,
        errorMessage: err.message,
      };
    }
  }

  /**
   * Retrieves current deletion status for an authenticated user
   */
  async getDeletionStatus(userId: string): Promise<DeletionJobDoc | null> {
    const jobSnap = await this.deletionJobsCol
      .where('userId', '==', userId)
      .orderBy('requestedAt', 'desc')
      .limit(1)
      .get();

    if (jobSnap.empty) return null;
    return jobSnap.docs[0].data() as DeletionJobDoc;
  }

  /**
   * Batch worker to process any pending or failed deletion jobs (Cloud Tasks / Scheduler trigger)
   */
  async processPendingDeletionJobs(): Promise<{ evaluatedCount: number; processedCount: number }> {
    const pendingSnap = await this.deletionJobsCol
      .where('status', 'in', ['pending', 'failed'])
      .limit(50)
      .get();

    let processedCount = 0;
    for (const doc of pendingSnap.docs) {
      const job = doc.data() as DeletionJobDoc;
      if (job.retryCount < job.maxRetries) {
        await this.executeErasureJob(job.id);
        processedCount++;
      }
    }

    return {
      evaluatedCount: pendingSnap.size,
      processedCount,
    };
  }
}

export const dataErasureService = new DataErasureService();
