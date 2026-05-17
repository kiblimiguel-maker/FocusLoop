export interface GoalRecord {
  id: string;
  title: string;
  category: string;
  target_count: number;
  icon: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface GoalEntryRecord {
  id: string;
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
