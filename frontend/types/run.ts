export interface DBRun {
  id: string;
  task: string;
  status: "running" | "complete" | "error" | "cancelled";
  final_output: string | null;
  step_count: number;
  token_cost_usd?: number | null;
  created_at: string;
  completed_at: string | null;
  trace_url: string | null;
  rating?: "up" | "down" | null;
}
