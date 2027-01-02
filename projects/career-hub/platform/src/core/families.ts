import type { Family } from './types.ts';

/** Job families are the "lines" of the product: one name, one colour, everywhere. First match wins. */
export const FAMILIES: Record<Family, { name: string; short: string; color: string; titles: RegExp }> = {
  disaster: { name: 'Disaster recovery', short: 'Disaster', color: '#1FA085', titles: /disaster (recovery|relief|assistance|response)|business continuity|emergency management|\bDR (analyst|specialist|engineer|coordinator)|continuity (analyst|specialist|planner)|\bFEMA\b/i },
  recovery: { name: 'Debt recovery', short: 'Recovery', color: '#A579E6', titles: /debt (recovery|collect|resolution|specialist)|collections? (specialist|representative|rep|agent|associate|analyst|coordinator|officer)|\bcollector\b|(loan|account|asset|credit|payment|recovery) (recovery|collections?|resolution)|recovery (specialist|agent|representative|associate)|loss mitigation|default servicing|accounts receivable (specialist|representative|associate)/i },
  dev: { name: 'Development', short: 'Developer', color: '#C98F14', titles: /web (developer|designer)|front.?end (developer|engineer)|(junior|jr\.?|entry.?level|associate|graduate) (\w+ )?(software |web |full.?stack |application )?(developer|engineer|programmer)|(developer|programmer|software engineer),? (I|1|junior|entry.?level)\b/i },
  cloud: { name: 'Cloud and systems', short: 'Cloud', color: '#2E93D1', titles: /cloud (support|operations|ops|engineer|administrator|admin|associate)|cloudops|dev ?ops|site reliability|systems? (administrator|admin|support)|network (administrator|technician|operations|support|engineer)|\bNOC\b|\bIAM\b|identity (and|&) access|access management|(okta|jamf|intune|workspace) (administrator|admin|engineer)/i },
  support: { name: 'IT support', short: 'Support', color: '#E8604A', titles: /help ?desk|service ?desk|desk ?side|desktop (support|engineer|technician)|\bIT (support|specialist|technician|analyst|associate|coordinator|operations|generalist|admin|administrator|engineer|systems)|technical support|tech support|(field|end.?user) (support|computing|service) ?(technician|engineer|specialist|analyst)?|support (technician|analyst|specialist|engineer)|information technology (specialist|technician|analyst)|corporate (IT|systems) engineer|endpoint (engineer|administrator|support|analyst)|applications? (support|administrator)/i },
};
/** Fixed display order. The palette was checked for colour-blind separation in this order. */
export const FAMILY_ORDER: Family[] = ['support', 'cloud', 'dev', 'recovery', 'disaster'];

const NOT_WANTED = /\b(committee|director|head of|vice president|vp|chief|manager|president|intern|internship|sales|account executive|recruiter|nurse|nursing|therapist|clinical|accountant|payroll|attorney|paralegal|marketing|editor|patient|tax|blood|specimen|plasma|data collect\w*|garbage|waste|refuse|physical therapy|substance|addiction|peer)\b/i;

export function familyOf(title: string): Family | null {
  if (NOT_WANTED.test(title)) return null;
  for (const [f, v] of Object.entries(FAMILIES)) if (v.titles.test(title)) return f as Family;
  return null;
}
