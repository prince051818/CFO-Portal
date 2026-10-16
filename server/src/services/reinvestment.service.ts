import { db, runInTransaction } from '../db';
import { ReinvestmentProject } from '../types';

export interface CreateProjectInput {
  allocationId?: string;
  name: string;
  category: 'NEW_INVENTORY_FUNDING' | 'MARKETING_SCALE' | 'WEBSITE_TECH' | 'TOOLS_LAB_EQUIPMENT' | 'HIRING_STIPENDS' | 'EDUCATION_CAMPUS_PARTNERSHIPS' | 'CONTINGENCY_RESERVE';
  plannedPaise: number;
  approvedPaise?: number;
  fundingSource?: string;
  targetDate: string;
  owner: string;
  notes?: string;
}

export interface LinkSpendingInput {
  projectId: string;
  billId?: string;
  paymentId?: string;
  linkedAmountPaise: number;
  memo?: string;
}

export class ReinvestmentService {
  /**
   * Retrieves all reinvestment projects with linked spending and stats
   */
  public static getProjects(): ReinvestmentProject[] {
    const rows = db.prepare(`
      SELECT 
        p.id,
        p.name,
        p.category,
        p.planned_paise as plannedPaise,
        p.approved_paise as approvedPaise,
        p.spent_paise as spentPaise,
        p.remaining_paise as remainingPaise,
        p.funding_source as fundingSource,
        p.target_date as targetDate,
        p.status,
        p.owner,
        p.notes,
        p.created_at as createdAt
      FROM reinvestment_projects p
      ORDER BY p.target_date ASC
    `).all() as unknown as ReinvestmentProject[];

    return rows;
  }

  /**
   * Creates a new reinvestment project under a profit allocation pool
   */
  public static createProject(input: CreateProjectInput): ReinvestmentProject {
    if (!input.name || input.name.trim().length === 0) {
      throw new Error('Project name is required.');
    }
    if (input.plannedPaise <= 0) {
      throw new Error('Planned allocation must be greater than zero.');
    }

    const projectId = 'proj-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const approvedPaise = input.approvedPaise ?? input.plannedPaise;
    const remainingPaise = approvedPaise;

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO reinvestment_projects
        (id, allocation_id, name, category, planned_paise, approved_paise, spent_paise, remaining_paise, funding_source, target_date, status, owner, notes)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'APPROVED', ?, ?)
      `).run(
        projectId,
        input.allocationId || null,
        input.name.trim(),
        input.category,
        input.plannedPaise,
        approvedPaise,
        remainingPaise,
        input.fundingSource || 'RETAINED_EARNINGS',
        input.targetDate,
        input.owner,
        input.notes || null
      );

      // Log audit
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, 'system', 'CFO User', 'CFO_ADMIN', 'CREATE_REINVESTMENT_PROJECT', 'REINVESTMENT', ?, ?)
      `).run(
        'aud-' + Date.now(),
        projectId,
        JSON.stringify({ name: input.name, plannedPaise: input.plannedPaise, category: input.category })
      );

      return db.prepare('SELECT * FROM reinvestment_projects WHERE id = ?').get(projectId) as any;
    });
  }

  /**
   * Links actual spend (bill or payment) to a reinvestment project.
   * Accounting rule: This does NOT create an additional expense, it merely attributes existing spending.
   */
  public static linkSpending(input: LinkSpendingInput): void {
    if (input.linkedAmountPaise <= 0) {
      throw new Error('Linked amount must be greater than zero.');
    }

    runInTransaction(() => {
      const project = db.prepare('SELECT * FROM reinvestment_projects WHERE id = ?').get(input.projectId) as any;
      if (!project) throw new Error(`Project ${input.projectId} not found.`);

      const linkId = 'link-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);

      db.prepare(`
        INSERT INTO reinvestment_spending_links
        (id, project_id, bill_id, payment_id, linked_amount_paise, memo)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        linkId,
        input.projectId,
        input.billId || null,
        input.paymentId || null,
        input.linkedAmountPaise,
        input.memo || null
      );

      const newSpentPaise = project.spent_paise + input.linkedAmountPaise;
      const newRemainingPaise = Math.max(0, project.approved_paise - newSpentPaise);
      const newStatus = newRemainingPaise === 0 ? 'COMPLETED' : 'IN_PROGRESS';

      db.prepare(`
        UPDATE reinvestment_projects
        SET spent_paise = ?, remaining_paise = ?, status = ?
        WHERE id = ?
      `).run(newSpentPaise, newRemainingPaise, newStatus, input.projectId);
    });
  }

  /**
   * Releases unspent allocation back to the pool without recording income
   */
  public static releaseUnusedAllocation(projectId: string, reason: string): void {
    runInTransaction(() => {
      const project = db.prepare('SELECT * FROM reinvestment_projects WHERE id = ?').get(projectId) as any;
      if (!project) throw new Error(`Project ${projectId} not found.`);

      const releasedAmountPaise = project.remaining_paise;
      if (releasedAmountPaise <= 0) {
        throw new Error('No remaining allocation to release.');
      }

      db.prepare(`
        UPDATE reinvestment_projects
        SET remaining_paise = 0, status = 'COMPLETED', notes = COALESCE(notes, '') || ' [Released unspent ₹' || (? / 100) || ': ' || ? || ']'
        WHERE id = ?
      `).run(releasedAmountPaise, reason, projectId);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, 'system', 'CFO User', 'CFO_ADMIN', 'RELEASE_ALLOCATION', 'REINVESTMENT', ?, ?)
      `).run(
        'aud-' + Date.now(),
        projectId,
        JSON.stringify({ project: project.name, releasedPaise: releasedAmountPaise, reason })
      );
    });
  }
}
