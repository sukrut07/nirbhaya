import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/firebase';
import {
  ncrbRecordSchema,
  osmRecordSchema,
  nirbhayaHazardSchema,
  environmentalRecordSchema,
  ValidatedNCRBRecord,
  ValidatedOSMRecord,
  ValidatedHazardRecord,
  ValidatedEnvironmentalRecord,
} from '../validators/dataset.validator';
import {
  NCRBRecord,
  OSMAmenityRecord,
  IngestedHazardFeature,
  QuarantineRecord,
  IngestionLogRecord,
} from '../types/threat.types';
import {
  calculateHaversineDistance,
  encodeGeohash,
  quantizeCoordinates,
} from '../utils/geospatial';
import { logger } from '../utils/logger';
import { ncrbDataService } from './ncrbData.service';
import { overpassService, OverpassQueryResult } from './overpass.service';
import { openMeteoService } from './openMeteo.service';

export class DatasetIngestionService {
  private quarantineCol = db.collection('datasetQuarantine');
  private ingestionLogsCol = db.collection('datasetIngestionLogs');
  private ncrbCol = db.collection('ncrbRecords');
  private osmCol = db.collection('osmAmenities');
  private hazardsCol = db.collection('hazardFeatures');

  // In-memory caches for high-speed local inference & testing
  private ncrbCache: Map<string, NCRBRecord> = new Map();
  private osmCache: OSMAmenityRecord[] = [];
  private hazardsCache: IngestedHazardFeature[] = [];
  private environmentalCache: Map<string, ValidatedEnvironmentalRecord> = new Map();
  private quarantineMemory: QuarantineRecord[] = [];
  private logsMemory: IngestionLogRecord[] = [];

  constructor() {
    this.seedDefaultMetroData();
  }

  /**
   * Populates baseline district and amenity data for major Indian metro regions
   */
  private seedDefaultMetroData(): void {
    // Official NCRB statistics (Crime in India Table 3A Compendium)
    const officialNCRB = ncrbDataService.getAllRecords();
    for (const record of officialNCRB) {
      this.ncrbCache.set(record.district.toUpperCase(), record);
    }
    // Also support common short aliases
    this.ncrbCache.set('PUNE', { ...ncrbDataService.findRecord('PUNE'), district: 'PUNE' });
    this.ncrbCache.set('MUMBAI', { ...ncrbDataService.findRecord('MUMBAI'), district: 'MUMBAI' });

    // Default Seed OSM Amenities for Pune pilot corridors
    const seedOSM: OSMAmenityRecord[] = [
      {
        osmId: 'osm_police_shivajinagar',
        type: 'node',
        amenity: 'police',
        name: 'Shivajinagar Police Station',
        latitude: 18.5314,
        longitude: 73.8446,
        geohash: encodeGeohash(18.5314, 73.8446),
      },
      {
        osmId: 'osm_hospital_kothrud',
        type: 'node',
        amenity: 'hospital',
        name: 'Sahyadri Super Speciality Hospital Kothrud',
        latitude: 18.5074,
        longitude: 73.8077,
        geohash: encodeGeohash(18.5074, 73.8077),
      },
      {
        osmId: 'osm_pharmacy_viman_nagar',
        type: 'node',
        amenity: 'pharmacy',
        name: 'Apollo 24/7 Pharmacy Viman Nagar',
        latitude: 18.5679,
        longitude: 73.9143,
        geohash: encodeGeohash(18.5679, 73.9143),
      },
      {
        osmId: 'osm_lit_path_fc_road',
        type: 'way',
        highway: 'footway',
        lit: 'yes',
        sidewalk: 'both',
        name: 'FC Road Pedestrian Corridor',
        latitude: 18.5246,
        longitude: 73.8415,
        geohash: encodeGeohash(18.5246, 73.8415),
      },
    ];

    this.osmCache.push(...seedOSM);
  }

