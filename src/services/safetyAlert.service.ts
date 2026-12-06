import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import { datasetIngestionService } from './datasetIngestion.service';
import { threatAssessmentService } from './threatAssessment.service';
import { ProactiveSafetyAlert, ThreatLevel } from '../types/threat.types';
import { calculateHaversineDistance } from '../utils/geospatial';
import { logger } from '../utils/logger';

export type AlertLanguage = 'en' | 'hi' | 'mr';

interface LocalizedMessage {
  title: string;
  message: string;
  suggestedAction: string;
}

export class SafetyAlertService {
  private alertsCol = db.collection('safetyAlerts');
  private activeAlertsCache: ProactiveSafetyAlert[] = [];

  /**
   * Generates localized proactive safety alerts for a given coordinate
   */
  async generateProactiveAlerts(
    latitude: number,
    longitude: number,
    userId?: string,
    language: AlertLanguage = 'en'
  ): Promise<ProactiveSafetyAlert[]> {
    const alerts: ProactiveSafetyAlert[] = [];
    const now = new Date().toISOString();

    // 1. Check nearby hazards (< 350m)
    const nearbyHazards = datasetIngestionService.getNearbyHazards(latitude, longitude, 350);
    const verifiedHazards = nearbyHazards.filter((h) => h.verificationRatio >= 0.5);

    if (verifiedHazards.length > 0) {
      const topHazard = verifiedHazards[0];
      const dist = Math.round(
        calculateHaversineDistance(latitude, longitude, topHazard.latitude, topHazard.longitude)
      );

      const msg = this.getLocalizedHazardMessage(topHazard.issueType, dist, language);
      alerts.push({
        alertId: uuidv4(),
        type: 'hazard_proximity',
        priority: 'high',
        title: msg.title,
        message: msg.message,
        suggestedAction: msg.suggestedAction,
        createdAt: now,
      });
    }

    // 2. Check ambient illumination / environmental
    const envContext = datasetIngestionService.getEnvironmentalContext(latitude, longitude);
    if (envContext.isNight) {
      const msg = this.getLocalizedNightMessage(language);
      alerts.push({
        alertId: uuidv4(),
        type: 'dark_stretch',
        priority: 'medium',
        title: msg.title,
        message: msg.message,
        suggestedAction: msg.suggestedAction,
        createdAt: now,
      });
    }

    // 3. Check data coverage
    const coverage = threatAssessmentService.calculateDataCoverage(latitude, longitude);
    if (coverage < 0.3) {
      const msg = this.getLocalizedCoverageMessage(language);
      alerts.push({
        alertId: uuidv4(),
        type: 'stale_data_warning',
        priority: 'low',
        title: msg.title,
        message: msg.message,
        suggestedAction: msg.suggestedAction,
        createdAt: now,
      });
    }

    // 4. Check assistance proximity (> 1500m)
    const amenities = datasetIngestionService.getNearbyAmenities(latitude, longitude, 1500);
    const assistance = amenities.filter((a) => a.amenity === 'police' || a.amenity === 'hospital');
    if (assistance.length === 0) {
      const msg = this.getLocalizedAssistanceMessage(language);
      alerts.push({
        alertId: uuidv4(),
        type: 'low_assistance',
        priority: 'low',
        title: msg.title,
        message: msg.message,
        suggestedAction: msg.suggestedAction,
        createdAt: now,
      });
    }

    // Store in memory cache
    this.activeAlertsCache.unshift(...alerts);
    if (this.activeAlertsCache.length > 200) {
      this.activeAlertsCache = this.activeAlertsCache.slice(0, 200);
    }

    return alerts;
  }

  /**
   * Retrieves active alerts near a location
   */
  async getNearbyAlerts(
    latitude: number,
    longitude: number,
    radiusMeters: number = 1000,
    language: AlertLanguage = 'en'
  ): Promise<ProactiveSafetyAlert[]> {
    return this.generateProactiveAlerts(latitude, longitude, undefined, language);
  }

  // --- Localization Helpers ---

