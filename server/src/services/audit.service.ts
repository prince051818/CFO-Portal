import { db } from '../db';
import { AuditLog, UserRole } from '../types';

export class AuditService {
  public static log(params: {
    userId: string;
    userName: string;
    userRole: UserRole;
    action: string;
    entityType: string;
    entityId: string;
    ipAddress?: string;
    details?: any;
  }): void {
    const id = 'aud-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    db.prepare(`
      INSERT INTO audit_logs
      (id, user_id, user_name, user_role, action, entity_type, entity_id, ip_address, details_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.userId,
      params.userName,
      params.userRole,
      params.action,
      params.entityType,
      params.entityId,
      params.ipAddress || null,
      params.details ? JSON.stringify(params.details) : null
    );
  }

  public static getLogs(filter?: {
    action?: string;
    entityType?: string;
    userId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): { logs: AuditLog[]; totalCount: number } {
    let whereClause = '1=1';
    const queryParams: any[] = [];

    if (filter?.action && filter.action !== 'ALL') {
      whereClause += ' AND action = ?';
      queryParams.push(filter.action);
    }
    if (filter?.entityType && filter.entityType !== 'ALL') {
      whereClause += ' AND entity_type = ?';
      queryParams.push(filter.entityType);
    }
    if (filter?.userId) {
      whereClause += ' AND user_id = ?';
      queryParams.push(filter.userId);
    }
    if (filter?.startDate) {
      whereClause += ' AND timestamp >= ?';
      queryParams.push(filter.startDate);
    }
    if (filter?.endDate) {
      whereClause += ' AND timestamp <= ?';
      queryParams.push(filter.endDate);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as count FROM audit_logs WHERE ${whereClause}`).get(...queryParams) as { count: number };
    const limit = filter?.limit || 50;
    const offset = filter?.offset || 0;

    const rows = db.prepare(`
      SELECT 
        id,
        timestamp,
        user_id as userId,
        user_name as userName,
        user_role as userRole,
        action,
        entity_type as entityType,
        entity_id as entityId,
        ip_address as ipAddress,
        details_json as detailsJson
      FROM audit_logs
      WHERE ${whereClause}
      ORDER BY timestamp DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset) as unknown as AuditLog[];

    return {
      logs: rows,
      totalCount: countRow.count
    };
  }
}