  /**
   * Ingests NCRB District Crime Records with Zod validation and quarantine handling
   */
  async ingestNCRBDataset(records: unknown[]): Promise<{ validCount: number; quarantinedCount: number }> {
    const startTime = Date.now();
    let validCount = 0;
    let quarantinedCount = 0;

    for (const raw of records) {
      const parsed = ncrbRecordSchema.safeParse(raw);
      if (!parsed.success) {
        quarantinedCount++;
        await this.quarantineRecord(
          'ncrb',
          raw,
          parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`)
        );
      } else {
        validCount++;
        const record = parsed.data;
        const normalizedRate =
          record.crime_rate_per_100k ??
          (record.population_estimate
            ? ((record.assault_on_women_outrage_modesty +
                record.insult_to_modesty_of_women +
                record.kidnapping_abduction +
                record.rape_cases) /
                record.population_estimate) *
              100000
            : 45.0);

        const ncrbDoc: NCRBRecord = {
          ...record,
          crime_rate_per_100k: Math.round(normalizedRate * 10) / 10,
        };

        this.ncrbCache.set(record.district.toUpperCase(), ncrbDoc);

        try {
          await this.ncrbCol.doc(`${record.state_ut}_${record.district}_${record.year}`).set(ncrbDoc);
        } catch (err) {
          logger.warn('Failed to persist NCRB record to Firestore; retained in memory', { err });
        }
      }
    }

    await this.logIngestion('ncrb', records.length, validCount, quarantinedCount, Date.now() - startTime);
    return { validCount, quarantinedCount };
  }

  /**
   * Ingests OpenStreetMap amenity and infrastructure elements
   */
  async ingestOSMAmenities(records: unknown[]): Promise<{ validCount: number; quarantinedCount: number }> {
    const startTime = Date.now();
    let validCount = 0;
    let quarantinedCount = 0;

    for (const raw of records) {
      const parsed = osmRecordSchema.safeParse(raw);
      if (!parsed.success) {
        quarantinedCount++;
        await this.quarantineRecord(
          'osm',
          raw,
          parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`)
        );
      } else {
        validCount++;
        const item = parsed.data;
        const geohash = encodeGeohash(item.latitude, item.longitude);
        const osmDoc: OSMAmenityRecord = {
          osmId: item.osmId,
          type: item.type,
          amenity: item.amenity,
          highway: item.highway,
          lit: item.lit,
          sidewalk: item.sidewalk,
          name: item.name,
          latitude: item.latitude,
          longitude: item.longitude,
          geohash,
        };

        this.osmCache.push(osmDoc);

        try {
          await this.osmCol.doc(item.osmId).set(osmDoc);
        } catch (err) {
          logger.warn('Failed to persist OSM item to Firestore; retained in memory', { err });
        }
      }
    }

