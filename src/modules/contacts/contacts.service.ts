import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../../config/firebase';
import {
  TrustedContactDoc,
  TrustedCircleDoc,
  RelationshipType,
} from '../../types/firestore.types';
import { PrivacySettings, UserProfile } from '../../types/user.types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors';
import { logger } from '../../utils/logger';

export interface AddContactDto {
  contactUserId?: string;
  name: string;
  phoneNumber: string;
  email?: string;
  relationship: RelationshipType;
  isPrimaryEmergencyContact: boolean;
  canReceiveSOS: boolean;
  canViewLocationOnAmber: boolean;
  canViewLocationOnRed: boolean;
  circleIds: string[];
}

export class ContactsService {
  private contactsCollection = db.collection('trustedContacts');
  private circlesCollection = db.collection('trustedCircles');
  private usersCollection = db.collection('users');

  /**
   * Add a trusted contact
   */
  async addContact(userId: string, dto: AddContactDto): Promise<TrustedContactDoc> {
    // Count existing contacts to prevent unbounded lists
    const existingSnap = await this.contactsCollection.where('userId', '==', userId).get();
    if (existingSnap.size >= 25) {
      throw new BadRequestError('Maximum limit of 25 trusted contacts reached', 'CONTACT_LIMIT_REACHED');
    }

    const contactRef = this.contactsCollection.doc();
    const now = Timestamp.now();

    // If marked primary, reset existing primary contacts if any
    if (dto.isPrimaryEmergencyContact) {
      const batch = db.batch();
      existingSnap.docs.forEach((doc) => {
        if (doc.data().isPrimaryEmergencyContact) {
          batch.update(doc.ref, { isPrimaryEmergencyContact: false, updatedAt: now });
        }
      });
      await batch.commit();
    }

    const newContact: TrustedContactDoc = {
      id: contactRef.id,
      userId,
      contactUserId: dto.contactUserId,
      name: dto.name.trim(),
      phoneNumber: dto.phoneNumber.trim(),
      email: dto.email?.trim(),
      relationship: dto.relationship,
      isPrimaryEmergencyContact: dto.isPrimaryEmergencyContact,
      canReceiveSOS: dto.canReceiveSOS,
      canViewLocationOnAmber: dto.canViewLocationOnAmber,
      canViewLocationOnRed: dto.canViewLocationOnRed,
      circleIds: dto.circleIds || [],
      verificationState: 'verified', // Set verified upon explicit user addition
      createdAt: now,
      updatedAt: now,
    };

    await contactRef.set(newContact);
    logger.info(`Trusted contact added: ${contactRef.id} for user ${userId}`);
    return newContact;
  }

  /**
   * List trusted contacts for user
   */
  async listContacts(userId: string): Promise<TrustedContactDoc[]> {
    const snap = await this.contactsCollection
      .where('userId', '==', userId)
      .orderBy('createdAt', 'desc')
      .get();

    return snap.docs.map((doc) => doc.data() as TrustedContactDoc);
  }

  /**
   * Delete a trusted contact
   */
  async deleteContact(userId: string, contactId: string): Promise<void> {
    const contactRef = this.contactsCollection.doc(contactId);
    const doc = await contactRef.get();

    if (!doc.exists) {
      throw new NotFoundError('Trusted contact not found', 'CONTACT_NOT_FOUND');
    }

    const contact = doc.data() as TrustedContactDoc;
    if (contact.userId !== userId) {
      throw new ForbiddenError('Not authorized to delete this contact', 'NOT_CONTACT_OWNER');
    }

    await contactRef.delete();

    // Also remove contactId from all user circles
    const circlesSnap = await this.circlesCollection.where('userId', '==', userId).get();
    const batch = db.batch();
    circlesSnap.docs.forEach((circleDoc) => {
      const data = circleDoc.data() as TrustedCircleDoc;
      if (data.memberContactIds && data.memberContactIds.includes(contactId)) {
        batch.update(circleDoc.ref, {
          memberContactIds: data.memberContactIds.filter((id) => id !== contactId),
          updatedAt: Timestamp.now(),
        });
      }
    });
    await batch.commit();

    logger.info(`Trusted contact deleted: ${contactId} by user ${userId}`);
  }

  /**
   * Create a trusted circle
   */
  async createCircle(
    userId: string,
    dto: {
      name: string;
      description?: string;
      memberContactIds: string[];
      autoAlertOnAmber: boolean;
      autoAlertOnRed: boolean;
    }
  ): Promise<TrustedCircleDoc> {
    const circleRef = this.circlesCollection.doc();
    const now = Timestamp.now();

    const circle: TrustedCircleDoc = {
      id: circleRef.id,
      userId,
      name: dto.name.trim(),
      description: dto.description?.trim(),
      memberContactIds: dto.memberContactIds,
      autoAlertOnAmber: dto.autoAlertOnAmber,
      autoAlertOnRed: dto.autoAlertOnRed,
      createdAt: now,
      updatedAt: now,
    };

    await circleRef.set(circle);
    logger.info(`Trusted circle created: ${circleRef.id} for user ${userId}`);
    return circle;
  }

  /**
   * List trusted circles for user
   */
  async listCircles(userId: string): Promise<TrustedCircleDoc[]> {
    const snap = await this.circlesCollection.where('userId', '==', userId).get();
    return snap.docs.map((doc) => doc.data() as TrustedCircleDoc);
  }

  /**
   * Update user privacy preferences & presets
   */
  async updatePrivacyPreferences(userId: string, prefs: Partial<PrivacySettings>): Promise<PrivacySettings> {
    const userRef = this.usersCollection.doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new NotFoundError('User profile not found', 'USER_NOT_FOUND');
    }

    const userData = userDoc.data() as UserProfile;
    const currentPrivacy = userData.privacySettings;

    const updatedPrivacy: PrivacySettings = {
      ...currentPrivacy,
      ...prefs,
    };

    // Apply Preset Rules if preset was updated
    if (prefs.activePreset) {
      switch (prefs.activePreset) {
        case 'family_emergency_only':
          updatedPrivacy.allowActivityStatus = false;
          updatedPrivacy.emergencySeverityThreshold = 'high';
          break;
        case 'private_outing':
          updatedPrivacy.allowActivityStatus = false;
          updatedPrivacy.allowLocationSharingWithCircles = [];
          updatedPrivacy.requireExplicitConsentForTracking = true;
          break;
        case 'party_mode':
          updatedPrivacy.autoEscalationDelayMinutes = 3;
          updatedPrivacy.emergencySeverityThreshold = 'medium';
          break;
        case 'travel_mode':
          updatedPrivacy.autoEscalationDelayMinutes = 5;
          updatedPrivacy.emergencySeverityThreshold = 'medium';
          break;
        case 'campus_mode':
          updatedPrivacy.allowActivityStatus = true;
          break;
      }
    }

    await userRef.update({
      privacySettings: updatedPrivacy,
      updatedAt: Timestamp.now(),
    });

    logger.info(`Privacy preferences updated for user ${userId}`);
    return updatedPrivacy;
  }
}

export const contactsService = new ContactsService();
