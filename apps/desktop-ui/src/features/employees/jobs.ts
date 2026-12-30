import type { Employee } from '@enterprise-it/shared';

/** A start for the lists. Whatever is already used in the company is added to it. */
const JOBS: Record<string, string[]> = {
  Operations: ['Agent', 'Senior Agent', 'Team Leader', 'Operations Manager'],
  Quality: ['Quality Analyst', 'Quality Lead'],
  Workforce: ['Real-time Analyst', 'Workforce Planner'],
  Training: ['Trainer', 'Training Lead'],
  IT: ['IT Support', 'Network Admin', 'Systems Admin', 'Developer'],
  HR: ['HR Officer', 'Recruiter'],
  Finance: ['Accountant', 'Payroll Officer'],
};

const used = (values: (string | null)[]) => values.filter((v): v is string => !!v);

export const departments = (people: Employee[]) => [...new Set([...Object.keys(JOBS), ...used(people.map((e) => e.department))])];

/** Positions of the chosen department, or all of them without one. */
export const positions = (people: Employee[], department: string) => [...new Set([
  ...(department ? JOBS[department] ?? [] : Object.values(JOBS).flat()),
  ...used(people.filter((e) => !department || e.department === department).map((e) => e.position)),
])];