  private getLocalizedHazardMessage(
    issueType: string,
    distanceMeters: number,
    lang: AlertLanguage
  ): LocalizedMessage {
    const formattedIssue = issueType.replace(/_/g, ' ');

    if (lang === 'hi') {
      return {
        title: 'सत्यापित मार्ग अवरोध / समस्या',
        message: `लगभग ${distanceMeters} मीटर की दूरी पर ${formattedIssue} की समुदाय द्वारा पुष्टि की गई है।`,
        suggestedAction: 'सतर्क रहें और यदि संभव हो तो मुख्य प्रकाशमान मार्ग का उपयोग करें।',
      };
    }
    if (lang === 'mr') {
      return {
        title: 'सत्यापित परिसरातील अडचण',
        message: `अंदाजे ${distanceMeters} मीटर अंतरावर ${formattedIssue} नोंदवले गेले आहे.`,
        suggestedAction: 'दक्ष राहा आणि शक्य असल्यास मुख्य प्रकाशमान मार्गाचा वापर करा.',
      };
    }
    return {
      title: 'Verified Environmental Condition Nearby',
      message: `A community-verified ${formattedIssue} has been reported approx ${distanceMeters}m away.`,
      suggestedAction: 'Remain observant and prefer well-illuminated main corridors where possible.',
    };
  }

  private getLocalizedNightMessage(lang: AlertLanguage): LocalizedMessage {
    if (lang === 'hi') {
      return {
        title: 'रात्रि आवागमन परामर्श',
        message: 'रात्रि के समय दृश्यता कम हो सकती है।',
        suggestedAction: 'चेक-इन टाइमर सक्रिय करें और फोन आसानी से सुलभ रखें।',
      };
    }
    if (lang === 'mr') {
      return {
        title: 'रात्रकालीन प्रवास सूचना',
        message: 'रात्रीच्या वेळी या भागात प्रकाश कमी असू शकतो.',
        suggestedAction: 'चेक-इन टाइमर चालू ठेवा आणि फोन सहज उपलब्ध ठेवा.',
      };
    }
    return {
      title: 'Evening Transit Advisory',
      message: 'Reduced natural illumination observed during late evening hours.',
      suggestedAction: 'Keep scheduled check-in enabled and maintain battery saver mode.',
    };
  }

  private getLocalizedCoverageMessage(lang: AlertLanguage): LocalizedMessage {
    if (lang === 'hi') {
      return {
        title: 'सीमित स्थानीय डेटा',
        message: 'इस खंड के लिए समुदाय रिपोर्ट उपलब्ध नहीं हैं। डेटा का अभाव सुरक्षा की गारंटी नहीं है।',
        suggestedAction: 'मुख्य सड़कों पर रहें और सामान्य व्यक्तिगत सावधानी बरतें।',
      };
    }
    if (lang === 'mr') {
      return {
        title: 'मर्यादित स्थानिक माहिती',
        message: 'या मार्गासाठी पुरेशी माहिती उपलब्ध नाही. माहिती नसणे म्हणजे सुरक्षितता नव्हे.',
        suggestedAction: 'मुख्य रस्त्याने प्रवास करा आणि सामान्य काळजी घ्या.',
      };
    }
    return {
      title: 'Limited Local Observation Data',
      message: 'Sparse community reports available for this stretch. Absence of data does not imply safety.',
      suggestedAction: 'Rely on active commercial thoroughfares and standard safety practices.',
    };
  }

  private getLocalizedAssistanceMessage(lang: AlertLanguage): LocalizedMessage {
    if (lang === 'hi') {
      return {
        title: 'निकटवर्ती सहायता केंद्र दूरी',
        message: 'निकटतम पुलिस स्टेशन या अस्पताल 1.5 किमी से अधिक दूरी पर है।',
        suggestedAction: '112 आपातकालीन डायलर शॉर्टकट स्क्रीन पर उपलब्ध है।',
      };
    }
    if (lang === 'mr') {
      return {
        title: 'जवळचे मदत केंद्र अंतर',
        message: 'जवळचे पोलीस ठाणे किंवा रुग्णालय १.५ किमी पेक्षा लांब आहे.',
        suggestedAction: '११२ आपत्कालीन संपर्क स्क्रीनवर सज्ज आहे.',
      };
    }
    return {
      title: 'Assistance Facility Distance',
      message: 'Nearest verified police station or major medical facility is > 1.5km away.',
      suggestedAction: 'Emergency 112 1-tap shortcut remains active on your screen.',
    };
  }
}

export const safetyAlertService = new SafetyAlertService();
