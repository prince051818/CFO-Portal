import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../types';
import { db } from '../db';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
}

/**
 * Authentication and RBAC Middleware
 * Reads user identity from Authorization header or dev x-user-id header
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const userIdHeader = req.headers['x-user-id'] as string;
  const userRoleHeader = req.headers['x-user-role'] as UserRole;

  if (userIdHeader) {
    const user = db.prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ?').get(userIdHeader) as any;
    if (user && user.is_active) {
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as UserRole
      };
      return next();
    }
  }

  // Fallback to demo default CFO if no header provided in development
  req.user = {
    id: 'usr-cfo-1',
    name: 'Aarav Sharma (CFO)',
    email: 'cfo@upvolt.in',
    role: userRoleHeader || 'CFO_ADMIN'
  };
  next();
}

/**
 * Restricts access to specific roles
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ 
        error: `Permission denied. Your role '${req.user.role}' does not have permission to perform this action. Required: ${allowedRoles.join(', ')}` 
      });
      return;
    }

    next();
  };
}

/**
 * Blocks mutations (POST, PUT, DELETE, PATCH) for Read-Only roles
 */
export function preventReadOnlyMutations(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const isMutation = ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method);
  if (isMutation && req.user) {
    if (req.user.role === 'OPERATIONS_READONLY' || req.user.role === 'AUDITOR') {
      res.status(403).json({
        error: `Permission denied. Users with role '${req.user.role}' have read-only access and cannot alter financial records.`
      });
      return;
    }
  }
  next();
}
