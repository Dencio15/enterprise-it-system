export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  role: string;
  status: string;
  position: string | null;
  department: string | null;
  salaryType: string | null;
  salaryRate: number | null;
  commissionRate: number | null;
  balance: number;
  outstandingDebt: number;
  hireDate: string | null;
  terminationDate: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
