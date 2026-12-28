export interface GoalRecord {
  id: string;
  user_id?: string | null;
  title: string;
  category: string;
  target_count: number;
  icon: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  deleted_at?: string | null;
}

export interface GoalEntryRecord {
  id: string;
  user_id?: string | null;
  goal_id: string;
  date: string;
  completed: boolean;
  current_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GoalWithEntry extends GoalRecord {
  entry_id?: string;
  completed: boolean;
  current_count: number;
  completed_at: string | null;
}

export type PendingMutation =
  | { id: string; type: 'upsert_goal'; payload: GoalRecord; created_at: string }
  | { id: string; type: 'archive_goal'; payload: { id: string; archived_at: string | null }; created_at: string }
  | { id: string; type: 'upsert_completion'; payload: GoalEntryRecord; created_at: string };

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number;
  icon: string;
}
