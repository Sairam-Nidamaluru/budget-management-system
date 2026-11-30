
import type { Quarter } from "../types/budget";

const quarterOrder: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

// Returns quarters that can still be revised.
export const getEditableQuarters = (
  completedQuarter: Quarter
): Quarter[] => {
  const completedIndex = quarterOrder.indexOf(completedQuarter);

  return quarterOrder.filter(
    (_, index) => index > completedIndex
  );
};

// Checks whether a quarter is locked.
export const isQuarterLocked = (
  quarter: Quarter,
  completedQuarter: Quarter
): boolean => {
  const quarterIndex = quarterOrder.indexOf(quarter);
  const completedIndex = quarterOrder.indexOf(completedQuarter);

  return quarterIndex <= completedIndex;
};

// Original budget + maximum 3 revisions.
export const MAX_REVISIONS = 3;
export const MAX_BUDGET_VERSIONS = MAX_REVISIONS + 1;

export const canCreateRevision = (
  existingRevisionCount: number
): boolean => {
  return existingRevisionCount < MAX_REVISIONS;
};

// Returns the next version number.
export const getNextVersionNumber = (
  existingVersionCount: number
): number => {
  return existingVersionCount + 1;
};

// Returns the quarter's financial-year months.
export const quarterMonths: Record<Quarter, string> = {
  Q1: "April - June",
  Q2: "July - September",
  Q3: "October - December",
  Q4: "January - March",
};
