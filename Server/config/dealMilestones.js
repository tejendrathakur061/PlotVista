export const DEAL_MILESTONE_TYPES = Object.freeze([
  'offer_accepted',
  'docs_uploaded',
  'deposit_paid',
  'contract_signed',
  'handover',
  'completed',
  'custom',
]);

export const DEAL_MILESTONE_LABELS = Object.freeze({
  offer_accepted: 'Offer accepted',
  docs_uploaded: 'Documents uploaded',
  deposit_paid: 'Deposit paid',
  contract_signed: 'Contract signed',
  handover: 'Handover',
  completed: 'Completed',
  custom: 'Custom milestone',
});

export const AUTO_RECORDED_MILESTONES = Object.freeze([
  'offer_accepted',
  'docs_uploaded',
  'completed',
]);

export const MANUAL_MILESTONE_TYPES = Object.freeze([
  'deposit_paid',
  'contract_signed',
  'handover',
  'custom',
]);

export const isAutoRecordedMilestone = (type) =>
  AUTO_RECORDED_MILESTONES.includes(type);

export const isManualMilestoneType = (type) => MANUAL_MILESTONE_TYPES.includes(type);