    await this.logIngestion('osm', records.length, validCount, quarantinedCount, Date.now() - startTime);
    return { validCount, quarantinedCount };
  }

  /**
   * Ingests NIRBHAYA Community Infrastructure & Safety Reports
   */
  async ingestHazardReports(reports: unknown[]): Promise<{ validCount: number; quarantinedCount: number }> {
    const startTime = Date.now();
    let validCount = 0;
    let quarantinedCount = 0;

    for (const raw of reports) {
      const parsed = nirbhayaHazardSchema.safeParse(raw);
      if (!parsed.success) {
        quarantinedCount++;
        await this.quarantineRecord(
          'nirbhaya_hazard',
          raw,
          parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`)
        );
      } else {
        validCount++;
        const item = parsed.data;
        const totalVotes = item.verificationUpvotes + item.verificationDownvotes + 1;
        const verificationRatio = item.verificationUpvotes / totalVotes;

        // Exponential decay calculation: half life 7 days (168 hours)
        const createdAtDate = item.createdAt ? new Date(item.createdAt) : new Date();
        const ageHours = Math.max(0, (Date.now() - createdAtDate.getTime()) / (1000 * 60 * 60));
        const timeDecayWeight = Math.exp(-ageHours / 168);

        const quantized = quantizeCoordinates(item.latitude, item.longitude, 3);
        const geohash = encodeGeohash(quantized.lat, quantized.lon);

        const hazardFeature: IngestedHazardFeature = {
          reportId: item.reportId,
          issueType: item.issueType,
          latitude: quantized.lat,
          longitude: quantized.lon,
          geohash,
          verificationRatio,
          timeDecayWeight,
          civicStatus: item.civicStatus,
          createdAt: createdAtDate.toISOString(),
        };

        // Update cache (replace existing reportId or push)
        const existingIdx = this.hazardsCache.findIndex((h) => h.reportId === item.reportId);
        if (existingIdx >= 0) {
          this.hazardsCache[existingIdx] = hazardFeature;
        } else {
          this.hazardsCache.push(hazardFeature);
        }

        try {
          await this.hazardsCol.doc(item.reportId).set(hazardFeature);
        } catch (err) {
          logger.warn('Failed to persist hazard feature to Firestore; retained in memory', { err });
        }
      }
    }

    await this.logIngestion('nirbhaya_hazard', reports.length, validCount, quarantinedCount, Date.now() - startTime);
    return { validCount, quarantinedCount };
  }

  /**
   * Ingests atmospheric and environmental context
   */
  async ingestEnvironmentalData(data: unknown): Promise<boolean> {
    const parsed = environmentalRecordSchema.safeParse(data);
    if (!parsed.success) {
      await this.quarantineRecord(
        'environmental',
        data,
        parsed.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`)
      );
      return false;
    }

    const item = parsed.data;
    const quantized = quantizeCoordinates(item.latitude, item.longitude, 2);
    const key = `${quantized.lat}_${quantized.lon}`;
    this.environmentalCache.set(key, item);
    return true;
  }

  /**
   * Quarantines malformed records with failure diagnostic reasons
   */
  async quarantineRecord(
    sourceDataset: 'ncrb' | 'osm' | 'nirbhaya_hazard' | 'environmental' | 'unknown',
    rawRecord: unknown,
    reasons: string[]
  ): Promise<void> {
    const record: QuarantineRecord = {
      id: uuidv4(),
      sourceDataset,
      rawRecord,
      reasons,
      quarantinedAt: new Date().toISOString(),
    };

    this.quarantineMemory.unshift(record);
    if (this.quarantineMemory.length > 500) {
      this.quarantineMemory.pop();
    }

    try {
      await this.quarantineCol.doc(record.id).set(record);
    } catch (err) {
      logger.warn('Failed to persist quarantine record to Firestore; kept in memory', { err });
    }
  }

  /**
   * Records audit logs for dataset ingestion runs
   */
  private async logIngestion(
    sourceDataset: string,
    recordsProcessed: number,
    recordsValid: number,
    recordsQuarantined: number,
    durationMs: number
  ): Promise<void> {
    const logEntry: IngestionLogRecord = {
      id: uuidv4(),
      sourceDataset,
      recordsProcessed,
      recordsValid,
      recordsQuarantined,
      durationMs,
      timestamp: new Date().toISOString(),
    };

    this.logsMemory.unshift(logEntry);
    if (this.logsMemory.length > 100) {
      this.logsMemory.pop();
    }

    try {
      await this.ingestionLogsCol.doc(logEntry.id).set(logEntry);
    } catch (err) {
      logger.warn('Failed to persist ingestion log to Firestore; kept in memory', { err });
    }
  }

  /**
   * Returns recent quarantined records
   */
  async getQuarantineRecords(limit: number = 50): Promise<QuarantineRecord[]> {
    return this.quarantineMemory.slice(0, limit);
  }

  /**
   * Returns recent ingestion audit logs
   */
  async getIngestionLogs(limit: number = 50): Promise<IngestionLogRecord[]> {
    return this.logsMemory.slice(0, limit);
  }

  /**
   * Retrieves active community hazard features within radiusMeters of (latitude, longitude)
   */
  getNearbyHazards(latitude: number, longitude: number, radiusMeters: number = 500): IngestedHazardFeature[] {
    return this.hazardsCache.filter((h) => {
      const dist = calculateHaversineDistance(latitude, longitude, h.latitude, h.longitude);
      return dist <= radiusMeters;
    });
  }

  /**
   * Retrieves mapped assistance points & amenities within radiusMeters
   */
  getNearbyAmenities(latitude: number, longitude: number, radiusMeters: number = 1000): OSMAmenityRecord[] {
    return this.osmCache.filter((a) => {
      const dist = calculateHaversineDistance(latitude, longitude, a.latitude, a.longitude);
      return dist <= radiusMeters;
    });
  }

  /**
   * Resolves district-level NCRB crime statistics with comprehensive official coverage
   */
  getDistrictCrimeContext(districtName?: string, latitude?: number, longitude?: number): NCRBRecord {
    if (districtName && this.ncrbCache.has(districtName.toUpperCase())) {
      return this.ncrbCache.get(districtName.toUpperCase())!;
    }

    return ncrbDataService.findRecord(districtName, latitude, longitude);
  }

  /**
   * Retrieves atmospheric environmental conditions using Open-Meteo or cached telemetry
   */
  getEnvironmentalContext(latitude: number, longitude: number): ValidatedEnvironmentalRecord {
    const quantized = quantizeCoordinates(latitude, longitude, 2);
    const key = `${quantized.lat}_${quantized.lon}`;
    if (this.environmentalCache.has(key)) {
      return this.environmentalCache.get(key)!;
    }

    // Default real-world astronomical estimation:
    // In India (approx GMT+5:30), night hours fall between 19:30 and 06:00
    const now = new Date();
    const utcHours = now.getUTCHours();
    const istHours = (utcHours + 5.5) % 24;
    const isNight = istHours >= 19.5 || istHours < 6.0;

    return {
      latitude,
      longitude,
      temperature: 26.0,
      precipitation: 0.0,
      visibilityMeters: isNight ? 4000 : 10000,
      isNight,
      timestamp: now.toISOString(),
    };
  }

  /**
   * Syncs live Open-Meteo atmospheric data asynchronously and caches in memory
   */
  async syncLiveAtmosphericData(latitude: number, longitude: number): Promise<ValidatedEnvironmentalRecord> {
    const { record } = await openMeteoService.getLiveWeather(latitude, longitude);
    const quantized = quantizeCoordinates(latitude, longitude, 2);
    this.environmentalCache.set(`${quantized.lat}_${quantized.lon}`, record);
    return record;
  }

  /**
   * Syncs live OpenStreetMap amenities for a Pune pilot area via Overpass API
   */
  async syncLivePilotAmenities(areaKey: string = 'shivajinagar'): Promise<OverpassQueryResult> {
    const queryResult = await overpassService.fetchAmenitiesForArea(areaKey);
    // Merge into local cache
    for (const item of queryResult.amenities) {
      const idx = this.osmCache.findIndex((a) => a.osmId === item.osmId);
      if (idx >= 0) {
        this.osmCache[idx] = item;
      } else {
        this.osmCache.push(item);
      }
    }
    return queryResult;
  }
}

export const datasetIngestionService = new DatasetIngestionService();
