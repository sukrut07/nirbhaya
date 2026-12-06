import { Request, Response, NextFunction } from 'express';
import { aiService } from '../../services/ai.service';
import {
  translateSchema,
  moderateSchema,
  transcribeSchema,
  structureReportSchema,
} from '../../validators/ai.validator';
import { successResponse } from '../../utils/response';

export class AIController {
  async translate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = translateSchema.parse(req.body);
      const result = await aiService.translateText(
        validated.text,
        validated.targetLanguage,
        validated.sourceLanguage
      );
      successResponse(res, result, 200, 'Text translated successfully');
    } catch (error) {
      next(error);
    }
  }

  async moderate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = moderateSchema.parse(req.body);
      const result = await aiService.moderateContent(validated.content, validated.context);
      successResponse(res, result, 200, 'Content moderation analysis complete');
    } catch (error) {
      next(error);
    }
  }

  async transcribe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = transcribeSchema.parse(req.body);
      const result = await aiService.transcribeAudio(
        validated.audioBase64,
        validated.mimeType,
        validated.language
      );
      successResponse(res, result, 200, 'Audio transcription completed');
    } catch (error) {
      next(error);
    }
  }

  async structureReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = structureReportSchema.parse(req.body);
      const result = await aiService.structureIncidentReport(
        validated.rawText,
        validated.preferredLanguage
      );
      successResponse(res, result, 200, 'Incident report structured successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const aiController = new AIController();
