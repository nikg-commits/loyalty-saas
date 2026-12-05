/** Card state as returned to staff by app.find_card / add_stamps / redeem_reward. */
export interface StaffCardState {
  cardId: string;
  manualCode: string;
  stampCount: number;
  threshold: number;
  reward: string;
  cycle: number;
  status: "active" | "blocked";
  eligible: boolean;
  version: number;
  replayed?: boolean;
  redeemedReward?: string;
}
