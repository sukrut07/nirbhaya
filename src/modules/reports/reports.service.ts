import { Timestamp, GeoPoint } from 'firebase-admin/firestore';
import { v4 as uuidv4 } from 'uuid';
import { db, storage } from '../../config/firebase';
import {
  InfrastructureReportDoc,
  ReportVerificationDoc,
  PrivateEvidenceDoc,
  CivicCaseDoc,
  CivicOrganisationDoc,
  InfrastructureIssueType,
} from '../../types/firestore.types';
import { aiService } from '../../services/ai.service';
import { bigQueryService } from '../../services/bigquery.service';
import { datasetIngestionService } from '../../services/datasetIngestion.service';
import { calculateHaversineDistance } from '../../utils/geospatial';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface PublicReportResponse extends Omit<InfrastructureReportDoc, 'reporterUserId'> {
  reporterName?: string;
  isDuplicateClustered?: boolean;
  parentReportId?: string;
}

export class ReportsService {
  private reportsCol = db.collection('infrastructureReports');
  private verificationsCol = db.collection('reportVerifications');
  private evidenceCol = db.collection('privateEvidence');
  private civicCasesCol = db.collection('civicCases');
  private civicOrgsCol = db.collection('civicOrganisations');
  private usersCol = db.collection('users');

  /**
   * Submit an infrastructure / safety issue report
   */
  async createReport(
    userId: string,
    dto: {
      issueType: InfrastructureIssueType;
      title: string;
      description: string;
      locationName: string;
      latitude: number;
      longitude: number;
      photoUrls?: string[];
      audioUrl?: string;
      isAnonymous: boolean;
    }
  ): Promise<PublicReportResponse> {
    const reportRef = this.reportsCol.doc();
    const now = Timestamp.now();

    // Check content moderation
    const moderation = await aiService.moderateContent(
      `${dto.title} ${dto.description}`,
      'report'
    );

    // Spatial & Temporal Deduplication (100m radius, same category, past 4 hours)
    let parentDuplicateId: string | undefined;
    try {
      const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
      const recentCandidates = await this.reportsCol
        .where('issueType', '==', dto.issueType)
        .where('createdAt', '>=', Timestamp.fromDate(fourHoursAgo))
        .limit(20)
        .get();

      for (const d of recentCandidates.docs) {
        const candidate = d.data() as InfrastructureReportDoc;
        if (candidate.coordinates) {
          const dist = calculateHaversineDistance(
            dto.latitude,
            dto.longitude,
            candidate.coordinates.latitude,
            candidate.coordinates.longitude
          );
          if (dist <= 100) {
            parentDuplicateId = candidate.id;
            break;
          }
        }
      }
    } catch (err) {
      logger.warn('Spatial deduplication lookup skipped due to query constraint', { err });
    }

    // If duplicate cluster exists, increment upvotes on parent report
    if (parentDuplicateId) {
      const parentRef = this.reportsCol.doc(parentDuplicateId);
      const parentSnap = await parentRef.get();
      if (parentSnap.exists) {
        const parentData = parentSnap.data() as InfrastructureReportDoc;
        const newUpvotes = parentData.verificationUpvotes + 1;
        const newProvenance =
          newUpvotes >= 3 ? 'community_confirmed' : 'unverified_observation';

        await parentRef.update({
          verificationUpvotes: newUpvotes,
          provenanceCategory: newProvenance,
          updatedAt: now,
        });

        // Add verification entry for the secondary submitter
        const verifRef = this.verificationsCol.doc(`${parentDuplicateId}_${userId}`);
        await verifRef.set({
          id: `${parentDuplicateId}_${userId}`,
          reportId: parentDuplicateId,
          userId,
          isConfirming: true,
          comment: `Clustered verification: ${dto.title}`,
          createdAt: now,
        });

        logger.info(`Report ${dto.title} clustered under existing incident ${parentDuplicateId}`);

        // Sync hazard update to threat intelligence engine
        await datasetIngestionService.ingestHazardReports([
          {
            reportId: parentDuplicateId,
            issueType: dto.issueType,
            latitude: parentData.coordinates.latitude,
            longitude: parentData.coordinates.longitude,
            verificationUpvotes: newUpvotes,
            verificationDownvotes: parentData.verificationDownvotes,
            civicStatus: parentData.civicStatus,
            createdAt: parentData.createdAt.toDate().toISOString(),
          },
        ]);

        const masked = this.maskReport(
          { ...parentData, verificationUpvotes: newUpvotes, provenanceCategory: newProvenance },
          userId,
          false
        );

        return {
          ...masked,
          isDuplicateClustered: true,
          parentReportId: parentDuplicateId,
        };
      }
    }

    const report: InfrastructureReportDoc = {
      id: reportRef.id,
      reporterUserId: userId, // Preserved internally for audit
      isAnonymous: dto.isAnonymous,
      issueType: dto.issueType,
      title: dto.title.trim(),
      description: dto.description.trim(),
      locationName: dto.locationName.trim(),
      coordinates: new GeoPoint(dto.latitude, dto.longitude),
      photoUrls: dto.photoUrls || [],
      audioUrl: dto.audioUrl,
      verificationUpvotes: 1, // Submitter implicitly confirms
      verificationDownvotes: 0,
      moderationStatus: moderation.isSafe ? 'approved' : 'pending',
      civicStatus: 'submitted',
      provenanceCategory: 'unverified_observation',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(reportRef, report);

    // Add initial verification
    const verifRef = this.verificationsCol.doc(`${reportRef.id}_${userId}`);
    batch.set(verifRef, {
      id: `${reportRef.id}_${userId}`,
      reportId: reportRef.id,
      userId,
      isConfirming: true,
      comment: 'Initial reporter verification',
      createdAt: now,
    });

    await batch.commit();
    logger.info(`Infrastructure report created: ${reportRef.id} (${dto.issueType})`);

    // Sync hazard to threat engine
    await datasetIngestionService.ingestHazardReports([
      {
        reportId: reportRef.id,
        issueType: dto.issueType,
        latitude: dto.latitude,
        longitude: dto.longitude,
        verificationUpvotes: 1,
        verificationDownvotes: 0,
        civicStatus: 'submitted',
        createdAt: now.toDate().toISOString(),
      },
    ]);

    // Stream anonymized metric to BigQuery analytics
    await bigQueryService.streamInfrastructureMetric({
      reportId: reportRef.id,
      issueType: dto.issueType,
      city: dto.locationName.split(',').pop()?.trim() || 'General Area',
      timestamp: now.toDate().toISOString(),
      moderationStatus: report.moderationStatus,
      civicStatus: report.civicStatus,
      verifiedUpvotes: 1,
    });

    return this.maskReport(report, userId, false);
  }

  /**
   * List infrastructure reports with filters
   */
  async listReports(
    issueType?: string,
    civicStatus?: string,
    limit = 50,
    viewerUserId?: string,
    isModerator = false
  ): Promise<PublicReportResponse[]> {
    let query: FirebaseFirestore.Query = this.reportsCol;

    if (!isModerator) {
      query = query.where('moderationStatus', '==', 'approved');
    }

    if (issueType && issueType !== 'all') {
      query = query.where('issueType', '==', issueType);
    }

    if (civicStatus && civicStatus !== 'all') {
      query = query.where('civicStatus', '==', civicStatus);
    }

    query = query.orderBy('createdAt', 'desc').limit(limit);
    const snap = await query.get();

    return snap.docs.map((doc) =>
      this.maskReport(doc.data() as InfrastructureReportDoc, viewerUserId, isModerator)
    );
  }

  /**
   * Get single report by ID
   */
  async getReportById(reportId: string, viewerUserId?: string, isModerator = false): Promise<PublicReportResponse> {
    const doc = await this.reportsCol.doc(reportId).get();
    if (!doc.exists) {
      throw new NotFoundError('Infrastructure report not found', 'REPORT_NOT_FOUND');
    }

    return this.maskReport(doc.data() as InfrastructureReportDoc, viewerUserId, isModerator);
  }

  /**
   * Community verification (Upvote or dispute report accuracy)
   */
  async verifyReport(
    userId: string,
    reportId: string,
    dto: { isConfirming: boolean; comment?: string }
  ): Promise<{ upvotes: number; downvotes: number }> {
    const reportRef = this.reportsCol.doc(reportId);
    const reportSnap = await reportRef.get();

    if (!reportSnap.exists) {
      throw new NotFoundError('Infrastructure report not found', 'REPORT_NOT_FOUND');
    }

    const reportData = reportSnap.data() as InfrastructureReportDoc;
    const verifDocId = `${reportId}_${userId}`;
    const verifRef = this.verificationsCol.doc(verifDocId);
    const verifSnap = await verifRef.get();

    let upvoteDiff = 0;
    let downvoteDiff = 0;

    if (!verifSnap.exists) {
      if (dto.isConfirming) upvoteDiff = 1;
      else downvoteDiff = 1;
    } else {
      const prevData = verifSnap.data() as ReportVerificationDoc;
      if (prevData.isConfirming === dto.isConfirming) {
        return {
          upvotes: reportData.verificationUpvotes,
          downvotes: reportData.verificationDownvotes,
        };
      }
      if (dto.isConfirming) {
        upvoteDiff = 1;
        downvoteDiff = -1;
      } else {
        upvoteDiff = -1;
        downvoteDiff = 1;
      }
    }

    const newUpvotes = Math.max(0, reportData.verificationUpvotes + upvoteDiff);
    const newDownvotes = Math.max(0, reportData.verificationDownvotes + downvoteDiff);

    const batch = db.batch();
    batch.set(verifRef, {
      id: verifDocId,
      reportId,
      userId,
      isConfirming: dto.isConfirming,
      comment: dto.comment?.trim(),
      createdAt: Timestamp.now(),
    });

    batch.update(reportRef, {
      verificationUpvotes: newUpvotes,
      verificationDownvotes: newDownvotes,
      updatedAt: Timestamp.now(),
    });

    await batch.commit();
    return { upvotes: newUpvotes, downvotes: newDownvotes };
  }

  /**
   * Create Private Evidence record (Completely isolated from public feeds)
   */
  async createPrivateEvidence(
    userId: string,
    dto: {
      title: string;
      incidentType: string;
      notesEncrypted?: string;
      mediaFilePaths: string[];
      incidentTimestamp: string;
      retentionDays: number;
    }
  ): Promise<PrivateEvidenceDoc> {
    const evidenceRef = this.evidenceCol.doc();
    const now = Timestamp.now();

    const evidence: PrivateEvidenceDoc = {
      id: evidenceRef.id,
      userId,
      title: dto.title.trim(),
      incidentType: dto.incidentType.trim(),
      notesEncrypted: dto.notesEncrypted,
      mediaFilePaths: dto.mediaFilePaths,
      incidentTimestamp: Timestamp.fromDate(new Date(dto.incidentTimestamp)),
      retentionDays: dto.retentionDays,
      createdAt: now,
      updatedAt: now,
    };

    await evidenceRef.set(evidence);
    logger.info(`Private evidence vault entry created: ${evidenceRef.id} for user ${userId}`);
    return evidence;
  }

  /**
   * List caller's private evidence records
   */
  async listPrivateEvidence(userId: string): Promise<PrivateEvidenceDoc[]> {
    const snap = await this.evidenceCol.where('userId', '==', userId).orderBy('createdAt', 'desc').get();
    return snap.docs.map((d) => d.data() as PrivateEvidenceDoc);
  }

  /**
   * Get private evidence by ID with short-lived signed URLs for media attachments
   */
  async getPrivateEvidenceById(
    userId: string,
    evidenceId: string
  ): Promise<PrivateEvidenceDoc & { signedMediaUrls: string[] }> {
    const doc = await this.evidenceCol.doc(evidenceId).get();
    if (!doc.exists) {
      throw new NotFoundError('Private evidence record not found', 'EVIDENCE_NOT_FOUND');
    }

    const data = doc.data() as PrivateEvidenceDoc;
    if (data.userId !== userId) {
      throw new ForbiddenError('Not authorized to access this private evidence', 'EVIDENCE_FORBIDDEN');
    }

    // Generate short-lived signed URLs (15 min validity)
    const signedMediaUrls: string[] = [];
    try {
      const bucket = storage.bucket();
      for (const filePath of data.mediaFilePaths) {
        const [signedUrl] = await bucket.file(filePath).getSignedUrl({
          action: 'read',
          expires: Date.now() + 15 * 60 * 1000, // 15 mins
        });
        signedMediaUrls.push(signedUrl);
      }
    } catch {
      // If running locally without storage credentials, provide placeholder
      data.mediaFilePaths.forEach((p) => signedMediaUrls.push(`https://storage.googleapis.com/${p}`));
    }

    return {
      ...data,
      signedMediaUrls,
    };
  }

  /**
   * Delete private evidence record
   */
  async deletePrivateEvidence(userId: string, evidenceId: string): Promise<void> {
    const docRef = this.evidenceCol.doc(evidenceId);
    const snap = await docRef.get();

    if (!snap.exists) {
      throw new NotFoundError('Private evidence record not found', 'EVIDENCE_NOT_FOUND');
    }

    const data = snap.data() as PrivateEvidenceDoc;
    if (data.userId !== userId) {
      throw new ForbiddenError('Not authorized to delete this private evidence', 'EVIDENCE_FORBIDDEN');
    }

    await docRef.delete();
    logger.info(`Private evidence ${evidenceId} deleted by user ${userId}`);
  }

  /**
   * Civic Institutional Dashboard Analytics (Strictly aggregated; NO personal journeys or emergencies)
   */
  async getCivicDashboard(organisationId?: string): Promise<{
    aggregatedMetrics: {
      totalReports: number;
      byStatus: Record<string, number>;
      byIssueType: Record<string, number>;
      resolvedRatePercent: number;
    };
    recurringHotspots: Array<{ locationName: string; reportCount: number; issueTypes: string[] }>;
    recentCases: CivicCaseDoc[];
    privacyNotice: string;
  }> {
    const reportsSnap = await this.reportsCol.where('moderationStatus', '==', 'approved').get();
    const reports = reportsSnap.docs.map((d) => d.data() as InfrastructureReportDoc);

    const byStatus: Record<string, number> = { submitted: 0, acknowledged: 0, in_progress: 0, resolved: 0 };
    const byIssueType: Record<string, number> = {};
    const locationMap: Record<string, { count: number; issueTypes: Set<string> }> = {};

    reports.forEach((r) => {
      byStatus[r.civicStatus] = (byStatus[r.civicStatus] || 0) + 1;
      byIssueType[r.issueType] = (byIssueType[r.issueType] || 0) + 1;

      if (!locationMap[r.locationName]) {
        locationMap[r.locationName] = { count: 0, issueTypes: new Set() };
      }
      locationMap[r.locationName].count += 1;
      locationMap[r.locationName].issueTypes.add(r.issueType);
    });

    const recurringHotspots = Object.entries(locationMap)
      .map(([loc, val]) => ({
        locationName: loc,
        reportCount: val.count,
        issueTypes: Array.from(val.issueTypes),
      }))
      .sort((a, b) => b.reportCount - a.reportCount)
      .slice(0, 10);

    const totalReports = reports.length;
    const resolvedRatePercent = totalReports > 0 ? Math.round((byStatus.resolved / totalReports) * 100) : 0;

    const casesSnap = organisationId
      ? await this.civicCasesCol.where('organisationId', '==', organisationId).limit(20).get()
      : undefined;
    const recentCases = casesSnap?.docs.map(d => d.data() as CivicCaseDoc) ?? [];

    return {
      aggregatedMetrics: {
        totalReports,
        byStatus,
        byIssueType,
        resolvedRatePercent,
      },
      recurringHotspots,
      recentCases,
      privacyNotice:
        'NIRBHAYA Civic Dashboard enforces strict institutional isolation. Individual journeys, real-time tracking, personal contact networks and emergency SOS details are permanently restricted from civic agency views.',
    };
  }

  async requireOrganisationAccess(organisationId: string, userId: string): Promise<void> {
    const snapshot = await this.civicOrgsCol.doc(organisationId).get();
    const organisation = snapshot.data() as CivicOrganisationDoc | undefined;
    if (!organisation?.adminUserIds?.includes(userId)) {
      throw new ForbiddenError('Civic organisation membership required', 'TENANT_ACCESS_DENIED');
    }
  }

  /**
   * Create Civic Action Case for an infrastructure report
   */
  async createCivicCase(
    officerUserId: string,
    dto: {
      reportId: string;
      organisationId: string;
      assignedOfficerName?: string;
      priority: 'low' | 'medium' | 'high' | 'urgent';
      deadlineDate?: string;
    }
  ): Promise<CivicCaseDoc> {
    await this.requireOrganisationAccess(dto.organisationId, officerUserId);
    const reportRef = this.reportsCol.doc(dto.reportId);
    const reportSnap = await reportRef.get();
    if (!reportSnap.exists) {
      throw new NotFoundError('Infrastructure report not found', 'REPORT_NOT_FOUND');
    }

    const reportData = reportSnap.data() as InfrastructureReportDoc;
    const caseRef = this.civicCasesCol.doc();
    const now = Timestamp.now();

    const caseDoc: CivicCaseDoc = {
      id: caseRef.id,
      organisationId: dto.organisationId,
      reportId: dto.reportId,
      caseNumber: `CIVIC-${Date.now().toString().slice(-6)}`,
      issueType: reportData.issueType,
      assignedOfficerName: dto.assignedOfficerName,
      priority: dto.priority,
      deadlineDate: dto.deadlineDate ? Timestamp.fromDate(new Date(dto.deadlineDate)) : undefined,
      status: 'assigned',
      createdAt: now,
      updatedAt: now,
    };

    const batch = db.batch();
    batch.set(caseRef, caseDoc);
    batch.update(reportRef, {
      civicCaseId: caseRef.id,
      civicStatus: 'in_progress',
      updatedAt: now,
    });

    await batch.commit();
    logger.info(`Civic case created: ${caseRef.id} for report ${dto.reportId}`);
    return caseDoc;
  }

  /**
   * Update Civic Case resolution status & upload evidence
   */
  async updateCivicCase(
    caseId: string,
    officerUserId: string,
    dto: {
      status?: 'assigned' | 'investigating' | 'action_taken' | 'closed';
      assignedOfficerName?: string;
      resolutionNotes?: string;
      correctiveEvidenceUrls?: string[];
    }
  ): Promise<CivicCaseDoc> {
    const caseRef = this.civicCasesCol.doc(caseId);
    const caseSnap = await caseRef.get();

    if (!caseSnap.exists) {
      throw new NotFoundError('Civic case not found', 'CASE_NOT_FOUND');
    }

    const caseData = caseSnap.data() as CivicCaseDoc;
    await this.requireOrganisationAccess(caseData.organisationId, officerUserId);
    const now = Timestamp.now();

    const updates: Partial<CivicCaseDoc> = {
      updatedAt: now,
    };

    if (dto.status) updates.status = dto.status;
    if (dto.assignedOfficerName) updates.assignedOfficerName = dto.assignedOfficerName;
    if (dto.resolutionNotes) updates.resolutionNotes = dto.resolutionNotes;
    if (dto.correctiveEvidenceUrls) updates.correctiveEvidenceUrls = dto.correctiveEvidenceUrls;

    const batch = db.batch();
    batch.update(caseRef, updates);

    // If case is closed, update report status to resolved
    if (dto.status === 'closed') {
      batch.update(this.reportsCol.doc(caseData.reportId), {
        civicStatus: 'resolved',
        updatedAt: now,
      });
    }

    await batch.commit();
    logger.info(`Civic case ${caseId} updated`);
    const updated = await caseRef.get();
    return updated.data() as CivicCaseDoc;
  }

  private maskReport(
    report: InfrastructureReportDoc,
    viewerUserId?: string,
    isModerator = false
  ): PublicReportResponse {
    if (report.isAnonymous) {
      if (viewerUserId && (viewerUserId === report.reporterUserId || isModerator)) {
        return {
          ...report,
          reporterName: viewerUserId === report.reporterUserId ? 'You (Anonymous)' : 'Anonymous Reporter',
        };
      }
      const { reporterUserId, ...rest } = report;
      return {
        ...rest,
        reporterName: 'Concerned Citizen',
      };
    }
    return report;
  }
}

export const reportsService = new ReportsService();
