// Everything here is plain matching rules: no AI service, no network.

export const DEFAULT_SKILLS = ['Windows', 'macOS', 'Microsoft 365', 'Active Directory', 'Entra ID', 'Google Workspace', 'Okta', 'SSO', 'MFA', 'ServiceNow', 'Zendesk', 'Jira', 'Jamf', 'Intune', 'Kandji', 'TCP/IP', 'DNS', 'DHCP', 'VPN', 'AWS', 'Python', 'PowerShell', 'SQL', 'Terraform', 'GitHub Actions'];

const KNOWN = [...DEFAULT_SKILLS, 'Azure', 'GCP', 'Linux', 'Ubuntu', 'Red Hat', 'Bash', 'Docker', 'Kubernetes', 'Ansible', 'Jenkins', 'CI/CD', 'CloudFormation', 'CloudWatch', 'Datadog', 'Splunk', 'Grafana', 'Citrix', 'VMware', 'Hyper-V', 'SCCM', 'Exchange', 'SharePoint', 'Teams', 'Slack', 'Zoom', 'Confluence', 'Salesforce', 'Workday', 'Freshservice', 'Cisco', 'Meraki', 'Fortinet', 'Palo Alto', 'CrowdStrike', 'SentinelOne', 'Duo', 'CyberArk', 'SAML', 'SCIM', 'LDAP', 'Group Policy', 'BitLocker', 'Autopilot', 'ITIL', 'CompTIA A+', 'Network+', 'Security+', 'CCNA', 'JavaScript', 'TypeScript', 'React', 'HTML', 'CSS', 'Node.js', 'Java', 'Go', 'Ruby', 'SOC 2', 'HIPAA', 'NIST', 'Tableau', 'Snowflake'];

// Other names a posting may use for the same thing.
const ALSO = { 'Microsoft 365': ['Office 365', 'O365', 'M365'], 'Entra ID': ['Azure AD', 'Azure Active Directory', 'Entra'], SSO: ['single sign-on', 'single sign on'], MFA: ['multi-factor authentication', 'multifactor authentication', '2FA'], 'Google Workspace': ['G Suite', 'GSuite'], Kandji: ['Iru'], AWS: ['Amazon Web Services'], macOS: ['Mac OS', 'OS X'], VPN: ['VPNs'], Intune: ['Microsoft Intune'], GCP: ['Google Cloud'], Kubernetes: ['K8s'] };
const STRICT = new Set(['Go', 'Teams', 'Exchange', 'Duo', 'Iru', 'Java', 'Zoom', 'Ruby', 'Slack']);

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = s => [s, ...(ALSO[s] || [])];
const pattern = list => {
  const strict = list.every(s => STRICT.has(s));
  return new RegExp(`(?<![\\w])(${list.flatMap(names).sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\w])`, strict ? 'g' : 'gi');
};
const has = (text, skill) => pattern([skill]).test(text);

export function matches(job, skills) {
  const text = `${job.title}\n${job.text}`;
  const yours = skills.filter(s => has(text, s)), low = new Set(skills.map(s => s.toLowerCase()));
  return { yours, others: KNOWN.filter(s => !low.has(s.toLowerCase()) && has(text, s) && !yours.some(y => y.toLowerCase().includes(s.toLowerCase()))) };
}

/** Split text into pieces, marking the ones that name one of your skills. */
export function pieces(text, skills) {
  if (!skills.length) return [{ text }];
  const out = []; let at = 0;
  for (const m of text.matchAll(pattern(skills))) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], hit: true }); at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

export const list = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

export const DEFAULT_LETTER = `Hello {company} hiring team,

I'm applying for the {role} position. {skills}

[Add two or three sentences about work you've done that fits this job.]

I'd welcome the chance to talk.

{name}`;

/** Fill the letter template. The skills sentence only ever names skills on your own list. */
export function letter(template, job, state) {
  const yours = matches(job, state.skills).yours.slice(0, 5);
  const values = { company: job.company, role: job.title, name: [state.profile.first, state.profile.last].filter(Boolean).join(' ') || '[Your name]', skills: yours.length ? `Your posting mentions ${list(yours)}, which I've worked with.` : '' };
  return template.replace(/\{(company|role|name|skills)\}/g, (_, k) => values[k]).replace(/ +$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}
export const unfinished = text => /\[[^\]\n]{3,}\]/.exec(text)?.[0];

const flat = s => s.toLowerCase().replace(/\b(inc|llc|corp|ltd|co)\b\.?/g, '').replace(/[^a-z0-9]+/g, '');
export const sameRole = (a, b) => a.id === b.id || (flat(a.company) === flat(b.company) && flat(a.title) === flat(b.title));

export const FIELDS = [
  ['first', 'First name', 'given-name'], ['last', 'Last name', 'family-name'], ['email', 'Email', 'email', 'email'], ['phone', 'Phone', 'tel', 'tel'],
  ['city', 'City and state', 'off'], ['linkedin', 'LinkedIn', 'off', 'url'], ['github', 'GitHub', 'off', 'url'], ['website', 'Portfolio website', 'url', 'url'],
  ['authorized', 'Are you authorized to work in the US?', 'off'], ['sponsor', 'Will you need visa sponsorship?', 'off'], ['start', 'When can you start?', 'off'], ['pay', 'Pay you are looking for', 'off'],
];
