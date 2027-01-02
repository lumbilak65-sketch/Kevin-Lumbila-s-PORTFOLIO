/** Skills the built-in engine can recognise, by group. Matching is exact-name with known alternatives; nothing is inferred. */
export const SKILL_GROUPS: Record<string, string[]> = {
  'Support tools': ['ServiceNow', 'Zendesk', 'Jira', 'Freshservice', 'ConnectWise', 'Remedy', 'Confluence', 'Salesforce', 'ITIL', 'Alemba', 'TeamViewer', 'BeyondTrust', 'Remote Desktop'],
  'Devices and systems': ['Windows', 'macOS', 'Linux', 'iOS', 'iPadOS', 'Android', 'Jamf', 'Intune', 'Kandji', 'SCCM', 'Autopilot', 'BitLocker', 'Group Policy', 'Citrix', 'VMware', 'Hyper-V', 'Ubuntu', 'Red Hat', 'Windows Server', 'asset inventory', 'imaging', 'printers', 'hardware troubleshooting'],
  'Identity and workplace': ['Active Directory', 'Entra ID', 'Okta', 'SSO', 'MFA', 'SAML', 'SCIM', 'LDAP', 'Duo', 'CyberArk', 'Microsoft 365', 'Google Workspace', 'Exchange', 'SharePoint', 'OneDrive', 'Outlook', 'Teams', 'Slack', 'Zoom', 'onboarding', 'offboarding'],
  Networking: ['TCP/IP', 'DNS', 'DHCP', 'VPN', 'VLAN', 'LAN', 'WAN', 'Wi-Fi', 'Cisco', 'Meraki', 'Fortinet', 'Palo Alto', 'firewalls'],
  'Cloud and automation': ['AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Jenkins', 'CI/CD', 'CloudFormation', 'CloudWatch', 'GitHub Actions', 'Datadog', 'Splunk', 'Grafana', 'EC2', 'S3', 'IAM', 'Lambda', 'PowerShell', 'Bash', 'Python'],
  Development: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'Node.js', 'HTML', 'CSS', 'Tailwind', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Java', 'C#', '.NET', 'C++', 'PHP', 'Ruby', 'Go', 'Git', 'GitHub', 'REST', 'GraphQL', 'Supabase', 'Prisma'],
  'Security and compliance': ['SentinelOne', 'CrowdStrike', 'SOC 2', 'ISO 27001', 'HIPAA', 'NIST', 'PCI', 'vulnerability management', 'incident response'],
  'Collections and recovery': ['collections', 'skip tracing', 'FDCPA', 'FCRA', 'TCPA', 'negotiation', 'payment plans', 'payment arrangements', 'dispute resolution', 'accounts receivable', 'dialer', 'outbound calls', 'inbound calls', 'Twilio', 'CRM'],
  'Continuity and disaster': ['disaster recovery', 'business continuity', 'backup', 'failover', 'RTO', 'RPO', 'FEMA', 'case management', 'tabletop exercises', 'risk assessment', 'Veeam', 'Zerto'],
  'Working with people': ['customer service', 'escalation', 'documentation', 'training', 'scheduling', 'data entry', 'troubleshooting', 'root cause analysis', 'knowledge base', 'SLA', 'Tableau', 'Excel', 'French', 'Spanish', 'Swahili', 'Lingala', 'bilingual'],
  Certifications: ['CompTIA A+', 'Network+', 'Security+', 'CCNA', 'AWS Certified', 'AZ-900', 'AZ-104'],
};
export const ALL_SKILLS = Object.values(SKILL_GROUPS).flat();

const ALSO: Record<string, string[]> = {
  'Microsoft 365': ['Office 365', 'O365', 'M365', 'Microsoft Office', 'MS Office'], 'Entra ID': ['Azure AD', 'Azure Active Directory', 'Entra'], SSO: ['single sign-on', 'single sign on'],
  MFA: ['multi-factor authentication', 'multifactor authentication', 'two-factor', '2FA'], 'Google Workspace': ['G Suite', 'GSuite'], Kandji: ['Iru'], AWS: ['Amazon Web Services'], macOS: ['Mac OS', 'OS X', 'MacOS'], VPN: ['VPNs'],
  GCP: ['Google Cloud'], Kubernetes: ['K8s'], 'Active Directory': ['AD DS'], 'Wi-Fi': ['WiFi', 'wireless networks'], 'Node.js': ['NodeJS', 'Node'], PostgreSQL: ['Postgres'], collections: ['debt collection', 'debt recovery', 'collecting'],
  escalation: ['escalate', 'escalations', 'escalated', 'escalating'], documentation: ['documenting', 'documented'], troubleshooting: ['troubleshoot', 'troubleshooted'], onboarding: ['onboard'], offboarding: ['offboard', 'deprovisioning'], training: ['trained'],
  'customer service': ['customer support', 'customer care'], negotiation: ['negotiate', 'negotiating'], 'incident response': ['incident management'], backup: ['backups'], SLA: ['SLAs', 'service level'], printers: ['printer'], 'asset inventory': ['asset management', 'inventory management'],
  'knowledge base': ['knowledge articles', 'knowledgebase'], 'dispute resolution': ['disputed payments', 'disputes'], 'business continuity': ['BCP', 'continuity of operations'], 'hardware troubleshooting': ['hardware and software', 'hardware, software', 'troubleshoots hardware', 'troubleshoot hardware'], 'Remote Desktop': ['RDP', 'remote support', 'remote-control tools'], PCI: ['PCI DSS', 'PCI-DSS'], REST: ['RESTful', 'REST API', 'REST APIs'], LAN: ['LAN/WAN'],
};
const STRICT = new Set(['Go', 'Teams', 'Exchange', 'Duo', 'Java', 'Zoom', 'Ruby', 'Slack', 'REST', 'React', 'IAM', 'Git', 'Excel', 'Remedy', 'Lambda', 'S3', 'PCI', 'LAN', 'WAN', 'RTO', 'RPO', 'FEMA', 'SLA', 'AWS', 'Node', 'Iru', 'Okta', 'Outlook', 'Android', 'Azure', 'Bash', 'CRM']);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new Map<string, RegExp[]>();
/** Names that are also everyday words ("Teams", "Go") only count with their exact capitals. */
function patterns(skill: string): RegExp[] {
  let p = cache.get(skill);
  if (!p) {
    const all = [skill, ...(ALSO[skill] || [])], strict = all.filter(n => STRICT.has(n)), loose = all.filter(n => !STRICT.has(n));
    p = [[strict, ''], [loose, 'i']].filter(([l]) => l.length).map(([l, f]) => new RegExp(`(?<![\\w])(?:${(l as string[]).sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\w+#])`, f as string));
    cache.set(skill, p);
  }
  return p;
}
export const hasSkill = (text: string, skill: string) => patterns(skill).some(r => r.test(text));
export const skillsIn = (text: string) => ALL_SKILLS.filter(s => hasSkill(text, s));
export const list = (a: string[]) => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
