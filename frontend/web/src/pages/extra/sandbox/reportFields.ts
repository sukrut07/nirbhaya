import type { PrototypeReportCategory, PrototypeSegment, SupportedLocale } from '@/types/api';

export const categories: Record<PrototypeReportCategory, string> = {
  broken_streetlight: 'Broken streetlight',
  broken_footpath: 'Broken footpath',
  access_barrier: 'Access barrier',
  transit: 'Transit condition',
  other: 'Other condition',
  unknown: 'Unknown',
};

export const segments: Record<PrototypeSegment, string> = {
  station_approach: 'Shivajinagar station approach',
  market_lane: 'Market lane',
  riverside_link: 'Riverside link',
};

export const samples: Record<SupportedLocale, string> = {
  en: 'An uneven footpath slab near Shivajinagar station blocks part of the walking route.',
  mr: 'शिवाजीनगर स्थानकाजवळ उखडलेल्या फरशीमुळे पदपथाचा काही भाग अडला आहे.',
  hi: 'शिवाजीनगर स्टेशन के पास उखड़ी हुई पटिया पैदल रास्ते का कुछ हिस्सा रोकती है।',
};

export const actionLabels: Record<string, string> = {
  review: 'Approve observation',
  reject: 'Reject report',
  confirm: 'Confirm observation',
  assign: 'Assign case',
  record_action: 'Record corrective action',
  verify_closure: 'Verify closure',
  reopen: 'Reopen report',
};

export const statusLabels: Record<string, string> = {
  submitted: 'Submitted',
  reviewed: 'Reviewed',
  rejected: 'Rejected',
  confirmed: 'Confirmed',
  assigned: 'Assigned',
  action_recorded: 'Corrective action recorded',
  resolved: 'Closure verified',
  reopened: 'Reopened',
  expired: 'Expired',
};
