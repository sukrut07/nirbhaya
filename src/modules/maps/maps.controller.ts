import { Request, Response, NextFunction } from 'express';
import { mapsService } from '../../services/maps.service';
import {
  nearbyFacilitiesSchema,
  routeQuerySchema,
  assistancePointsQuerySchema,
} from '../../validators/maps.validator';
import { successResponse } from '../../utils/response';

export class MapsController {
  async getNearbyFacilities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = nearbyFacilitiesSchema.parse(req.query);
      const result = await mapsService.getNearbyFacilities(
        validated.latitude,
        validated.longitude,
        validated.radiusMeters,
        validated.category
      );
      successResponse(res, result, 200, 'Nearby assistance facilities retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  async calculateRoutes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = routeQuerySchema.parse(req.query);
      const result = await mapsService.calculateRoutes(
        validated.originLat,
        validated.originLng,
        validated.destLat,
        validated.destLng,
        validated.travelMode,
        validated.preferActivePublicAreas
      );
      successResponse(res, result, 200, 'Route condition comparison calculated');
    } catch (error) {
      next(error);
    }
  }

  async getAssistancePoints(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = assistancePointsQuerySchema.parse(req.query);
      const points = await mapsService.listAssistancePoints(
        validated.category,
        validated.city,
        validated.search,
        validated.limit
      );
      successResponse(res, points, 200, 'Assistance points directory retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const mapsController = new MapsController();
